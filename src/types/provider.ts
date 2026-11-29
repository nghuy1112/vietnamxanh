export type ProviderStatus =
  | 'detected'
  | 'clean'
  | 'unchecked'
  | 'unavailable'
  | 'connection_error'
  | 'unauthorized';

export type CanonicalProviderCode =
  | 'DETECTED'
  | 'NOT_DETECTED'
  | 'NO_DATA'
  | 'NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'ERROR';

export type ProviderCategory =
  | 'threat_intel'
  | 'reputation'
  | 'infrastructure'
  | 'community';

export interface IntelProviderResult {
  id: string;
  name: string;
  category: ProviderCategory;
  status: ProviderStatus;
  providerStatusCode?: CanonicalProviderCode;
  providerMode?: string;
  detailLabel: string;
  summary: string;
  threatTypes?: string[];
  checkedAt: string | null;
  dataFreshness?: string | null;
  latencyMs?: number | null;
  externalUrl?: string;
  error?: string | null;
}
