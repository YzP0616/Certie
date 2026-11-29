import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { DashboardClient } from '@/components/DashboardClient';
import { getInstructorSession } from '@/lib/auth';
import { fetchDashboardOverview } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const session = await getInstructorSession();
  if (!session) {
    redirect('/');
  }

  let overview;
  try {
    overview = await fetchDashboardOverview(session.instructorProfileId);
  } catch (err) {
    overview = {
      configured: true,
      error: err instanceof Error ? err.message : 'Unable to load monitoring records.',
      metrics: {
        totalEnrollments: 0,
        activeSessions: 0,
        flaggedSessions: 0,
        pendingVerifications: 0,
        verifiedCompletions: 0,
        totalViolations: 0,
      },
      rows: [],
      certifications: [],
    };
  }

  return (
    <AdminShell instructorLabel={session.label} authMode={session.mode}>
      <DashboardClient
        initialConfigured={overview.configured}
        initialError={overview.error}
        initialMetrics={overview.metrics}
        initialRows={overview.rows}
        certifications={overview.certifications}
      />
    </AdminShell>
  );
}
