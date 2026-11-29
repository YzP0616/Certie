import { NextResponse } from 'next/server';
import { getSupabaseAdminClient, isDashboardSupabaseConfigured } from '@/lib/supabaseAdmin';
import { getStudentTrackingSession } from '@/lib/trackingTokens';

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

  const trackingSession = await getStudentTrackingSession(cleanToken);
  if (!trackingSession) {
    return NextResponse.json(
      { error: 'Please complete student identification before starting monitoring.' },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as { acknowledged?: boolean };
    if (!body.acknowledged) {
      return NextResponse.json(
        { error: 'You must acknowledge the monitoring disclosures before continuing.' },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: cert, error: certErr } = await supabase
    .from('certifications')
    .select('*')
    .eq('id', trackingSession.certificationId)
    .eq('tracking_token', cleanToken)
    .maybeSingle();

  if (certErr || !cert || !cert.tracking_active || cert.status !== 'PUBLISHED') {
    return NextResponse.json(
      { error: 'This tracking link is no longer active.' },
      { status: 404 }
    );
  }

  const { data: enrollment, error: enrErr } = await supabase
    .from('enrollments')
    .select('*')
    .eq('id', trackingSession.enrollmentId)
    .eq('student_profile_id', trackingSession.studentProfileId)
    .eq('certification_id', cert.id)
    .maybeSingle();

  if (enrErr || !enrollment) {
    return NextResponse.json(
      { error: 'Student enrollment record not found.' },
      { status: 404 }
    );
  }

  const { data: student } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', trackingSession.studentProfileId)
    .single();

  // Create or resume an existing READY / ACTIVE / PAUSED session
  const { data: existingSession } = await supabase
    .from('monitoring_sessions')
    .select('*')
    .eq('enrollment_id', enrollment.id)
    .in('status', ['READY', 'ACTIVE', 'PAUSED'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let monitoringSession = existingSession;
  if (!monitoringSession) {
    const { data: createdSession, error: sessErr } = await supabase
      .from('monitoring_sessions')
      .insert({
        enrollment_id: enrollment.id,
        student_profile_id: trackingSession.studentProfileId,
        certification_id: cert.id,
        policy_snapshot: cert.monitoring_policy,
        status: 'READY',
      })
      .select('*')
      .single();

    if (sessErr || !createdSession) {
      return NextResponse.json(
        { error: sessErr?.message || 'Unable to create monitoring session.' },
        { status: 500 }
      );
    }
    monitoringSession = createdSession;
  }

  const nowIso = new Date().toISOString();
  const { data: activeSession, error: startErr } = await supabase
    .from('monitoring_sessions')
    .update({
      status: 'ACTIVE',
      started_at: monitoringSession.started_at ?? nowIso,
    })
    .eq('id', monitoringSession.id)
    .select('*')
    .single();

  if (startErr || !activeSession) {
    return NextResponse.json(
      { error: startErr?.message || 'Unable to start monitoring session.' },
      { status: 500 }
    );
  }

  let updatedEnrollment = enrollment;
  if (enrollment.enrollment_status === 'ASSIGNED') {
    const { data: enrUpdated } = await supabase
      .from('enrollments')
      .update({ enrollment_status: 'IN_PROGRESS' })
      .eq('id', enrollment.id)
      .select('*')
      .single();
    if (enrUpdated) updatedEnrollment = enrUpdated;
  }

  await supabase.from('monitoring_events').upsert(
    {
      session_id: activeSession.id,
      client_event_id: `session-start-${activeSession.id}`,
      event_type: 'SESSION_START',
      is_violation: false,
      description: 'Monitoring session initiated via Certie tracking link.',
      target_url: cert.external_url,
      occurred_at: nowIso,
    },
    { onConflict: 'session_id,client_event_id', ignoreDuplicates: true }
  );

  const { data: events } = await supabase
    .from('monitoring_events')
    .select('*')
    .eq('session_id', activeSession.id)
    .order('occurred_at', { ascending: true });

  return NextResponse.json({
    student,
    enrollment: updatedEnrollment,
    certification: cert,
    session: activeSession,
    events: events ?? [],
    externalUrl: cert.external_url,
  });
}
