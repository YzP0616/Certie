import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { EvidenceQueueClient } from '@/components/EvidenceQueueClient';
import { getInstructorSession } from '@/lib/auth';
import { fetchEvidenceQueue } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function EvidencePage() {
  const session = await getInstructorSession();
  if (!session) {
    redirect('/');
  }

  const { configured, items } = await fetchEvidenceQueue(session.instructorProfileId);

  return (
    <AdminShell instructorLabel={session.label} authMode={session.mode}>
      {!configured ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Supabase server credentials are not configured yet.
        </div>
      ) : (
        <EvidenceQueueClient initialItems={items} />
      )}
    </AdminShell>
  );
}
