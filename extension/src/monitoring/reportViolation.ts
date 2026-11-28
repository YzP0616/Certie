import type { ViolationType } from '@certie/shared';
import {
  enqueueCentralViolation,
  type ViolationReportOutcome,
} from './violationManager';

export async function reportExamViolation(
  violationType: ViolationType,
  description?: string
): Promise<ViolationReportOutcome> {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'CERTIE_REPORT_VIOLATION',
        violationType,
        description,
      })) as ViolationReportOutcome | undefined;
      if (response) {
        return response;
      }
    } catch {
      // Fallback to local central queue if service worker was waking up
    }
  }
  return enqueueCentralViolation(violationType, description);
}
