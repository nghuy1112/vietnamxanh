import { RiskLevel } from './risk';

export type ReportTargetType = 'website' | 'phone' | 'bank' | 'message';

export type ReportVerificationStatus =
  | 'verified'
  | 'under_review'
  | 'insufficient_evidence'
  | 'rejected';

export type ReportDataSource =
  | 'community_submission'
  | 'openphish_feed'
  | 'urlhaus_feed';

export interface CommunityReportItem {
  id: string;
  source: ReportDataSource;
  targetType: ReportTargetType;
  /** Always masked when containing PII (phone, bank account) */
  maskedTargetValue: string;
  categoryLabel: string;
  scamType: string;
  riskLevel: RiskLevel;
  verificationStatus: ReportVerificationStatus;
  submittedAt: string;
  summary: string;
  evidenceCount: number;
  affectedRegion: string;
  moderationNote: string;
}

export interface SubmitReportPayload {
  targetType: ReportTargetType;
  targetValue: string;
  bankCode?: string;
  scamType: string;
  description: string;
  affectedRegion?: string;
  evidenceFileNames: string[];
  confirmedAccuracy: boolean;
}

export interface AppealRequestPayload {
  targetDomainOrId: string;
  contactEmail: string;
  organizationName: string;
  reason: string;
  supportingUrl?: string;
}
