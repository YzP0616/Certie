'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Archive,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  PowerOff,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  MONITORING_POLICY_META,
  PLATFORM_META,
  type CertificationStatus,
  type ExternalPlatform,
  type MonitoringPolicyType,
  type Profile,
} from '@certie/shared';
import type { CertificationWithCounts } from '@/lib/queries';
import { StatusBadge } from './StatusBadge';

interface CertificationsManagerProps {
  initialCertifications: CertificationWithCounts[];
  students: Profile[];
}

interface FormState {
  id?: string;
  title: string;
  description: string;
  platform: ExternalPlatform;
  externalUrl: string;
  allowedDomainsText: string;
  targetSectionsText: string;
  selectedStudentIds: string[];
  monitoringPolicy: MonitoringPolicyType;
  violationThreshold: number;
  autoTerminate: boolean;
  deadline: string;
  status: CertificationStatus;
  generateTrackingLink: boolean;
}

const EMPTY_FORM: FormState = {
  title: '',
  description: '',
  platform: 'CISCO_NETACAD',
  externalUrl: '',
  allowedDomainsText: 'netacad.com, skillsforall.com, credly.com',
  targetSectionsText: 'ALL',
  selectedStudentIds: [],
  monitoringPolicy: 'COURSE',
  violationThreshold: 10,
  autoTerminate: false,
  deadline: '',
  status: 'PUBLISHED',
  generateTrackingLink: true,
};

export const CertificationsManager: React.FC<CertificationsManagerProps> = ({
  initialCertifications,
  students,
}) => {
  const router = useRouter();
  const [certs, setCerts] = useState(initialCertifications);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRosterId, setExpandedRosterId] = useState<string | null>(null);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cert: CertificationWithCounts) => {
    setForm({
      id: cert.id,
      title: cert.title,
      description: cert.description,
      platform: cert.platform,
      externalUrl: cert.external_url,
      allowedDomainsText: (cert.allowed_domains ?? []).join(', '),
      targetSectionsText: (cert.target_sections ?? []).join(', '),
      selectedStudentIds: [],
      monitoringPolicy: cert.monitoring_policy,
      violationThreshold: cert.violation_threshold,
      autoTerminate: cert.auto_terminate,
      deadline: cert.deadline ? cert.deadline.slice(0, 10) : '',
      status: cert.status,
      generateTrackingLink: Boolean(cert.tracking_token),
    });
    setError(null);
    setModalOpen(true);
  };

  const handlePlatformChange = (platform: ExternalPlatform) => {
    const defaults = PLATFORM_META[platform].defaultDomains.join(', ');
    setForm((prev) => ({
      ...prev,
      platform,
      allowedDomainsText: defaults,
    }));
  };

  const handlePolicyChange = (policy: MonitoringPolicyType) => {
    const meta = MONITORING_POLICY_META[policy];
    setForm((prev) => ({
      ...prev,
      monitoringPolicy: policy,
      violationThreshold: meta.defaultThreshold,
      autoTerminate: meta.defaultAutoTerminate,
    }));
  };

  const reloadFromServer = async () => {
    const res = await fetch('/api/admin/certifications', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        certifications?: CertificationWithCounts[];
      };
      if (data.certifications) setCerts(data.certifications);
    }
    router.refresh();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const payload = {
      title: form.title,
      description: form.description,
      platform: form.platform,
      externalUrl: form.externalUrl,
      allowedDomains: form.allowedDomainsText
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean),
      targetSections: form.targetSectionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      studentProfileIds: form.selectedStudentIds,
      monitoringPolicy: form.monitoringPolicy,
      violationThreshold: Number(form.violationThreshold),
      autoTerminate: form.autoTerminate,
      deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
      status: form.status,
      generateTrackingLink: form.generateTrackingLink,
    };

    try {
      const endpoint = form.id
        ? `/api/admin/certifications/${form.id}`
        : '/api/admin/certifications';
      const method = form.id ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Unable to save certification assignment.');
        return;
      }

      setModalOpen(false);
      await reloadFromServer();
    } catch {
      setError('Network error while saving assignment.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: CertificationStatus) => {
    setBusyId(id);
    try {
      await fetch(`/api/admin/certifications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      await reloadFromServer();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" and its associated monitoring records?`)) {
      return;
    }
    setBusyId(id);
    try {
      await fetch(`/api/admin/certifications/${id}`, { method: 'DELETE' });
      await reloadFromServer();
    } finally {
      setBusyId(null);
    }
  };

  const handleTrackingAction = async (
    id: string,
    action: 'generate' | 'regenerate' | 'deactivate' | 'activate'
  ) => {
    setBusyId(id);
    try {
      await fetch(`/api/admin/certifications/${id}/tracking-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      await reloadFromServer();
    } finally {
      setBusyId(null);
    }
  };

  const getTrackingUrl = (token: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    return `${origin}/track/${token}`;
  };

  const handleCopyTrackingUrl = async (certId: string, token: string) => {
    const url = getTrackingUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(certId);
      setTimeout(() => setCopiedId((prev) => (prev === certId ? null : prev)), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            External Certification Assignments
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create, configure, publish, archive, or remove external certification tracks
            from Cisco, IBM SkillsBuild, Workato Academy, and other platforms.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="self-start inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Certification Assignment
        </button>
      </div>

      {certs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Award className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-800">
            No certification assignments yet
          </h2>
          <p className="text-xs text-slate-500">
            Click &ldquo;New Certification Assignment&rdquo; to assign an external
            course URL to students or sections.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {certs.map((cert) => {
            const platform = PLATFORM_META[cert.platform];
            const policy = MONITORING_POLICY_META[cert.monitoring_policy];
            const isBusy = busyId === cert.id;

            return (
              <div
                key={cert.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold">
                      {platform.label}
                    </span>
                    <StatusBadge kind="certification" value={cert.status} />
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{cert.title}</h2>
                    <p className="text-sm text-slate-600 mt-1">{cert.description}</p>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 shrink-0">External URL</span>
                      <a
                        href={cert.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-blue-600 hover:underline truncate"
                      >
                        {cert.external_url}
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-blue-600" /> Policy
                      </span>
                      <span className="font-semibold text-slate-800">
                        {policy.label} (Threshold: {cert.violation_threshold}
                        {cert.auto_terminate ? ', Auto-Terminate' : ''})
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-500" /> Target Sections
                      </span>
                      <span className="font-mono text-slate-800">
                        {(cert.target_sections ?? []).length > 0
                          ? cert.target_sections!.join(', ')
                          : 'Manual Enrollments'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Deadline</span>
                      <span className="font-medium text-slate-800">
                        {cert.deadline
                          ? new Date(cert.deadline).toLocaleDateString()
                          : 'No deadline'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5">
                      <div className="text-slate-500">Enrolled</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {cert.enrollmentCount}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50/70 p-2.5">
                      <div className="text-emerald-700">Verified</div>
                      <div className="font-bold text-emerald-800 mt-0.5">
                        {cert.verifiedCount}
                      </div>
                    </div>
                    <div className="rounded-xl bg-red-50/70 p-2.5">
                      <div className="text-red-700">Flagged</div>
                      <div className="font-bold text-red-800 mt-0.5">
                        {cert.flaggedCount}
                      </div>
                    </div>
                  </div>

                  {/* Enrollment Status Breakdown */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-medium text-slate-700">
                          {cert.assignedCount ?? 0} Assigned
                        </span>
                        <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 font-medium text-blue-700">
                          {cert.inProgressCount ?? 0} In Progress
                        </span>
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-medium text-emerald-700">
                          {cert.completedCount ?? 0} Completed
                        </span>
                      </div>

                      {cert.enrollmentCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRosterId((prev) =>
                              prev === cert.id ? null : cert.id
                            )
                          }
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
                        >
                          {expandedRosterId === cert.id ? (
                            <>
                              Hide Students <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              View Students ({cert.enrollmentCount}){' '}
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {expandedRosterId === cert.id && cert.enrolledStudents?.length > 0 && (
                      <ul className="max-h-36 overflow-y-auto divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200 px-2.5 text-xs">
                        {cert.enrolledStudents.map((st) => (
                          <li
                            key={st.enrollmentId}
                            className="py-1.5 flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium text-slate-800">
                              {st.fullName}{' '}
                              <span className="font-mono text-slate-500">
                                ({st.studentId ?? '—'}
                                {st.section ? ` • ${st.section}` : ''})
                              </span>
                            </span>
                            <StatusBadge kind="enrollment" value={st.enrollmentStatus} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Tracking Link Management */}
                  <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-blue-600" />
                        Student Tracking Link
                      </span>
                      {cert.tracking_token ? (
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                            cert.tracking_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                          }`}
                        >
                          {cert.tracking_active ? 'Active' : 'Deactivated'}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Not generated</span>
                      )}
                    </div>

                    {cert.tracking_token ? (
                      <>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={getTrackingUrl(cert.tracking_token)}
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyTrackingUrl(cert.id, cert.tracking_token!)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-1.5 shrink-0"
                          >
                            {copiedId === cert.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" /> Copy
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTrackingAction(cert.id, 'regenerate')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-2.5 py-1"
                          >
                            <RefreshCw className="w-3 h-3" /> Regenerate
                          </button>
                          {cert.tracking_active ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleTrackingAction(cert.id, 'deactivate')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold px-2.5 py-1"
                            >
                              <PowerOff className="w-3 h-3" /> Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleTrackingAction(cert.id, 'activate')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold px-2.5 py-1"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Reactivate
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTrackingAction(cert.id, 'generate')}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Generate Tracking Link
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEdit(cert)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>

                    {cert.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(cert.id, 'PUBLISHED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold px-3 py-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Publish
                      </button>
                    )}

                    {cert.status !== 'ARCHIVED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(cert.id, 'ARCHIVED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold px-3 py-1.5"
                      >
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(cert.id, cert.title)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold px-3 py-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {form.id
                  ? 'Edit Certification Assignment'
                  : 'Create Certification Assignment'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Certification Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Network Defense (Cisco)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    External Learning Platform *
                  </label>
                  <select
                    value={form.platform}
                    onChange={(e) =>
                      handlePlatformChange(e.target.value as ExternalPlatform)
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
                  >
                    {Object.entries(PLATFORM_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Course objectives, expected modules, and submission expectations..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    External Course URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={form.externalUrl}
                    onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
                    placeholder="https://www.netacad.com/courses/..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Allowed Domains (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.allowedDomainsText}
                    onChange={(e) =>
                      setForm({ ...form, allowedDomainsText: e.target.value })
                    }
                    placeholder="netacad.com, skillsforall.com, credly.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Monitoring Policy
                  </label>
                  <select
                    value={form.monitoringPolicy}
                    onChange={(e) =>
                      handlePolicyChange(e.target.value as MonitoringPolicyType)
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="COURSE">Course Monitoring</option>
                    <option value="ASSESSMENT">Assessment Monitoring</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Violation Threshold
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={form.violationThreshold}
                    onChange={(e) =>
                      setForm({ ...form, violationThreshold: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as CertificationStatus })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="PUBLISHED">Published</option>
                    <option value="DRAFT">Draft</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
              </div>

              {form.monitoringPolicy === 'ASSESSMENT' && (
                <label className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.autoTerminate}
                    onChange={(e) =>
                      setForm({ ...form, autoTerminate: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-amber-400 text-blue-600"
                  />
                  <span>
                    Automatically terminate and flag Assessment session when violation
                    threshold ({form.violationThreshold}) is reached.
                  </span>
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Assign Sections (comma-separated or ALL)
                  </label>
                  <input
                    type="text"
                    value={form.targetSectionsText}
                    onChange={(e) =>
                      setForm({ ...form, targetSectionsText: e.target.value })
                    }
                    placeholder="BSIT-3A, BSCS-3A or ALL"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Deadline (Optional)
                  </label>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              {students.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Also Assign Individual Students (Optional)
                  </label>
                  <div className="max-h-32 overflow-y-auto rounded-xl border border-slate-200 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {students.map((st) => {
                      const checked = form.selectedStudentIds.includes(st.id);
                      return (
                        <label
                          key={st.id}
                          className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setForm((prev) => ({
                                ...prev,
                                selectedStudentIds: checked
                                  ? prev.selectedStudentIds.filter((x) => x !== st.id)
                                  : [...prev.selectedStudentIds, st.id],
                              }))
                            }
                          />
                          <span className="truncate">
                            {st.full_name} ({st.student_id})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {!form.id && (
                <label className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.generateTrackingLink}
                    onChange={(e) =>
                      setForm({ ...form, generateTrackingLink: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-blue-400 text-blue-600"
                  />
                  <span>
                    Generate a unique student tracking link immediately upon creation.
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold px-5 py-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : form.id ? (
                    'Save Changes'
                  ) : (
                    'Create Assignment'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
