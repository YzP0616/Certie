import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  MAX_EVIDENCE_FILE_BYTES,
  getPlatformAdapter,
  type CompletionEvidence,
  type Enrollment,
  type StudentAssignmentItem,
} from '@certie/shared';
import { submitCompletionEvidenceRpc } from '../services/monitoringService';

interface EvidenceModalProps {
  item: StudentAssignmentItem;
  studentProfileId: string;
  onClose: () => void;
  onSubmitted: (enrollment: Enrollment, evidence: CompletionEvidence) => void;
}

export const EvidenceModal: React.FC<EvidenceModalProps> = ({
  item,
  studentProfileId,
  onClose,
  onSubmitted,
}) => {
  const existing = item.evidence;
  const [certificateUrl, setCertificateUrl] = useState(existing?.certificate_url ?? '');
  const [completionNotes, setCompletionNotes] = useState(existing?.completion_notes ?? '');
  const [completedOn, setCompletedOn] = useState(
    existing?.completed_on ?? new Date().toISOString().slice(0, 10)
  );
  const [fileName, setFileName] = useState<string | undefined>(
    existing?.evidence_file_name ?? undefined
  );
  const [fileMime, setFileMime] = useState<string | undefined>(
    existing?.evidence_file_mime ?? undefined
  );
  const [fileData, setFileData] = useState<string | undefined>(
    existing?.evidence_file_data ?? undefined
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      setError('Unsupported file type. Upload a PNG, JPG, WEBP image, or PDF document.');
      return;
    }

    if (file.size > MAX_EVIDENCE_FILE_BYTES) {
      setError('File exceeds the 2 MB limit. Please upload a smaller image or PDF.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileName(file.name);
        setFileMime(file.type);
        setFileData(reader.result);
      }
    };
    reader.onerror = () => setError('Failed to read selected file.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = certificateUrl.trim();
    if (!trimmedUrl && !fileData) {
      setError('Provide a public certificate/badge URL or upload a certificate file.');
      return;
    }

    if (trimmedUrl) {
      const adapter = getPlatformAdapter(item.certification.platform);
      if (!adapter.isValidCertificateUrl(trimmedUrl)) {
        setError('Please enter a valid http:// or https:// certificate or badge URL.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await submitCompletionEvidenceRpc({
        enrollmentId: item.enrollment.id,
        studentProfileId,
        certificateUrl: trimmedUrl || undefined,
        evidenceFileName: fileName,
        evidenceFileMime: fileMime,
        evidenceFileData: fileData,
        completionNotes,
        completedOn,
      });
      onSubmitted(res.enrollment, res.evidence);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit completion evidence.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
              Completion Evidence Submission
            </p>
            <h2 className="text-base font-bold text-slate-900">
              {item.certification.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="cert-url"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Public Certificate or Badge URL
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                id="cert-url"
                type="url"
                value={certificateUrl}
                onChange={(e) => setCertificateUrl(e.target.value)}
                placeholder="https://www.credly.com/badges/..."
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Upload Certificate Image or PDF (max 2 MB)
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 hover:border-blue-400 bg-slate-50 px-4 py-3 cursor-pointer transition-colors">
              <div className="flex items-center gap-2.5 text-xs text-slate-700 min-w-0">
                {fileName ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate font-semibold">{fileName}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Choose PNG, JPG, WEBP, or PDF file...</span>
                  </>
                )}
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              {fileName && (
                <span className="text-[11px] text-blue-600 font-semibold shrink-0">
                  Replace
                </span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="completed-on"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Completion Date
              </label>
              <input
                id="completed-on"
                type="date"
                value={completedOn}
                onChange={(e) => setCompletedOn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3 text-[11px] text-blue-900 flex items-start gap-2">
              <FileText className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Submitting marks your course as <strong>Completed</strong> while
                instructor verification remains <strong>Pending Review</strong>.
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="completion-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Completion Notes (Optional)
            </label>
            <textarea
              id="completion-notes"
              rows={2}
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
              placeholder="e.g., Completed all modules and final badge issued on Credly."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold px-5 py-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Completion Evidence'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
