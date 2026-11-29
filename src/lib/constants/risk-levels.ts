import { ProviderStatus } from '@/types/provider';
import { ConfidenceLevel, EvidenceType, RiskLevel } from '@/types/risk';

export interface RiskLevelMeta {
  level: RiskLevel;
  label: string;
  rangeLabel: string;
  shortNote: string;
  badgeClass: string;
  textClass: string;
  ringColor: string;
  barClass: string;
}

/**
 * Initial UI calibration thresholds (0-100).
 * Not an absolute fraud probability; subject to backend calibration in Phase 4.
 */
export const RISK_LEVEL_CONFIG: Record<RiskLevel, RiskLevelMeta> = {
  low: {
    level: 'low',
    label: 'Rủi ro thấp',
    rangeLabel: '0–20',
    shortNote:
      'Chưa ghi nhận tín hiệu nguy hiểm trên các nhóm dữ liệu đã kiểm tra. Vẫn cần cảnh giác với nội dung mới phát sinh.',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    ringColor: '#10b981',
    barClass: 'bg-emerald-500',
  },
  caution: {
    level: 'caution',
    label: 'Có tín hiệu cần lưu ý',
    rangeLabel: '21–40',
    shortNote:
      'Có một vài đặc điểm kỹ thuật hoặc độ tuổi tên miền cần quan sát thêm trước khi nhập thông tin quan trọng.',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    textClass: 'text-sky-600 dark:text-sky-400',
    ringColor: '#0284c7',
    barClass: 'bg-sky-500',
  },
  medium: {
    level: 'medium',
    label: 'Rủi ro trung bình',
    rangeLabel: '41–60',
    shortNote:
      'Phát hiện một số dấu hiệu bất thường hoặc thiếu thông tin minh bạch. Hạn chế giao dịch tài chính nếu chưa xác thực.',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    textClass: 'text-amber-600 dark:text-amber-400',
    ringColor: '#d97706',
    barClass: 'bg-amber-500',
  },
  high: {
    level: 'high',
    label: 'Rủi ro cao',
    rangeLabel: '61–80',
    shortNote:
      'Nhiều chỉ báo kỹ thuật và cảnh báo cộng đồng cho thấy nguy cơ giả mạo hoặc thu thập dữ liệu trái phép.',
    badgeClass:
      'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    textClass: 'text-orange-600 dark:text-orange-400',
    ringColor: '#ea580c',
    barClass: 'bg-orange-500',
  },
  critical: {
    level: 'critical',
    label: 'Rủi ro rất cao',
    rangeLabel: '81–100',
    shortNote:
      'Nhiều nguồn Threat Intelligence uy tín đã gắn cờ cảnh báo. Tuyệt đối không đăng nhập, nhập OTP hoặc chuyển tiền.',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    textClass: 'text-rose-600 dark:text-rose-400',
    ringColor: '#dc2626',
    barClass: 'bg-rose-600',
  },
  insufficient_data: {
    level: 'insufficient_data',
    label: 'Chưa đủ dữ liệu để đánh giá',
    rangeLabel: 'N/A',
    shortNote:
      'Hệ thống chưa thu thập đủ bằng chứng tin cậy để quy đổi thành điểm số rủi ro. Không mặc định kết luận là an toàn.',
    badgeClass:
      'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
    textClass: 'text-slate-600 dark:text-slate-400',
    ringColor: '#64748b',
    barClass: 'bg-slate-500',
  },
};

export const CONFIDENCE_LABELS: Record<
  ConfidenceLevel,
  { label: string; badgeClass: string }
> = {
  low: {
    label: 'Thấp',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  medium: {
    label: 'Trung bình',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  high: {
    label: 'Cao',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
};

export const PROVIDER_STATUS_CONFIG: Record<
  ProviderStatus,
  { label: string; badgeClass: string; iconKey: 'alert' | 'check' | 'clock' | 'off' | 'wifi_off' | 'lock' }
> = {
  detected: {
    label: 'Đã kiểm tra, có phát hiện',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    iconKey: 'alert',
  },
  clean: {
    label: 'Đã kiểm tra, không phát hiện',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    iconKey: 'check',
  },
  unchecked: {
    label: 'Chưa kiểm tra',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    iconKey: 'clock',
  },
  unavailable: {
    label: 'Không khả dụng',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    iconKey: 'off',
  },
  connection_error: {
    label: 'Lỗi kết nối',
    badgeClass:
      'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
    iconKey: 'wifi_off',
  },
  unauthorized: {
    label: 'Không có quyền truy cập',
    badgeClass:
      'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    iconKey: 'lock',
  },
};

export const EVIDENCE_TYPE_CONFIG: Record<
  EvidenceType,
  { label: string; badgeClass: string }
> = {
  verified_evidence: {
    label: 'Bằng chứng đã xác minh',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  detected_risk: {
    label: 'Rủi ro được phát hiện',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  suspicious_signal: {
    label: 'Dấu hiệu nghi vấn',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  ai_assessment: {
    label: 'Đánh giá AI',
    badgeClass:
      'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
  },
  unverified_community: {
    label: 'Báo cáo cộng đồng chưa xác minh',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  insufficient_data: {
    label: 'Chưa có đủ dữ liệu',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};
