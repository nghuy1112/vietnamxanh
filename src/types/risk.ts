export type RiskLevel =
  | 'low'
  | 'caution'
  | 'medium'
  | 'high'
  | 'critical'
  | 'insufficient_data';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type EvidenceType =
  | 'verified_evidence'
  | 'detected_risk'
  | 'suspicious_signal'
  | 'ai_assessment'
  | 'unverified_community'
  | 'insufficient_data';

export interface DataCoverage {
  availableGroups: number;
  totalGroups: number;
  label: string;
}

export interface RiskVerdict {
  /** Null when status is insufficient_data; 0-100 score is UI calibration only, not absolute fraud probability */
  riskScore: number | null;
  riskLevel: RiskLevel;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  dataCoverage: DataCoverage;
  headline: string;
  summary: string;
  evidenceIds?: string[];
  limitations: string[];
  safetyRecommendations: string[];
}

export type OverviewCardStatus =
  | 'safe'
  | 'warning'
  | 'danger'
  | 'unknown'
  | 'partial';

export interface OverviewCardItem {
  id: string;
  title: string;
  targetSectionId: string;
  status: OverviewCardStatus;
  statusLabel: string;
  shortDescription: string;
  iconName:
    | 'shield'
    | 'globe'
    | 'lock'
    | 'server'
    | 'activity'
    | 'users'
    | 'cpu';
}
