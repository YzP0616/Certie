import { NextResponse } from 'next/server';
import {
  getPlatformAdapter,
  type CertificationStatus,
  type ExternalPlatform,
  type MonitoringPolicyType,
} from '@certie/shared';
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
    .from('certifications')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Certification not found.' }, { status: 404 });
  }

  if (
    session.instructorProfileId &&
    existing.instructor_id &&
    existing.instructor_id !== session.instructorProfileId
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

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
    };

    const platform = body.platform ?? (existing.platform as ExternalPlatform);
    const externalUrl = body.externalUrl?.trim() ?? existing.external_url;
    const adapter = getPlatformAdapter(platform);

    if (externalUrl && !adapter.isValidCertificateUrl(externalUrl)) {
      return NextResponse.json(
        { error: 'External course URL must be valid.' },
        { status: 400 }
      );
    }

    const policy =
      body.monitoringPolicy ?? (existing.monitoring_policy as MonitoringPolicyType);

    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) updates.title = body.title.trim();
    if (body.description !== undefined) updates.description = body.description.trim();
    if (body.platform !== undefined) updates.platform = platform;
    if (body.externalUrl !== undefined) updates.external_url = externalUrl;
    if (body.allowedDomains !== undefined || body.externalUrl !== undefined) {
      updates.allowed_domains = adapter.extractAllowedDomains(
        externalUrl,
        body.allowedDomains ?? existing.allowed_domains ?? []
      );
    }
    if (body.targetSections !== undefined) {
      updates.target_sections = body.targetSections
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
    }
    if (body.monitoringPolicy !== undefined) updates.monitoring_policy = policy;
    if (body.violationThreshold !== undefined) {
      updates.violation_threshold = Math.max(1, Math.min(50, body.violationThreshold));
    }
    if (body.autoTerminate !== undefined) {
      updates.auto_terminate = policy === 'ASSESSMENT' ? body.autoTerminate : false;
    }
    if (body.deadline !== undefined) updates.deadline = body.deadline || null;
    if (body.status !== undefined) updates.status = body.status;

    const { data: updated, error } = await supabase
      .from('certifications')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || 'Failed to update certification.' },
        { status: 400 }
      );
    }

    // Sync any newly added sections or explicit students
    const sections = (updates.target_sections as string[] | undefined) ?? [];
    const studentIdsToEnroll = new Set<string>(body.studentProfileIds ?? []);
    if (sections.length > 0) {
      let query = supabase.from('profiles').select('id').eq('role', 'STUDENT');
      if (!sections.includes('ALL')) {
        query = query.in('section', sections);
      }
      const { data: matchedStudents } = await query;
      for (const s of matchedStudents ?? []) {
        studentIdsToEnroll.add(s.id);
      }
    }

    if (studentIdsToEnroll.size > 0) {
      const rows = Array.from(studentIdsToEnroll).map((studentProfileId) => ({
        certification_id: id,
        student_profile_id: studentProfileId,
        enrollment_status: 'ASSIGNED',
      }));
      await supabase
        .from('enrollments')
        .upsert(rows, { onConflict: 'certification_id,student_profile_id' });
    }

    return NextResponse.json({ certification: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getInstructorSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const supabase = getSupabaseAdminClient();

  const { data: existing } = await supabase
    .from('certifications')
    .select('id, instructor_id')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Certification not found.' }, { status: 404 });
  }

  if (
    session.instructorProfileId &&
    existing.instructor_id &&
    existing.instructor_id !== session.instructorProfileId
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { error } = await supabase.from('certifications').delete().eq('id', id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
