'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ClipboardList,
  Eye,
  FileCheck2,
  FilterX,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  PLATFORM_META,
  type Certification,
  type DashboardMetrics,
  type EnrollmentMonitoringRow,
  type EnrollmentStatus,
  type VerificationStatus,
} from '@certie/shared';
import { StatusBadge } from './StatusBadge';

interface DashboardClientProps {
  initialConfigured: boolean;
  initialError?: string;
  initialMetrics: DashboardMetrics;
  initialRows: EnrollmentMonitoringRow[];
  certifications: Certification[];
}

function formatDuration(seconds: number): string {
  if (!seconds) return '0m 0s';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${secs}s`;
}

export const DashboardClient: React.FC<DashboardClientProps> = ({
  initialConfigured,
  initialError,
  initialMetrics,
  initialRows,
  certifications,
}) => {
  const [configured, setConfigured] = useState(initialConfigured);
  const [error, setError] = useState<string | undefined>(initialError);
  const [metrics, setMetrics] = useState<DashboardMetrics>(initialMetrics);
  const [rows, setRows] = useState<EnrollmentMonitoringRow[]>(initialRows);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [certFilter, setCertFilter] = useState('');
  const [enrollmentFilter, setEnrollmentFilter] = useState<EnrollmentStatus | ''>('');
  const [verificationFilter, setVerificationFilter] = useState<
    VerificationStatus | 'NONE' | ''
  >('');
  const [onlyWithViolations, setOnlyWithViolations] = useState(false);

  const uniqueSections = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => {
      if (r.student?.section) set.add(r.student.section);
    });
    return Array.from(set).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const nameMatch = r.student.full_name.toLowerCase().includes(q);
        const idMatch = (r.student.student_id ?? '').toLowerCase().includes(q);
        if (!nameMatch && !idMatch) return false;
      }
      if (sectionFilter && r.student.section !== sectionFilter) return false;
      if (certFilter && r.certification.id !== certFilter) return false;
      if (enrollmentFilter && r.enrollment.enrollment_status !== enrollmentFilter) {
        return false;
      }
      if (verificationFilter === 'NONE' && r.evidence !== null) return false;
      if (
        verificationFilter &&
        verificationFilter !== 'NONE' &&
        r.evidence?.verification_status !== verificationFilter
      ) {
        return false;
      }
      if (onlyWithViolations && r.totalViolations === 0) return false;
      return true;
    });
  }, [
    rows,
    search,
    sectionFilter,
    certFilter,
    enrollmentFilter,
    verificationFilter,
    onlyWithViolations,
  ]);

  const hasFilters = Boolean(
    search ||
      sectionFilter ||
      certFilter ||
      enrollmentFilter ||
      verificationFilter ||
      onlyWithViolations
  );

  const clearFilters = () => {
    setSearch('');
    setSectionFilter('');
    setCertFilter('');
    setEnrollmentFilter('');
    setVerificationFilter('');
    setOnlyWithViolations(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(undefined);
    try {
      const res = await fetch('/api/admin/sessions', { cache: 'no-store' });
      const data = (await res.json()) as {
        configured?: boolean;
        error?: string;
        metrics?: DashboardMetrics;
        rows?: EnrollmentMonitoringRow[];
      };
      if (!res.ok) {
        setError(data.error ?? 'Failed to refresh records.');
        return;
      }
      if (typeof data.configured === 'boolean') setConfigured(data.configured);
      if (data.error) setError(data.error);
      if (data.metrics) setMetrics(data.metrics);
      if (data.rows) setRows(data.rows);
    } catch {
      setError('Network error while refreshing monitoring records.');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Student Certification Monitoring
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track assigned external courses, browser monitoring sessions, violations, and
            certificate verifications.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="self-start inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold px-4 py-2.5 shadow-sm transition-colors"
        >
          {refreshing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          Refresh Records
        </button>
      </div>

      {(!configured || error) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Backend Configuration Notice</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Summary Metric Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Enrollments</span>
            <ClipboardList className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {metrics.totalEnrollments}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Sessions</span>
            <Clock className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="text-2xl font-extrabold text-blue-700 mt-2">
            {metrics.activeSessions}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Flagged</span>
            <AlertOctagon className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-extrabold text-red-700 mt-2">
            {metrics.flaggedSessions}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Review</span>
            <FileCheck2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-2">
            {metrics.pendingVerifications}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Verified</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            {metrics.verifiedCompletions}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Violations</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {metrics.totalViolations}
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name or ID..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Sections</option>
            {uniqueSections.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <select
            value={certFilter}
            onChange={(e) => setCertFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Certifications</option>
            {certifications.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={enrollmentFilter}
            onChange={(e) =>
              setEnrollmentFilter(e.target.value as EnrollmentStatus | '')
            }
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Course Statuses</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Course Completed</option>
          </select>

          <select
            value={verificationFilter}
            onChange={(e) =>
              setVerificationFilter(
                e.target.value as VerificationStatus | 'NONE' | ''
              )
            }
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">All Verification States</option>
            <option value="PENDING">Pending Review</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
            <option value="NONE">Not Submitted</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-1">
          <div className="flex items-center gap-4">
            <span>
              Showing <strong>{filteredRows.length}</strong> of{' '}
              <strong>{rows.length}</strong> student enrollments
            </span>
            <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyWithViolations}
                onChange={(e) => setOnlyWithViolations(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Only show enrollments with violations
            </label>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
            >
              <FilterX className="w-3.5 h-3.5" /> Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Student Monitoring Table */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">
              No student monitoring records found
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Assign certifications to sections or students under Certifications, then
              have students open their courses via the Certie Chrome Extension.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Assigned Certification</th>
                  <th className="py-3.5 px-4">Enrollment</th>
                  <th className="py-3.5 px-4">Session Status</th>
                  <th className="py-3.5 px-4">Monitored Time</th>
                  <th className="py-3.5 px-4">Violations</th>
                  <th className="py-3.5 px-4">Evidence Verification</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row) => (
                  <tr
                    key={row.enrollment.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {row.student.full_name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {row.student.student_id} • {row.student.section}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 max-w-[220px] truncate">
                        {row.certification.title}
                      </div>
                      <div className="text-xs text-blue-600 font-medium">
                        {PLATFORM_META[row.certification.platform].shortLabel}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge
                        kind="enrollment"
                        value={row.enrollment.enrollment_status}
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      {row.latestSession ? (
                        <StatusBadge kind="session" value={row.latestSession.status} />
                      ) : (
                        <span className="text-xs text-slate-400">Not started</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                      {formatDuration(row.totalMonitoredSeconds)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold text-xs px-2.5 py-0.5 rounded-full border ${
                          row.totalViolations > 0
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {row.totalViolations > 0
                          ? `${row.totalViolations} Violation${
                              row.totalViolations === 1 ? '' : 's'
                            }`
                          : '0'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {row.evidence ? (
                        <StatusBadge
                          kind="verification"
                          value={row.evidence.verification_status}
                        />
                      ) : (
                        <span className="text-xs text-slate-400">Not submitted</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      {row.latestSession ? (
                        <Link
                          href={`/admin/sessions/${row.latestSession.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Session
                        </Link>
                      ) : null}
                      {row.evidence ? (
                        <Link
                          href="/admin/evidence"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 hover:bg-emerald-50 text-emerald-700 text-xs font-semibold px-3 py-1.5"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          Review
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
