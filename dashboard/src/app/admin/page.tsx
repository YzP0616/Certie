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
    overview = await fetchDashboardOverview();
  } catch (err) {
    overview = {
      configured: true,
      error: err instanceof Error ? err.message : 'Unable to load dashboard records.',
      metrics: {
        totalAttempts: 0,
        cleanAttempts: 0,
        flaggedAttempts: 0,
        totalViolations: 0,
      },
      sessions: [],
      certifications: [],
    };
  }

  return (
    <AdminShell instructorLabel={session.label} authMode={session.mode}>
      <DashboardClient
        initialConfigured={overview.configured}
        initialError={overview.error}
        initialMetrics={overview.metrics}
        initialSessions={overview.sessions}
        certifications={overview.certifications}
      />
    </AdminShell>
  );
}
