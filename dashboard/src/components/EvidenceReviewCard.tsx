'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  XCircle,
} from 'lucide-react';
import type { CompletionEvidence, VerificationStatus } from '@certie/shared';
import { StatusBadge } from './StatusBadge';

interface EvidenceReviewCardProps {
  evidence: CompletionEvidence;
  onUpdated?: (updated: CompletionEvidence) => void;
}

export const EvidenceReviewCard: React.FC<EvidenceReviewCardProps> = ({
  evidence: initialEvidence,
  onUpdated,
}) => {
  const [evidence, setEvidence] = useState(initialEvidence);
  const [notes, setNotes] = useState(initialEvidence.verification_notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDecision = async (status: VerificationStatus) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/evidence/${evidence.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationStatus: status,
          verificationNotes: notes,
        }),
      });
      const data = (await res.json()) as {
        evidence?: CompletionEvidence;
        error?: string;
      };
      if (!res.ok || !data.evidence) {
        setError(data.error ?? 'Unable to update verification.');
        return;
      }
      setEvidence(data.evidence);
      onUpdated?.(data.evidence);
    } catch {
      setError('Network error while saving verification decision.');
    } finally {
      setSaving(false);
    }
  };

  const isImage = evidence.evidence_file_mime?.startsWith('image/');
  const isPdf = evidence.evidence_file_mime === 'application/pdf';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Submitted Completion Evidence
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Submitted {new Date(evidence.submitted_at).toLocaleString()}
            {evidence.completed_on ? ` • Completed on ${evidence.completed_on}` : ''}
          </p>
        </div>
        <StatusBadge kind="verification" value={evidence.verification_status} />
      </div>

      {evidence.certificate_url && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
          <div className="font-semibold text-slate-600">
            Public Certificate / Badge URL
          </div>
          <a
            href={evidence.certificate_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono text-blue-600 hover:text-blue-800 break-all"
          >
            {evidence.certificate_url}
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      )}

      {evidence.evidence_file_data && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-600" />
              {evidence.evidence_file_name || 'Uploaded Certificate'}
            </span>
            <a
              href={evidence.evidence_file_data}
              download={evidence.evidence_file_name || 'certificate'}
              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
          </div>
          {isImage && (
            <img
              src={evidence.evidence_file_data}
              alt="Submitted Certificate"
              className="max-h-72 rounded-lg border border-slate-200 object-contain bg-white"
            />
          )}
          {isPdf && (
            <p className="text-xs text-slate-600">
              PDF evidence attached — click Download above to inspect in your PDF viewer.
            </p>
          )}
        </div>
      )}

      {evidence.completion_notes && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">Student Notes: </span>
          {evidence.completion_notes}
        </div>
      )}

      <div className="space-y-2 pt-2 border-t border-slate-100">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
          Instructor Verification Notes
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add notes on certificate authenticity, badge ID, or reason for rejection..."
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={saving}
          onClick={() => handleDecision('REJECTED')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold px-4 py-2"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-4 h-4" />}
          Reject Evidence
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handleDecision('VERIFIED')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 shadow-sm"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          Mark as Verified
        </button>
      </div>
    </div>
  );
};
