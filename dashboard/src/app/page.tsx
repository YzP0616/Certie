import { redirect } from 'next/navigation';
import { Award, MonitorCheck, ShieldCheck } from 'lucide-react';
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
            Academic Integrity & Assessment Platform
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {BRAND_TITLE}
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Monitor student certification assessments conducted inside the Certie Chrome
            Extension. Review exam scores, violation sequences, automatic terminations,
            and timestamped audit trails in real time.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <MonitorCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">MV3 Chrome Extension</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Student examination client with fullscreen enforcement, tab-switch
                detection, and persistent state.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Trusted Scoring</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Server-side answer grading and atomic 3-violation termination enforcement
                via Supabase RPCs.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Full Audit Trails</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Inspect every violation event with sequence numbers, descriptions, and
                exact timestamps.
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
