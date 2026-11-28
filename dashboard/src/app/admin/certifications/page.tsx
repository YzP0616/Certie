import { redirect } from 'next/navigation';
import { Award, Clock, HelpCircle, ShieldAlert } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { getInstructorSession } from '@/lib/auth';
import { fetchCertificationCatalogStats } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function CertificationsPage() {
  const session = await getInstructorSession();
  if (!session) {
    redirect('/');
  }

  const { configured, certifications } = await fetchCertificationCatalogStats();

  return (
    <AdminShell instructorLabel={session.label} authMode={session.mode}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Certification Examinations
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Catalog of active academic certifications synced with the Certie Chrome
            Extension.
          </p>
        </div>

        {!configured ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Supabase server credentials are not configured yet. Set them in{' '}
            <code>dashboard/.env.local</code> to load certifications.
          </div>
        ) : certifications.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No certifications found. Run <code>supabase/seed.sql</code> in your Supabase
            SQL Editor.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {certifications.map((cert) => (
              <div
                key={cert.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                      <Award className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                      {cert.totalAttempts} attempt{cert.totalAttempts === 1 ? '' : 's'}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900 pt-1">
                    {cert.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {cert.description}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-100 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-600" /> Duration
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {cert.duration_minutes} min
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-slate-500 flex items-center gap-1">
                      <HelpCircle className="w-3.5 h-3.5 text-cyan-600" /> Items
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {cert.total_questions} Qs
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-slate-500">Avg Score</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {cert.avgScore !== null ? `${cert.avgScore}%` : '—'}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-slate-500 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-red-500" /> Flagged
                    </div>
                    <div className="font-bold text-red-700 mt-0.5">
                      {cert.flaggedAttempts}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
