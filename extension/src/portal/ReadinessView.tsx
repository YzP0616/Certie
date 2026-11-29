import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Eye,
  FileCheck2,
  Globe,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  MONITORING_POLICY_META,
  PLATFORM_META,
  READINESS_ACKNOWLEDGEMENTS,
  type Certification,
  type Enrollment,
  type MonitoringEvent,
  type MonitoringSession,
  type Profile,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import {
  createOrResumeMonitoringSession,
  startMonitoringSession,
} from '../services/monitoringService';

interface ReadinessViewProps {
  student: Profile;
  enrollment: Enrollment;
  certification: Certification;
  onBack: () => void;
  onSessionStarted: (payload: {
    session: MonitoringSession;
    enrollment: Enrollment;
    certification: Certification;
    events: MonitoringEvent[];
  }) => void;
}

export const ReadinessView: React.FC<ReadinessViewProps> = ({
  student,
  enrollment,
  certification,
  onBack,
  onSessionStarted,
}) => {
  const [checked, setChecked] = useState<boolean[]>(() =>
    READINESS_ACKNOWLEDGEMENTS.map(() => false)
  );
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allChecked = checked.every(Boolean);
  const policyMeta = MONITORING_POLICY_META[certification.monitoring_policy];
  const platformMeta = PLATFORM_META[certification.platform];
  const isAssessment = certification.monitoring_policy === 'ASSESSMENT';

  const handleLaunch = async () => {
    if (!allChecked || launching) return;
    setError(null);
    setLaunching(true);

    try {
      const created = await createOrResumeMonitoringSession(enrollment.id, student.id);
      const started = await startMonitoringSession(created.session.id);

      onSessionStarted({
        session: started,
        enrollment: created.enrollment,
        certification: created.certification,
        events: created.events,
      });

      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        await chrome.runtime.sendMessage({
          type: 'CERTIE_LAUNCH_COURSE',
          url: certification.external_url,
          requireFullscreen: isAssessment,
        });
      } else {
        window.open(certification.external_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to launch monitored session.'
      );
      setLaunching(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <span className="text-xs font-medium text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-full px-3 py-1">
            Pre-Session Readiness Check
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Assigned Certifications
        </button>

        {/* Assignment Overview */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center rounded-md bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold">
                {platformMeta.label}
              </span>
              <h1 className="text-2xl font-bold text-slate-900 mt-2">
                {certification.title}
              </h1>
              <p className="text-sm text-slate-600 mt-1">{certification.description}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs space-y-1">
              <div className="text-slate-500">Student</div>
              <div className="font-bold text-slate-900">
                {student.full_name} ({student.student_id})
              </div>
              <div className="text-slate-600">Section: {student.section}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
            <div className="rounded-xl bg-slate-50 p-3.5 space-y-1">
              <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-blue-600" /> Assigned External URL
              </div>
              <div className="font-mono text-slate-800 break-all">
                {certification.external_url}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5 space-y-1">
              <div className="font-semibold text-slate-700">Allowed Domains</div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {certification.allowed_domains.length > 0 ? (
                  certification.allowed_domains.map((domain) => (
                    <span
                      key={domain}
                      className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    >
                      {domain}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-500">Primary course domain only</span>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Policy & Privacy Disclosure */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Active Monitoring Policy: {policyMeta.label}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{policyMeta.summary}</p>

            <div
              className={`rounded-xl border p-4 text-xs space-y-1.5 ${
                isAssessment
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                {isAssessment
                  ? 'Stricter Assessment Rules Apply'
                  : 'Learning-Friendly Course Monitoring'}
              </div>
              {isAssessment ? (
                <p>
                  Fullscreen browser state, tab switches, off-domain navigation, and focus
                  losses are recorded as violations.{' '}
                  {certification.auto_terminate
                    ? `Reaching ${certification.violation_threshold} violations will automatically flag and end your session.`
                    : `Violations above ${certification.violation_threshold} are highlighted for instructor review.`}
                </p>
              ) : (
                <p>
                  Ordinary tab switches and course navigation are logged for time-on-task
                  and audit review without automatically terminating your learning session.
                </p>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-1">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Third-Party Platform Transparency
              </div>
              <p>
                Certie does not scrape your third-party account, capture webcam/audio, or
                read internal quiz grades from external sites. When finished, return to
                Certie to end your session and submit your public certificate URL or file.
              </p>
            </div>
          </section>

          {/* Readiness Checklist */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-blue-600" />
                  Readiness Acknowledgements
                </h2>
                <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
                  {checked.filter(Boolean).length} / {READINESS_ACKNOWLEDGEMENTS.length}
                </span>
              </div>

              <div className="space-y-2">
                {READINESS_ACKNOWLEDGEMENTS.map((text, idx) => (
                  <label
                    key={text}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-xs sm:text-sm cursor-pointer transition-colors ${
                      checked[idx]
                        ? 'border-blue-300 bg-blue-50/50 text-slate-900'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked[idx]}
                      onChange={() =>
                        setChecked((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                disabled={!allChecked || launching}
                onClick={handleLaunch}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm py-3.5 px-5 shadow-sm transition-colors"
              >
                {launching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Starting Monitoring & Opening Course...
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-4 h-4" />
                    Accept & Open External Course
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
