import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { CertificationsManager } from '@/components/CertificationsManager';
import { getInstructorSession } from '@/lib/auth';
import { fetchInstructorCertifications } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function CertificationsPage() {
  const session = await getInstructorSession();
  if (!session) {
    redirect('/');
  }

  const { configured, certifications, students } = await fetchInstructorCertifications(
    session.instructorProfileId
  );

  return (
    <AdminShell instructorLabel={session.label} authMode={session.mode}>
      {!configured ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Supabase server credentials are not configured yet. Set them in{' '}
          <code>dashboard/.env.local</code> to manage certification assignments.
        </div>
      ) : (
        <CertificationsManager
          initialCertifications={certifications}
          students={students}
        />
      )}
    </AdminShell>
  );
}
