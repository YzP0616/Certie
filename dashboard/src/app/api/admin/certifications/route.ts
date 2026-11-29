import { NextResponse } from 'next/server';
import {
  getPlatformAdapter,
  type CertificationStatus,
  type ExternalPlatform,
  type MonitoringPolicyType,
} from '@certie/shared';
import { getInstructorSession } from '@/lib/auth';
import { fetchInstructorCertifications } from '@/lib/queries';
import { getSupabaseAdminClient } from '@/lib/supabaseAdmin';
import { generateSecureTrackingToken } from '@/lib/trackingTokens';

export async function GET() {
  const session = await getInstructorSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const data = await fetchInstructorCertifications(session.instructorProfileId);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load certifications.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getInstructorSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      platform?: ExternalPlatform;
      externalUrl?: string;
      allowedDomains?: string[];
      targetSections?: string[];
      studentProfileIds?: string[];
      monitoringPolicy?: MonitoringPolicyType;
      violationThreshold?: number;
      autoTerminate?: boolean;
      deadline?: string | null;
      status?: CertificationStatus;
      generateTrackingLink?: boolean;
    };

    const title = body.title?.trim() ?? '';
    const description = body.description?.trim() ?? '';
    const externalUrl = body.externalUrl?.trim() ?? '';
    const platform = body.platform ?? 'OTHER';
    const policy = body.monitoringPolicy ?? 'COURSE';

    if (!title || !description || !externalUrl) {
      return NextResponse.json(
        { error: 'Title, description, and external course URL are required.' },
        { status: 400 }
      );
    }

    const adapter = getPlatformAdapter(platform);
    if (!adapter.isValidCertificateUrl(externalUrl)) {
      return NextResponse.json(
        { error: 'External course URL must be a valid http:// or https:// URL.' },
        { status: 400 }
      );
    }

    const allowedDomains = adapter.extractAllowedDomains(
      externalUrl,
      body.allowedDomains ?? []
    );
    const targetSections = (body.targetSections ?? [])
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const supabase = getSupabaseAdminClient();
    const { data: cert, error } = await supabase
      .from('certifications')
      .insert({
        instructor_id: session.instructorProfileId,
        title,
        description,
        platform,
        external_url: externalUrl,
        allowed_domains: allowedDomains,
        target_sections: targetSections,
        monitoring_policy: policy,
        violation_threshold: Math.max(1, Math.min(50, body.violationThreshold ?? 3)),
        auto_terminate:
          policy === 'ASSESSMENT' ? Boolean(body.autoTerminate ?? true) : false,
        deadline: body.deadline || null,
        status: body.status ?? 'PUBLISHED',
        tracking_token: body.generateTrackingLink ? generateSecureTrackingToken() : null,
        tracking_active: Boolean(body.generateTrackingLink),
        tracking_created_at: body.generateTrackingLink ? new Date().toISOString() : null,
      })
      .select('*')
      .single();

    if (error || !cert) {
      return NextResponse.json(
        { error: error?.message || 'Failed to create certification assignment.' },
        { status: 400 }
      );
    }

    // Enroll explicitly selected students and any existing students in target_sections
    const studentIdsToEnroll = new Set<string>(body.studentProfileIds ?? []);
    if (targetSections.length > 0) {
      let query = supabase.from('profiles').select('id').eq('role', 'STUDENT');
      if (!targetSections.includes('ALL')) {
        query = query.in('section', targetSections);
      }
      const { data: matchedStudents } = await query;
      for (const s of matchedStudents ?? []) {
        studentIdsToEnroll.add(s.id);
      }
    }

    if (studentIdsToEnroll.size > 0) {
      const rows = Array.from(studentIdsToEnroll).map((studentProfileId) => ({
        certification_id: cert.id,
        student_profile_id: studentProfileId,
        enrollment_status: 'ASSIGNED',
      }));
      await supabase
        .from('enrollments')
        .upsert(rows, { onConflict: 'certification_id,student_profile_id' });
    }

    return NextResponse.json({ certification: cert }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create certification.' },
      { status: 500 }
    );
  }
}
