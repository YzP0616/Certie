import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  type Certification,
  type LocalExamSessionState,
  type Question,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import {
  buildExamResult,
  createOrResumeSession,
  fetchAuthoritativeSessionState,
  fetchCertificationQuestions,
  fetchCertifications,
} from '../services/examService';
import { setExamState } from '../services/storage';
import { getSupabaseConfigError, isSupabaseConfigured } from '../services/supabase';

interface EntryViewProps {
  onSessionReady: (state: LocalExamSessionState, questions: Question[]) => void;
}

interface FormErrors {
  fullName?: string;
  studentId?: string;
  section?: string;
  certificationId?: string;
}

export const EntryView: React.FC<EntryViewProps> = ({ onSessionReady }) => {
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [loadingCerts, setLoadingCerts] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [section, setSection] = useState('');
  const [certificationId, setCertificationId] = useState('');

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  const loadCerts = async () => {
    setLoadingCerts(true);
    setLoadError(null);
    if (!isSupabaseConfigured()) {
      setLoadError(getSupabaseConfigError());
      setLoadingCerts(false);
      return;
    }

    try {
      const list = await fetchCertifications();
      setCertifications(list);
      if (list.length > 0 && !certificationId) {
        setCertificationId(list[0].id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load certifications.');
    } finally {
      setLoadingCerts(false);
    }
  };

  useEffect(() => {
    void loadCerts();
  }, []);

  const selectedCert = certifications.find((c) => c.id === certificationId) ?? null;

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (fullName.trim().length < 2) {
      next.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (!/^[A-Za-z0-9\-_]{3,32}$/.test(studentId.trim())) {
      next.studentId =
        'Enter a valid Student ID (3-32 letters, numbers, hyphens, or underscores).';
    }
    if (section.trim().length < 1) {
      next.section = 'Please enter your academic section (e.g., BSIT-3A).';
    }
    if (!certificationId) {
      next.certificationId = 'Please select a certification examination.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setResumeNotice(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await createOrResumeSession({
        studentId,
        fullName,
        section,
        certificationId,
      });

      const authState = await fetchAuthoritativeSessionState(res.session.id);
      const questions = await fetchCertificationQuestions(authState.certification.id);

      if (questions.length === 0) {
        throw new Error(
          'No questions found for this certification. Please run supabase/seed.sql first.'
        );
      }

      const nextState: LocalExamSessionState = {
        sessionId: authState.session.id,
        student: authState.student,
        certification: authState.certification,
        status: authState.session.status,
        currentQuestionIndex: 0,
        selectedAnswers: authState.selectedAnswers ?? {},
        violationCount: authState.session.violation_count,
        violations: authState.violations ?? [],
        startedAt: authState.session.started_at,
        endedAt: authState.session.ended_at,
        pausedAt:
          authState.session.status === 'IN_PROGRESS' ? new Date().toISOString() : null,
        totalPausedMs: 0,
        examTabId: null,
        examWindowId: null,
        terminationReason: authState.session.termination_reason,
        result: authState.grade ? buildExamResult(authState.session, authState.grade) : null,
        lastSyncedAt: new Date().toISOString(),
      };

      await setExamState(nextState);

      if (res.resumed && authState.session.status === 'IN_PROGRESS') {
        setResumeNotice(
          `Existing active session for "${authState.certification.title}" restored.`
        );
      }

      onSessionReady(nextState, questions);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Banner */}
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <div className="hidden sm:flex items-center gap-2 text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-full px-3 py-1">
            <ShieldCheck className="w-4 h-4" />
            Monitored Examination Portal
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Form Card */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md">
              <UserCheck className="w-3.5 h-3.5" />
              Step 1 of 2 — Candidate Identification
            </span>
            <h1 className="text-2xl font-bold text-slate-900 mt-3">
              Student Examination Entry
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Enter your academic details and select your assigned certification track to
              continue to readiness verification.
            </p>
          </div>

          {loadError && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={loadCerts}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-900 underline"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
              </button>
            </div>
          )}

          {submitError && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {resumeNotice && (
            <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-sm text-blue-800">
              {resumeNotice}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Student Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Maria Clara Santos"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.fullName ? 'border-red-400 bg-red-50/40' : 'border-slate-300 bg-white'
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs font-medium text-red-600">{errors.fullName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="studentId"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Student ID <span className="text-red-500">*</span>
                </label>
                <input
                  id="studentId"
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g., 2026-00142"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.studentId
                      ? 'border-red-400 bg-red-50/40'
                      : 'border-slate-300 bg-white'
                  }`}
                />
                {errors.studentId && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.studentId}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="section"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Section <span className="text-red-500">*</span>
                </label>
                <input
                  id="section"
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g., BSIT-3A"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.section ? 'border-red-400 bg-red-50/40' : 'border-slate-300 bg-white'
                  }`}
                />
                {errors.section && (
                  <p className="mt-1 text-xs font-medium text-red-600">{errors.section}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="certificationId"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Certification Examination <span className="text-red-500">*</span>
              </label>
              {loadingCerts ? (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading available certifications...
                </div>
              ) : (
                <select
                  id="certificationId"
                  value={certificationId}
                  onChange={(e) => setCertificationId(e.target.value)}
                  disabled={certifications.length === 0}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    errors.certificationId ? 'border-red-400' : 'border-slate-300'
                  }`}
                >
                  <option value="">Select a certification...</option>
                  {certifications.map((cert) => (
                    <option key={cert.id} value={cert.id}>
                      {cert.title}
                    </option>
                  ))}
                </select>
              )}
              {errors.certificationId && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.certificationId}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || loadingCerts || certifications.length === 0}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm py-3 px-5 shadow-sm transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Preparing Session...
                </>
              ) : (
                <>
                  Continue to Readiness Check
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </section>

        {/* Certification Preview & Monitoring Summary */}
        <aside className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <BookOpen className="w-4 h-4 text-blue-600" />
              Selected Examination Overview
            </div>
            {selectedCert ? (
              <div className="space-y-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedCert.title}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {selectedCert.description}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      Duration
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {selectedCert.duration_minutes} minutes
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <HelpCircle className="w-3.5 h-3.5 text-cyan-600" />
                      Questions
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {selectedCert.total_questions} items
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Select a certification examination to view its duration and question count.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-cyan-50/60 p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Transparent Monitoring Policy
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Certie only monitors browser tab switches, window focus loss, fullscreen
              exits, and restricted clipboard/shortcut attempts while your exam is active.
              No webcam, microphone, or personal browsing history is collected.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
};
