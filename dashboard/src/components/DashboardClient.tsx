'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ClipboardList,
  Eye,
  FilterX,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  MAX_VIOLATIONS,
  type Certification,
  type DashboardMetrics,
  type ExamSessionStatus,
  type ExamSessionWithRelations,
} from '@certie/shared';
import { StatusBadge } from './StatusBadge';

interface DashboardClientProps {
  initialConfigured: boolean;
  initialError?: string;
  initialMetrics: DashboardMetrics;
  initialSessions: ExamSessionWithRelations[];
  certifications: Certification[];
}

type SortKey = 'date_desc' | 'date_asc' | 'violations_desc' | 'violations_asc';

const PAGE_SIZE = 10;

function formatDuration(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt) return '—';
  const start = Date.parse(startedAt);
  const end = endedAt ? Date.parse(endedAt) : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';
  const totalSec = Math.round((end - start) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${secs}s`;
}

export const DashboardClient: React.FC<DashboardClientProps> = ({
  initialConfigured,
  initialError,
  initialMetrics,
  initialSessions,
  certifications,
}) => {
  const [configured, setConfigured] = useState(initialConfigured);
  const [error, setError] = useState<string | undefined>(initialError);
  const [metrics, setMetrics] = useState<DashboardMetrics>(initialMetrics);
  const [sessions, setSessions] = useState<ExamSessionWithRelations[]>(initialSessions);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [certFilter, setCertFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExamSessionStatus | ''>('');
  const [sortBy, setSortBy] = useState<SortKey>('date_desc');
  const [page, setPage] = useState(1);

  const uniqueSections = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => {
      if (s.student?.section) set.add(s.student.section);
    });
    return Array.from(set).sort();
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sessions.filter((s) => {
      if (q) {
        const nameMatch = s.student?.full_name?.toLowerCase().includes(q);
        const idMatch = s.student?.student_id?.toLowerCase().includes(q);
        if (!nameMatch && !idMatch) return false;
      }
      if (sectionFilter && s.student?.section !== sectionFilter) return false;
      if (certFilter && s.certification_id !== certFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'date_asc') {
        return Date.parse(a.created_at) - Date.parse(b.created_at);
      }
      if (sortBy === 'violations_desc') {
        return b.violation_count - a.violation_count;
      }
      if (sortBy === 'violations_asc') {
        return a.violation_count - b.violation_count;
      }
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });

    return list;
  }, [sessions, search, sectionFilter, certFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedSessions = filteredSessions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const hasActiveFilters = Boolean(
    search || sectionFilter || certFilter || statusFilter || sortBy !== 'date_desc'
  );

  const clearFilters = () => {
    setSearch('');
    setSectionFilter('');
    setCertFilter('');
    setStatusFilter('');
    setSortBy('date_desc');
    setPage(1);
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
        sessions?: ExamSessionWithRelations[];
      };
      if (!res.ok) {
        setError(data.error ?? 'Failed to refresh dashboard data.');
        return;
      }
      if (typeof data.configured === 'boolean') setConfigured(data.configured);
      if (data.error) setError(data.error);
      if (data.metrics) setMetrics(data.metrics);
      if (data.sessions) setSessions(data.sessions);
    } catch {
      setError('Network error while refreshing examination records.');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Examination Monitoring Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review certification attempts, violation counts, and chronological audit trails.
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
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Attempts
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-3">
            {metrics.totalAttempts}
          </div>
          <p className="text-xs text-slate-500 mt-1">All recorded examination sessions</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Clean Attempts
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-emerald-700 mt-3">
            {metrics.cleanAttempts}
          </div>
          <p className="text-xs text-slate-500 mt-1">Completed with 0 violations</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Flagged / Terminated
            </span>
            <div className="p-2 rounded-xl bg-red-50 text-red-600">
              <AlertOctagon className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-red-700 mt-3">
            {metrics.flaggedAttempts}
          </div>
          <p className="text-xs text-slate-500 mt-1">Auto-terminated at 3 violations</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Recorded Violations
            </span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-amber-700 mt-3">
            {metrics.totalViolations}
          </div>
          <p className="text-xs text-slate-500 mt-1">Total logged integrity events</p>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search student name or student ID..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Filter by section"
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
            onChange={(e) => {
              setCertFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Filter by certification"
          >
            <option value="">All Certifications</option>
            {certifications.map((cert) => (
              <option key={cert.id} value={cert.id}>
                {cert.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ExamSessionStatus | '');
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="FLAGGED">Flagged</option>
            <option value="TIMED_OUT">Timed Out</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="READY">Ready</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="date_desc">Date (Newest first)</option>
              <option value="date_asc">Date (Oldest first)</option>
              <option value="violations_desc">Violations (Highest first)</option>
              <option value="violations_asc">Violations (Lowest first)</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-slate-500">
              Showing <strong>{filteredSessions.length}</strong> of{' '}
              <strong>{sessions.length}</strong> sessions
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
              >
                <FilterX className="w-3.5 h-3.5" />
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Sessions Table */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {paginatedSessions.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">
              No examination sessions found
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {sessions.length === 0
                ? 'Once students take a certification exam through the Certie Chrome Extension, their sessions will appear here.'
                : 'No sessions match your active search or filter criteria.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Student Name</th>
                  <th className="py-3.5 px-4">Student ID</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Certification</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Score</th>
                  <th className="py-3.5 px-4">Violations</th>
                  <th className="py-3.5 px-4">Duration</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginatedSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {s.student?.full_name ?? 'Unknown'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                      {s.student?.student_id ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {s.student?.section ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 max-w-[200px] truncate">
                      {s.certification?.title ?? '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {s.score !== null ? `${s.score}%` : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center font-semibold text-xs px-2 py-0.5 rounded-md ${
                          s.violation_count >= 3
                            ? 'bg-red-50 text-red-700'
                            : s.violation_count > 0
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {s.violation_count} / {MAX_VIOLATIONS}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                      {formatDuration(s.started_at, s.ended_at)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-xs whitespace-nowrap">
                      {new Date(s.created_at).toLocaleDateString()}{' '}
                      {new Date(s.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href={`/admin/sessions/${s.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
