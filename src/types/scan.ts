import { IntelProviderResult } from './provider';
import { CommunityReportItem } from './report';
import { EvidenceType, OverviewCardItem, RiskVerdict } from './risk';

export type ScanTabType = 'website' | 'phone' | 'bank' | 'message';

export type ScanUiState =
  | 'initial'
  | 'loading'
  | 'success'
  | 'warning'
  | 'danger'
  | 'unknown'
  | 'error'
  | 'partial_data'
  | 'provider_unavailable';

export interface DnsRecord {
  type: 'A' | 'AAAA' | 'MX' | 'NS' | 'TXT' | 'CNAME';
  value: string;
  ttl?: string;
}

export interface TlsCertificateInfo {
  available: boolean;
  authorized: boolean | null;
  authorizationError: string | null;
  issuer: string | null;
  validFrom: string | null;
  validTo: string | null;
  subjectAltName: string | null;
  protocol: string | null;
}

export interface RedirectHop {
  step: number;
  url: string;
  statusCode: number;
}

export interface DomainForensics {
  domain: string;
  registrationDate: string | null;
  expirationDate: string | null;
  registrar: string | null;
  registrantName: string | null;
  ipAddress: string | null;
  ipLocation: string | null;
  asn: string | null;
  hostingProvider: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  tlsCertificate: TlsCertificateInfo;
  dnsRecords: DnsRecord[];
  redirectChain: RedirectHop[];
}

export interface SecurityFinding {
  id: string;
  evidenceId?: string;
  title: string;
  description: string;
  evidenceType: EvidenceType;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  source: string;
  recommendation?: string;
}

export interface HtmlObservationMeta {
  title: string | null;
  description: string | null;
  formCount: number;
  passwordInputCount: number;
  externalFormActions: string[];
  externalScriptDomains: string[];
  securityHeaders: {
    strictTransportSecurity: string | null;
    contentSecurityPolicy: string | null;
    xFrameOptions: string | null;
    server: string | null;
  };
}

export interface BrowserFormObservation {
  formIndex: number;
  actionUrl: string | null;
  actionDomain: string | null;
  isExternalAction: boolean;
  method: string;
  classification:
    | 'login_form'
    | 'otp_form'
    | 'payment_transfer_form'
    | 'card_collection_form'
    | 'personal_info_form'
    | 'search_or_other';
  inputTypes: string[];
  hasPasswordField: boolean;
  hasOtpField: boolean;
}

export interface BrowserObservationData {
  executed: boolean;
  sandboxStatus: 'COMPLETED' | 'SKIPPED_MALICIOUS' | 'DISABLED' | 'ERROR';
  statusNote: string;
  engineLabel: string;
  finalUrl: string | null;
  redirectChain: RedirectHop[];
  title: string | null;
  metaDescription: string | null;
  headings: string[];
  navigationLabels: string[];
  visibleTextPreview: string;
  forms: BrowserFormObservation[];
  externalLinksCount: number;
  externalScriptDomains: string[];
  connectedDomains: string[];
  thirdPartyRequestCount: number;
  downloadAttemptsBlocked: number;
  networkErrorsCount: number;
  safeInteractions: {
    action: string;
    outcome: string;
    safeNote: string;
  }[];
  screenshotArtifactPath: string | null;
  screenshotPublicUrl: string | null;
}

export interface StructuredAiFinding {
  id: string;
  category: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  confidence: 'low' | 'medium' | 'high';
  description: string;
  evidenceIds: string[];
  recommendation: string;
}

export interface AiAnalysisResult {
  available: boolean;
  mode: 'gemini_ai' | 'static_heuristic' | 'unavailable';
  modelUsed?: string;
  confidence: 'low' | 'medium' | 'high';
  pageSummary: string;
  brandImpersonationSignals: string[];
  abnormalBehaviors: string[];
  suspiciousLinks: string[];
  sensitiveInfoRequests: string[];
  safeInteractionChecks: {
    action: string;
    outcome: string;
    safeNote: string;
  }[];
  evidenceNotes: string[];
  aiFindings?: StructuredAiFinding[];
  limitations?: string[];
  needsManualReview?: boolean;
  browserObservation?: BrowserObservationData;
  screenshotPreview: {
    title: string;
    simulatedUrlBar: string;
    httpStatus: number | null;
    responseTimeMs: number | null;
    realScreenshotUrl: string | null;
    capturedHeadline: string;
    capturedSubtext: string;
    hasLoginForm: boolean;
    hasPaymentPrompt: boolean;
  };
  htmlMeta?: HtmlObservationMeta;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  category: 'scan' | 'alert' | 'community' | 'update';
}

export type UserFeedbackType = 'report_scam' | 'false_positive' | 'additional_evidence';

export type UserFeedbackReasonCode =
  | 'phishing_login'
  | 'financial_fraud'
  | 'malware_apk'
  | 'impersonation_brand'
  | 'false_positive_safe'
  | 'dead_link_takedown'
  | 'other_reason';

export interface PublicUserFeedbackItem {
  id: string;
  scanId: string;
  domain: string;
  targetHostname?: string;
  feedbackType: UserFeedbackType;
  reasonCode: UserFeedbackReasonCode;
  reasonLabel: string;
  maskedEmail: string;
  detailText: string;
  hasImageEvidence: boolean;
  imageUrl: string | null;
  createdAt: string;
}

export interface UserFeedbackSummary {
  totalCount: number;
  scamReportCount: number;
  falsePositiveCount: number;
  additionalEvidenceCount: number;
  scoreAdjustment: number;
  recentItems: PublicUserFeedbackItem[];
}

export interface WebsiteScanReport {
  id: string;
  inputUrl: string;
  normalizedDomain: string;
  targetHostname?: string;
  scanTimestamp: string;
  uiState: ScanUiState;
  verdict: RiskVerdict;
  overviewCards: OverviewCardItem[];
  providerResults: IntelProviderResult[];
  forensics: DomainForensics;
  securityFindings: SecurityFinding[];
  aiAnalysis: AiAnalysisResult;
  timeline: TimelineEvent[];
  relatedCommunityReports: CommunityReportItem[];
  deepPhishingSignals?: {
    id: string;
    category: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    description: string;
  }[];
  userFeedback?: UserFeedbackSummary;
}

export interface PhoneLookupResult {
  normalizedPhone: string;
  maskedPhone: string;
  carrier: string;
  lineType: string;
  communityMatchesCount: number;
  matchedReports: CommunityReportItem[];
  summary: string;
}

export interface BankLookupResult {
  bankCode: string;
  bankName: string;
  maskedAccountNumber: string;
  formatValid: boolean;
  accountHint: string;
  accountNameVerificationNote: string;
  communityMatchesCount: number;
  matchedReports: CommunityReportItem[];
  summary: string;
}

export interface MessageAnalysisResult {
  analysisMode: 'gemini_ai' | 'static_heuristic';
  extractedUrls: string[];
  extractedPhones: string[];
  extractedBanks: string[];
  detectedPatterns: string[];
  riskHint: string;
  explanation: string;
  urlScanPreviews?: {
    url: string;
    scanId: string;
    riskScore: number | null;
    riskLevel: string;
    headline: string;
  }[];
}
