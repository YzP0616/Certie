import { NextResponse } from 'next/server';
import type { VerificationStatus } from '@certie/shared';
import { getInstructorSession } from '@/lib/auth';
import { getSupabaseAdminClient } from '@/lib/supabaseAdmin';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getInstructorSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const supabase = getSupabaseAdminClient();

  const { data: existing } = await supabase
    .from('completion_evidence')
    .select('*, certification:certifications(instructor_id)')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Evidence record not found.' }, { status: 404 });
  }

  const certInstructorId = Array.isArray(existing.certification)
    ? existing.certification[0]?.instructor_id
    : (existing.certification as { instructor_id: string | null } | null)?.instructor_id;

  if (
    session.instructorProfileId &&
    certInstructorId &&
    certInstructorId !== session.instructorProfileId
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      verificationStatus?: VerificationStatus;
      verificationNotes?: string;
    };

    if (
      body.verificationStatus !== 'VERIFIED' &&
      body.verificationStatus !== 'REJECTED' &&
      body.verificationStatus !== 'PENDING'
    ) {
      return NextResponse.json(
        { error: 'Valid verification status (VERIFIED, REJECTED, PENDING) is required.' },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabase
      .from('completion_evidence')
      .update({
        verification_status: body.verificationStatus,
        verification_notes: body.verificationNotes?.trim() || null,
        verified_by: session.instructorProfileId,
        verified_at:
          body.verificationStatus === 'PENDING' ? null : new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || 'Failed to update verification status.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ evidence: updated });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
