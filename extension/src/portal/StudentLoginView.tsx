import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  GraduationCap,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { BRAND_TAGLINE, type Profile } from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { identifyStudentProfile } from '../services/monitoringService';
import { getSupabaseConfigError, isSupabaseConfigured } from '../services/supabase';

interface StudentLoginViewProps {
  onIdentified: (student: Profile) => void;
}

export const StudentLoginView: React.FC<StudentLoginViewProps> = ({ onIdentified }) => {
  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [section, setSection] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError(getSupabaseConfigError());
      return;
    }

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[A-Za-z0-9\-_]{2,32}$/.test(studentId.trim())) {
      setError('Enter a valid Student ID (letters, numbers, hyphens, or underscores).');
      return;
    }
    if (section.trim().length < 1) {
      setError('Please enter your academic section (e.g., BSIT-3A).');
      return;
    }

    setLoading(true);
    try {
      const profile = await identifyStudentProfile({
        studentId,
        fullName,
        section,
        email: email || undefined,
      });
      onIdentified(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-full px-3 py-1">
            <ShieldCheck className="w-4 h-4" />
            External Certification Portal
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <section className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700">
            <GraduationCap className="w-4 h-4" />
            Student Identification
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Monitor External Courses & Submit Verified Badges
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Identify yourself with your Student ID and Section to load external
            certifications assigned by your instructor across Cisco Networking Academy,
            IBM SkillsBuild, Workato Academy, and other approved platforms.
          </p>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-600">
            <p className="font-bold text-slate-800">What Certie Monitors</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Session duration, visited URLs, and allowed learning domains</li>
              <li>Tab switching and browser window focus during active sessions</li>
              <li>Fullscreen state when Assessment Monitoring is configured</li>
              <li>Manual completion evidence (public badge URL or certificate file)</li>
            </ul>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Student Sign In</h2>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            Your section automatically syncs certifications assigned to your class.
          </p>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Juan Dela Cruz"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="studentId"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  Student ID <span className="text-red-500">*</span>
                </label>
                <input
                  id="studentId"
                  type="text"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g., 2026-00142"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="section"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  Section <span className="text-red-500">*</span>
                </label>
                <input
                  id="section"
                  type="text"
                  required
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g., BSIT-3A"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Academic Email (Optional)
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm py-3 px-5 shadow-sm transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading Assignments...
                </>
              ) : (
                <>
                  View Assigned Certifications
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};
