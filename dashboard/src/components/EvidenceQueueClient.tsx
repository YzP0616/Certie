'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, FileCheck2 } from 'lucide-react';
import { PLATFORM_META, type VerificationStatus } from '@certie/shared';
import type { EvidenceQueueItem } from '@/lib/queries';
import { EvidenceReviewCard } from './EvidenceReviewCard';
import { StatusBadge } from './StatusBadge';

interface EvidenceQueueClientProps {
  initialItems: EvidenceQueueItem[];
}

export const EvidenceQueueClient: React.FC<EvidenceQueueClientProps> = ({
  initialItems,
}) => {
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<VerificationStatus | 'ALL'>('ALL');

  const filtered = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((item) => item.evidence.verification_status === filter);
  }, [items, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Completion Evidence Verification
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review student-submitted certificate URLs and uploaded credentials. Course
            completion and verification status are tracked independently.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1 text-xs font-semibold">
          {(['ALL', 'PENDING', 'VERIFIED', 'REJECTED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                filter === tab
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-800">
            No completion evidence in this queue
          </h2>
          <p className="text-xs text-slate-500">
            When students submit a certificate URL or file in the Certie extension, it
            will appear here for verification.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((item) => (
            <div key={item.evidence.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-slate-900">
                    {item.student.full_name}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    ({item.student.student_id} • {item.student.section})
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="font-semibold text-blue-700">
                    {item.certification.title}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({PLATFORM_META[item.certification.platform].shortLabel})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge
                    kind="enrollment"
                    value={item.enrollment.enrollment_status}
                  />
                  {item.latestSessionId && (
                    <Link
                      href={`/admin/sessions/${item.latestSessionId}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-blue-700 text-xs font-semibold px-2.5 py-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Audit Session
                    </Link>
                  )}
                </div>
              </div>

              <EvidenceReviewCard
                evidence={item.evidence}
                onUpdated={(updated) => {
                  setItems((prev) =>
                    prev.map((x) =>
                      x.evidence.id === updated.id ? { ...x, evidence: updated } : x
                    )
                  );
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
