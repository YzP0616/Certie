import { NextResponse } from 'next/server';
import { getInstructorSession } from '@/lib/auth';
import { fetchDashboardOverview } from '@/lib/queries';

export async function GET() {
  const session = await getInstructorSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const data = await fetchDashboardOverview(session.instructorProfileId);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load sessions.' },
      { status: 500 }
    );
  }
}
