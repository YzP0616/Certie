'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Chrome,
  ExternalLink,
  Eye,
  FileCheck2,
  Globe,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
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
  type TrackingAssignmentPublicInfo,
} from '@certie/shared';
import { CertieLogo } from './CertieLogo';
import { StatusBadge } from './StatusBadge';

interface TrackingLandingClientProps {
  token: string;
  assignment: TrackingAssignmentPublicInfo;
  initialStudent: Profile | null;
  initialEnrollment: Enrollment | null;
}

type ExtensionCheckStatus = 'checking' | 'connected' | 'missing';

interface BridgePong {
  source?: string;
  type?: string;
  installed?: boolean;
  version?: string;
  ok?: boolean;
  error?: string;
}

export const TrackingLandingClient: React.FC<TrackingLandingClientProps> = ({
  token,
  assignment,
  initialStudent,
  initialEnrollment,
}) => {
  const [student, setStudent] = useState<Profile | null>(initialStudent);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(initialEnrollment);
  const [alreadyEnrolledNotice, setAlreadyEnrolledNotice] = useState(false);

  // Student identification form state
  const [authMode, setAuthMode] = useState<'academic' | 'supabase'>('academic');
  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [section, setSection] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  // Chrome Extension detection state
  const [extStatus, setExtStatus] = useState<ExtensionCheckStatus>('checking');
  const [extVersion, setExtVersion] = useState<string | null>(null);

  // Readiness acknowledgements
  const [checked, setChecked] = useState<boolean[]>(() =>
    READINESS_ACKNOWLEDGEMENTS.map(() => false)
  );
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [launchedUrl, setLaunchedUrl] = useState<string | null>(null);

  const checkExtension = useCallback(() => {
    setExtStatus('checking');
    let settled = false;

    const handleMessage = (event: MessageEvent<BridgePong>) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.source === 'certie-extension' && event.data?.type === 'CERTIE_PONG') {
        settled = true;
        window.removeEventListener('message', handleMessage);
        setExtStatus('connected');
        setExtVersion(event.data.version ?? '2.0.0');
      }
    };

    window.addEventListener('message', handleMessage);
    window.postMessage(
      { source: 'certie-dashboard', type: 'CERTIE_PING' },
      window.location.origin
    );

    window.setTimeout(() => {
      if (!settled) {
        window.removeEventListener('message', handleMessage);
        setExtStatus('missing');
      }
    }, 800);
  }, []);

  useEffect(() => {
    checkExtension();
  }, [checkExtension]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError(null);
    setEnrolling(true);

    try {
      const res = await fetch(`/api/track/${encodeURIComponent(token)}/enroll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          authMode === 'supabase'
            ? { authMode: 'supabase', email, password, studentId, fullName, section }
            : { authMode: 'academic', studentId, fullName, section, email }
        ),
      });
      const data = (await res.json()) as {
        student?: Profile;
        enrollment?: Enrollment;
        alreadyEnrolled?: boolean;
        error?: string;
      };
      if (!res.ok || !data.student || !data.enrollment) {
        setEnrollError(data.error ?? 'Unable to complete student enrollment.');
        return;
      }

      setStudent(data.student);
      setEnrollment(data.enrollment);
      setAlreadyEnrolledNotice(Boolean(data.alreadyEnrolled));
    } catch {
      setEnrollError('Network error while registering enrollment.');
    } finally {
      setEnrolling(false);
    }
  };

  const allChecked = checked.every(Boolean);

  const handleStartMonitoringAndRedirect = async () => {
    if (!student || !enrollment || extStatus !== 'connected' || !allChecked || launching) {
      return;
    }

    setLaunchError(null);
    setLaunching(true);

    try {
      const res = await fetch(`/api/track/${encodeURIComponent(token)}/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acknowledged: true }),
      });

      const data = (await res.json()) as {
        student?: Profile;
        enrollment?: Enrollment;
        certification?: Certification;
        session?: MonitoringSession;
        events?: MonitoringEvent[];
        externalUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.session || !data.certification || !data.externalUrl) {
        setLaunchError(data.error ?? 'Unable to initialize monitoring session.');
        setLaunching(false);
        return;
      }

      // Hand off session to the installed Certie Chrome Extension and let it
      // mark this tab as courseTabId and redirect to externalUrl.
      const bridgeResult = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        let done = false;
        const onMsg = (event: MessageEvent<BridgePong>) => {
          if (event.origin !== window.location.origin) return;
          if (
            event.data?.source === 'certie-extension' &&
            event.data?.type === 'CERTIE_SESSION_STARTED'
          ) {
            done = true;
            window.removeEventListener('message', onMsg);
            resolve({ ok: Boolean(event.data.ok), error: event.data.error });
          }
        };
        window.addEventListener('message', onMsg);

        window.postMessage(
          {
            source: 'certie-dashboard',
            type: 'CERTIE_START_MONITORED_SESSION',
            payload: {
              student: data.student,
              enrollment: data.enrollment,
              certification: data.certification,
              session: data.session,
              events: data.events ?? [],
              redirectCurrentTab: true,
            },
          },
          window.location.origin
        );

        window.setTimeout(() => {
          if (!done) {
            window.removeEventListener('message', onMsg);
            resolve({
              ok: false,
              error: 'Certie Chrome Extension did not respond. Please re-check extension status.',
            });
          }
        }, 3000);
      });

      if (!bridgeResult.ok) {
        setLaunchError(
          bridgeResult.error ?? 'Extension failed to start monitoring session.'
        );
        setLaunching(false);
        return;
      }

      setLaunchedUrl(data.externalUrl);
      // Fallback redirect in case the extension kept this tab open
      window.setTimeout(() => {
        window.location.href = data.externalUrl!;
      }, 600);
    } catch {
      setLaunchError('Network error while launching monitored course.');
      setLaunching(false);
    }
  };

  const platformMeta = PLATFORM_META[assignment.platform];
  const policyMeta = MONITORING_POLICY_META[assignment.monitoringPolicy];
  const isAssessment = assignment.monitoringPolicy === 'ASSESSMENT';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-full px-3 py-1">
            <ShieldCheck className="w-4 h-4" />
            Verified Assignment Tracking Link
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Assignment Overview */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center rounded-md bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold">
                {platformMeta.label}
              </span>
              <h1 className="text-2xl font-bold text-slate-900 mt-2">
                {assignment.title}
              </h1>
              <p className="text-sm text-slate-600 mt-1">{assignment.description}</p>
            </div>
            {enrollment && (
              <StatusBadge kind="enrollment" value={enrollment.enrollment_status} />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Monitoring Policy
              </div>
              <div className="font-bold text-slate-900 mt-1">{policyMeta.label}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-500" /> Deadline
              </div>
              <div className="font-bold text-slate-900 mt-1">
                {assignment.deadline
                  ? new Date(assignment.deadline).toLocaleDateString()
                  : 'No deadline'}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-cyan-600" /> Approved Domains
              </div>
              <div className="font-mono text-[11px] text-slate-800 mt-1 truncate">
                {assignment.allowedDomains.join(', ') || 'Assigned Course Host'}
              </div>
            </div>
          </div>
        </section>

        {/* Step 1: Student Identification & Automatic Enrollment */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-600" />
              Step 1: Student Identification & Enrollment
            </h2>
            {student && enrollment && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Enrolled
              </span>
            )}
          </div>

          {student && enrollment ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950 space-y-1">
              <p className="font-semibold">
                {student.full_name} ({student.student_id ?? student.email}) • Section:{' '}
                {student.section ?? '—'}
              </p>
              <p className="text-xs text-emerald-800">
                {alreadyEnrolledNotice
                  ? 'Existing enrollment located — duplicate enrollment prevented.'
                  : 'You have been automatically enrolled in this certification assignment.'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleEnroll} className="space-y-4">
              <div className="inline-grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('academic');
                    setEnrollError(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 ${
                    authMode === 'academic'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Student ID & Section
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('supabase');
                    setEnrollError(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 ${
                    authMode === 'supabase'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Account Sign-In
                </button>
              </div>

              {enrollError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{enrollError}</span>
                </div>
              )}

              {authMode === 'academic' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Juan Dela Cruz"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="2026-00142"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Section *
                    </label>
                    <input
                      type="text"
                      required
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      placeholder="BSIT-3A"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={enrolling}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold px-5 py-2.5"
              >
                {enrolling ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Enrolling...
                  </>
                ) : (
                  'Verify Identity & Enroll'
                )}
              </button>
            </form>
          )}
        </section>

        {/* Step 2: Certie Chrome Extension Check */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Chrome className="w-5 h-5 text-blue-600" />
              Step 2: Certie Chrome Extension Check
            </h2>

            <button
              type="button"
              onClick={checkExtension}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 px-3 py-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${extStatus === 'checking' ? 'animate-spin' : ''}`}
              />
              Re-check Extension
            </button>
          </div>

          {extStatus === 'checking' ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              Checking communication with the Certie Chrome Extension...
            </div>
          ) : extStatus === 'connected' ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">
                  Certie Chrome Extension Connected (v{extVersion})
                </p>
                <p className="mt-0.5">
                  The extension is ready to monitor your session when you launch the
                  course below.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Certie Chrome Extension Not Detected</p>
                  <p className="mt-0.5">
                    You must install and enable the Certie Chrome Extension in Google
                    Chrome before opening this monitored certification.
                  </p>
                </div>
              </div>
              <ol className="list-decimal pl-5 space-y-1 text-amber-900">
                <li>
                  Download and extract the Certie extension package (
                  <code>certie-extension.zip</code>) provided by your instructor.
                </li>
                <li>
                  Open Google Chrome and navigate to <code>chrome://extensions</code>.
                </li>
                <li>
                  Enable <strong>Developer mode</strong> in the top-right corner.
                </li>
                <li>
                  Click <strong>Load unpacked</strong> and select the extracted{' '}
                  <code>certie/extension/dist</code> folder.
                </li>
                <li>
                  Reload this page or click <strong>Re-check Extension</strong> above.
                </li>
              </ol>
            </div>
          )}
        </section>

        {/* Step 3: Monitoring Disclosure, Acknowledgement & Launch */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Step 3: Monitoring Disclosure & Readiness Acknowledgment
            </h2>
            <p className="text-sm text-slate-600">{policyMeta.summary}</p>
          </div>

          <div
            className={`rounded-xl border p-4 text-xs flex items-start gap-2.5 ${
              isAssessment
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>
                {isAssessment ? 'Assessment Monitoring Rules:' : 'Course Monitoring Rules:'}
              </strong>{' '}
              {isAssessment
                ? `Browser window fullscreen is required on launch. Tab switches, off-domain navigation, window focus loss, and fullscreen exits are logged as violations (threshold: ${assignment.violationThreshold}${
                    assignment.autoTerminate ? ', auto-terminates at threshold' : ''
                  }).`
                : 'Standard window mode (fullscreen not required). Ordinary tab switches and visited course URLs are logged for instructor review, while off-domain visits (e.g., external AI/search tools) are flagged as violations without auto-terminating your session.'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-blue-600" /> Required
                Acknowledgments
              </span>
              <span>
                {checked.filter(Boolean).length} / {READINESS_ACKNOWLEDGEMENTS.length}
              </span>
            </div>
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
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>{text}</span>
              </label>
            ))}
          </div>

          {launchError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{launchError}</span>
            </div>
          )}

          {launchedUrl && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-2">
              <p className="font-bold">
                Monitoring session started — redirecting to the external platform...
              </p>
              <a
                href={launchedUrl}
                className="inline-flex items-center gap-1 font-semibold text-blue-700 underline"
              >
                Click here if not redirected automatically{' '}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <button
            type="button"
            disabled={
              !student ||
              !enrollment ||
              extStatus !== 'connected' ||
              !allChecked ||
              launching
            }
            onClick={handleStartMonitoringAndRedirect}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm py-3.5 px-5 shadow-sm transition-colors"
          >
            {launching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Initializing Monitoring & Redirecting...
              </>
            ) : (
              <>
                <ExternalLink className="w-4 h-4" />
                Start Monitoring & Continue to External Course
              </>
            )}
          </button>
        </section>
      </main>
    </div>
  );
};
