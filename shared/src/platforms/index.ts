import { PLATFORM_META } from '../constants/index';
import type { ExternalPlatform } from '../types/index';

export interface PlatformAdapter {
  id: ExternalPlatform;
  displayName: string;
  integrationMode: 'MANUAL_EVIDENCE' | 'FUTURE_API';
  supportsOAuthOrLti: boolean;
  defaultAllowedDomains: string[];
  extractAllowedDomains: (courseUrl: string, extraDomains?: string[]) => string[];
  isValidCertificateUrl: (url: string) => boolean;
}

function normalizeHost(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function isUrlAllowedForDomains(targetUrl: string, allowedDomains: string[]): boolean {
  const host = normalizeHost(targetUrl);
  if (!host) return false;

  return allowedDomains.some((domain) => {
    const clean = domain.trim().toLowerCase().replace(/^www\./, '');
    if (!clean) return false;
    return host === clean || host.endsWith(`.${clean}`);
  });
}

function createAdapter(id: ExternalPlatform): PlatformAdapter {
  const meta = PLATFORM_META[id];
  return {
    id,
    displayName: meta.label,
    // Designed cleanly for future authorized Cisco/IBM/Workato OAuth/API connectors
    integrationMode: 'MANUAL_EVIDENCE',
    supportsOAuthOrLti: false,
    defaultAllowedDomains: meta.defaultDomains,
    extractAllowedDomains(courseUrl: string, extraDomains: string[] = []): string[] {
      const set = new Set<string>(meta.defaultDomains);
      const courseHost = normalizeHost(courseUrl);
      if (courseHost) set.add(courseHost);
      for (const d of extraDomains) {
        const clean = d.trim().toLowerCase().replace(/^www\./, '');
        if (clean) set.add(clean);
      }
      return Array.from(set);
    },
    isValidCertificateUrl(url: string): boolean {
      return normalizeHost(url) !== null;
    },
  };
}

export const PLATFORM_ADAPTERS: Record<ExternalPlatform, PlatformAdapter> = {
  CISCO_NETACAD: createAdapter('CISCO_NETACAD'),
  IBM_SKILLSBUILD: createAdapter('IBM_SKILLSBUILD'),
  WORKATO_ACADEMY: createAdapter('WORKATO_ACADEMY'),
  OTHER: createAdapter('OTHER'),
};

export function getPlatformAdapter(platform: ExternalPlatform): PlatformAdapter {
  return PLATFORM_ADAPTERS[platform] ?? PLATFORM_ADAPTERS.OTHER;
}
