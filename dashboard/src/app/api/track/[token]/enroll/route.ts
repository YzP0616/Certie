import { NextResponse } from 'next/server';
import { getSupabaseAdminClient, getSupabasePublicClient, isDashboardSupabaseConfigured } from '@/lib/supabaseAdmin';
import {
  STUDENT_TRACKING_COOKIE,
  signStudentTrackingCookie,
} from '@/lib/trackingTokens';

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  if (!isDashboardSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Server Supabase configuration is missing.' },
      { status: 500 }
    );
  }

  const { token } = await context.params;
  const cleanToken = token.trim();
  const supabase = getSupabaseAdminClient();

  const { data: cert, error: certErr } = await supabase
    .from('certifications')
    .select('*')
    .eq('tracking_token', cleanToken)
    .maybeSingle();

  if (certErr || !cert || !cert.tracking_active || cert.status !== 'PUBLISHED') {
    return NextResponse.json(
      { error: 'This tracking link is invalid, deactivated, or no longer published.' },
      { status: 404 }
    );
  }

  try {
    const body = (await request.json()) as {
      authMode?: 'academic' | 'supabase';
      studentId?: string;
      fullName?: string;
      section?: string;
      email?: string;
      password?: string;
    };

    let profile;

    if (body.authMode === 'supabase') {
      const email = body.email?.trim() ?? '';
      const password = body.password ?? '';
      if (!email || !password) {
        return NextResponse.json(
          { error: 'Email and password are required.' },
          { status: 400 }
        );
      }

      const pubClient = getSupabasePublicClient();
      const { data: authData, error: authErr } = await pubClient.auth.signInWithPassword({
        email,
        password,
      });

      if (authErr || !authData.user) {
        return NextResponse.json(
          { error: authErr?.message || 'Invalid student credentials.' },
          { status: 401 }
        );
      }

      const { data: existingAuthProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('auth_user_id', authData.user.id)
        .maybeSingle();

      if (existingAuthProfile) {
        if (existingAuthProfile.role === 'INSTRUCTOR') {
          return NextResponse.json(
            { error: 'Instructor accounts cannot enroll as students.' },
            { status: 403 }
          );
        }
        profile = existingAuthProfile;
      } else {
        const cleanStudentId = body.studentId?.trim().toUpperCase() || null;
        const cleanName =
          body.fullName?.trim() || authData.user.email?.split('@')[0] || 'Student';
        const cleanSection = body.section?.trim().toUpperCase() || null;

        const { data: inserted, error: insErr } = await supabase
          .from('profiles')
          .insert({
            auth_user_id: authData.user.id,
            role: 'STUDENT',
            student_id: cleanStudentId,
            full_name: cleanName,
            section: cleanSection,
            email: authData.user.email ?? email,
          })
          .select('*')
          .single();

        if (insErr || !inserted) {
          return NextResponse.json(
            { error: insErr?.message || 'Unable to create student profile.' },
            { status: 400 }
          );
        }
        profile = inserted;
      }
    } else {
      const cleanStudentId = (body.studentId ?? '').trim().toUpperCase();
      const cleanName = (body.fullName ?? '').trim();
      const cleanSection = (body.section ?? '').trim().toUpperCase();
      const cleanEmail = body.email?.trim() || null;

      if (cleanName.length < 2) {
        return NextResponse.json(
          { error: 'Full name must be at least 2 characters.' },
          { status: 400 }
        );
      }
      if (!/^[A-Z0-9\-_]{2,32}$/.test(cleanStudentId)) {
        return NextResponse.json(
          {
            error:
              'Student ID must be 2-32 alphanumeric characters, hyphens, or underscores.',
          },
          { status: 400 }
        );
      }
      if (cleanSection.length < 1) {
        return NextResponse.json(
          { error: 'Academic section is required.' },
          { status: 400 }
        );
      }

      const { data: existingById } = await supabase
        .from('profiles')
        .select('*')
        .eq('student_id', cleanStudentId)
        .maybeSingle();

      if (existingById) {
        if (existingById.role === 'INSTRUCTOR') {
          return NextResponse.json(
            { error: 'This identifier belongs to an instructor profile.' },
            { status: 403 }
          );
        }
        if (existingById.auth_user_id) {
          return NextResponse.json(
            {
              error:
                'This Student ID is linked to a Supabase account. Please sign in with your email and password.',
            },
            { status: 403 }
          );
        }
        if (
          existingById.full_name.trim().toLowerCase() !== cleanName.toLowerCase()
        ) {
          return NextResponse.json(
            {
              error:
                'This Student ID is already registered under a different name. Please enter your exact registered full name.',
            },
            { status: 409 }
          );
        }

        const { data: updated, error: updErr } = await supabase
          .from('profiles')
          .update({
            section: cleanSection,
            email: cleanEmail ?? existingById.email,
          })
          .eq('id', existingById.id)
          .select('*')
          .single();

        if (updErr || !updated) {
          return NextResponse.json(
            { error: updErr?.message || 'Unable to verify student profile.' },
            { status: 400 }
          );
        }
        profile = updated;
      } else {
        const { data: inserted, error: insErr } = await supabase
          .from('profiles')
          .insert({
            role: 'STUDENT',
            student_id: cleanStudentId,
            full_name: cleanName,
            section: cleanSection,
            email: cleanEmail,
          })
          .select('*')
          .single();

        if (insErr || !inserted) {
          return NextResponse.json(
            { error: insErr?.message || 'Unable to register student profile.' },
            { status: 400 }
          );
        }
        profile = inserted;
      }
    }

    // Prevent duplicate enrollments for the same student and certification
    const { data: existingEnrollment } = await supabase
      .from('enrollments')
      .select('*')
      .eq('certification_id', cert.id)
      .eq('student_profile_id', profile.id)
      .maybeSingle();

    let enrollment = existingEnrollment;
    let alreadyEnrolled = Boolean(existingEnrollment);

    if (!enrollment) {
      const { data: createdEnrollment, error: enrErr } = await supabase
        .from('enrollments')
        .insert({
          certification_id: cert.id,
          student_profile_id: profile.id,
          assigned_section: profile.section,
          enrollment_status: 'ASSIGNED',
        })
        .select('*')
        .single();

      if (enrErr || !createdEnrollment) {
        return NextResponse.json(
          { error: enrErr?.message || 'Unable to create enrollment.' },
          { status: 400 }
        );
      }
      enrollment = createdEnrollment;
      alreadyEnrolled = false;
    }

    const signedCookie = signStudentTrackingCookie({
      studentProfileId: profile.id,
      enrollmentId: enrollment.id,
      certificationId: cert.id,
      trackingToken: cleanToken,
    });

    const res = NextResponse.json({
      student: profile,
      enrollment,
      alreadyEnrolled,
    });

    res.cookies.set(STUDENT_TRACKING_COOKIE, signedCookie, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
