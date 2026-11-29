import { NextResponse } from 'next/server';
import { getInstructorSession } from '@/lib/auth';
import { fetchMonitoringSessionDetail } from '@/lib/queries';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getInstructorSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const detail = await fetchMonitoringSessionDetail(id, session.instructorProfileId);
    if (!detail) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load session detail.' },
      { status: 500 }
    );
  }
}
