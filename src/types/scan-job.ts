import { IntelProviderResult } from './provider';
import { DataCoverage, RiskLevel } from './risk';
import { WebsiteScanReport } from './scan';

export type ScanJobStatus =
  | 'QUEUED'
  | 'SCANNING'
  | 'ANALYZING'
  | 'VALIDATING'
  | 'THREAT_LOOKUP'
  | 'DOMAIN_ANALYSIS'
  | 'BROWSER_ANALYSIS'
  | 'AI_ANALYSIS'
  | 'CORRELATING'
  | 'SCORING'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED'
  | 'BLOCKED';

export type VerdictLevel =
  | 'LOW'
  | 'GUARDED'
  | 'MODERATE'
  | 'HIGH'
  | 'CRITICAL'
  | 'INSUFFICIENT_DATA';

export interface ScanJobEvent {
  seq: number;
  status: ScanJobStatus;
  progressPercent: number;
  message: string;
  timestamp: string;
  preliminaryWarning?: string;
}

export interface ScanJobEntity {
  id: string;
  userId: string | null;
  urlFingerprint: string;
  redactedUrl: string;
  normalizedUrl: string;
  domain: string;
  status: ScanJobStatus;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  consentToSubmitUrlToThirdParties: boolean;
}

export interface ScanResultEntity {
  id: string;
  scanJobId: string;
  verdict: VerdictLevel;
  riskScore: number | null;
  confidence: 'low' | 'medium' | 'high';
  coverage: {
    availableGroups: number;
    totalGroups: number;
    label: string;
  };
  summary: string;
  generatedAt: string;
  scoringVersion: string;
}

export interface EvidenceEntity {
  id: string;
  scanResultId: string;
  sourceId: string;
  type:
    | 'confirmed_threat_intel'
    | 'suspected_phishing'
    | 'brand_impersonation'
    | 'suspicious_financial'
    | 'domain_anomaly'
    | 'malware_indicator'
    | 'community_report'
    | 'ai_observation';
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  confidence: 'low' | 'medium' | 'high';
  description?: string;
  verificationStatus: 'verified' | 'unverified' | 'observed' | 'ai_inferred';
  subjectType: 'exact_url' | 'hostname' | 'registrable_domain' | 'redirect_destination' | 'ip';
  subjectValue: string;
  collectedAt: string;
  observedAt: string | null;
  expiresAt: string | null;
  dataReference: string | null;
  fingerprint: string;
  sourceLineage: string;
  redactedPayload?: Record<string, unknown>;
}

export interface ProviderResultEntity {
  id: string;
  scanJobId: string;
  providerId?: string;
  provider: string;
  status: IntelProviderResult['status'];
  detected: boolean;
  threatTypes: string[];
  checkedAt: string | null;
  errorCode: string | null;
  detailLabel?: string;
  summary?: string;
}

export interface BrowserFindingEntity {
  id: string;
  scanJobId: string;
  category: string;
  description: string;
  evidenceReference: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
}

export interface AIFindingEntity {
  id: string;
  scanJobId: string;
  model: string;
  modelVersion: string;
  category: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  confidence: 'low' | 'medium' | 'high';
  description: string;
  evidenceIds: string[];
}

export interface ScanArtifactEntity {
  id: string;
  scanJobId: string;
  artifactType: 'viewport_screenshot' | 'dom_metadata' | 'http_headers';
  storageKey: string;
  createdAt: string;
  expiresAt: string | null;
}

export interface ProviderConfigurationEntity {
  providerId: string;
  providerName: string;
  endpoint: string;
  enabled: boolean;
  configured: boolean;
  licenseStatus: 'open_public' | 'free_key_required' | 'commercial_license_required' | 'non_commercial_restricted';
  allowedUsage: string;
  rateLimitConfig: {
    requestsPerMinute: number;
    timeoutMs: number;
    cacheTtlSeconds: number;
  };
  lastSuccessfulCheck: string | null;
}

export interface ScanJobBundle {
  job: ScanJobEntity;
  events: ScanJobEvent[];
  result: ScanResultEntity | null;
  evidences: EvidenceEntity[];
  providerResults: ProviderResultEntity[];
  browserFindings: BrowserFindingEntity[];
  aiFindings: AIFindingEntity[];
  artifacts: ScanArtifactEntity[];
  report: WebsiteScanReport | null;
}

export interface FirestoreScanDocument {
  scanId: string;
  redactedUrl: string;
  urlFingerprint: string;
  domain: string;
  status: ScanJobStatus;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  riskScore: number | null;
  riskLevel: RiskLevel | null;
  confidence: 'low' | 'medium' | 'high' | null;
  coverage: DataCoverage | null;
  summary: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  consentToSubmitUrlToThirdParties: boolean;
  events: ScanJobEvent[];
  result: ScanResultEntity | null;
  browserFindings: BrowserFindingEntity[];
  aiFindings: AIFindingEntity[];
  artifacts: ScanArtifactEntity[];
  report: WebsiteScanReport | null;
}
