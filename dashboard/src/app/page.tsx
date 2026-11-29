import { redirect } from 'next/navigation';
import { Award, FileCheck2, MonitorCheck, ShieldCheck } from 'lucide-react';
import { BRAND_TAGLINE, BRAND_TITLE } from '@certie/shared';
import { CertieLogo } from '@/components/CertieLogo';
import { LoginForm } from '@/components/LoginForm';
import { getInstructorSession, isDemoPinEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getInstructorSession();
  if (session) {
    redirect('/admin');
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <span className="text-xs font-medium text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-full px-3 py-1">
            Instructor Monitoring Portal
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <section className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3.5 py-1 text-xs font-semibold text-blue-700">
            <ShieldCheck className="w-4 h-4" />
            External Certification Monitoring & Verification
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {BRAND_TITLE}
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Assign external certifications from Cisco Networking Academy, IBM SkillsBuild,
            Workato Academy, and partner platforms. Monitor student browser sessions via
            the Certie Chrome Extension and verify completion evidence in one place.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">External Assignments</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Assign external course URLs, allowed domains, deadlines, and monitoring
                policies per section.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                <MonitorCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Browser Telemetry</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Review visited URLs, tab switches, fullscreen exits, and offline-resilient
                event timelines.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Evidence Verification</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Inspect submitted public badge URLs or uploaded certificates and record
                verification notes.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5">
          <LoginForm demoPinEnabled={isDemoPinEnabled()} />
        </section>
      </main>
    </div>
  );
}
