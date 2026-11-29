import { NextResponse } from 'next/server';
import { getInstructorSession } from '@/lib/auth';
import { getSupabaseAdminClient } from '@/lib/supabaseAdmin';
import { generateSecureTrackingToken } from '@/lib/trackingTokens';

type TrackingAction = 'generate' | 'regenerate' | 'deactivate' | 'activate';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getInstructorSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = getSupabaseAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('certifications')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr || !existing) {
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
    const body = (await request.json()) as { action?: TrackingAction };
    const action = body.action;

    if (
      action !== 'generate' &&
      action !== 'regenerate' &&
      action !== 'deactivate' &&
      action !== 'activate'
    ) {
      return NextResponse.json(
        { error: 'Invalid tracking link action.' },
        { status: 400 }
      );
    }

    let updates: Record<string, unknown>;
    if (action === 'deactivate') {
      updates = { tracking_active: false };
    } else if (action === 'activate' && existing.tracking_token) {
      updates = { tracking_active: true };
    } else {
      updates = {
        tracking_token: generateSecureTrackingToken(),
        tracking_active: true,
        tracking_created_at: new Date().toISOString(),
      };
    }

    const { data: updated, error: updateErr } = await supabase
      .from('certifications')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: updateErr?.message || 'Unable to update tracking link.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ certification: updated });
  } catch {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }
}
