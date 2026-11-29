import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getAdminFirestore } from '@/lib/firebase/admin';
import { isSharedHostingDomain } from './phishtank-service';
import {
  PublicUserFeedbackItem,
  UserFeedbackReasonCode,
  UserFeedbackSummary,
  UserFeedbackType,
} from '@/types/scan';

export const USER_FEEDBACK_REASON_OPTIONS: {
  code: UserFeedbackReasonCode;
  label: string;
  recommendedFor: UserFeedbackType[];
}[] = [
  {
    code: 'phishing_login',
    label: 'Giả mạo trang đăng nhập / đánh cắp tài khoản (Facebook, Ngân hàng, VNeID...)',
    recommendedFor: ['report_scam', 'additional_evidence'],
  },
  {
    code: 'financial_fraud',
    label: 'Lừa đảo chuyển tiền, đầu tư tài chính, tiền ảo, việc nhẹ lương cao',
    recommendedFor: ['report_scam', 'additional_evidence'],
  },
  {
    code: 'malware_apk',
    label: 'Phát tán mã độc, tệp .apk / .exe giả mạo ứng dụng',
    recommendedFor: ['report_scam', 'additional_evidence'],
  },
  {
    code: 'impersonation_brand',
    label: 'Mạo danh thương hiệu, cơ quan nhà nước, tổ chức uy tín',
    recommendedFor: ['report_scam', 'additional_evidence'],
  },
  {
    code: 'dead_link_takedown',
    label: 'Trang lừa đảo đã sập hoặc trả về HTTP 404 nhưng vẫn nguy hiểm',
    recommendedFor: ['report_scam', 'additional_evidence'],
  },
  {
    code: 'false_positive_safe',
    label: 'Kết quả quét chưa chính xác — Đây là website chính chủ / an toàn',
    recommendedFor: ['false_positive'],
  },
  {
    code: 'other_reason',
    label: 'Lý do khác (mô tả chi tiết bên dưới)',
    recommendedFor: ['report_scam', 'false_positive', 'additional_evidence'],
  },
];

const REASON_LABEL_MAP = new Map<UserFeedbackReasonCode, string>(
  USER_FEEDBACK_REASON_OPTIONS.map((item) => [item.code, item.label])
);

const COLLECTION_NAME = 'user_feedbacks';
const DATA_DIR = path.join(process.cwd(), '.data');
const LOCAL_FEEDBACK_FILE = path.join(DATA_DIR, 'user-feedbacks.json');
const FEEDBACK_IMAGE_DIR = path.join(DATA_DIR, 'feedback-images');
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB max per evidence screenshot

interface StoredFeedbackRecord extends PublicUserFeedbackItem {
  emailHash: string;
  lookupKey: string;
  targetUrl?: string;
}

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

let localQueue: Promise<void> = Promise.resolve();
function enqueueLocal<T>(fn: () => Promise<T>): Promise<T> {
  const next = localQueue.then(fn, fn);
  localQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function isValidFeedbackEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email.trim());
}

export function maskEmailAddress(rawEmail: string): string {
  const clean = rawEmail.trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return 'nguoi-dung@***';
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (local.length <= 2) {
    return `${local[0] ?? 'u'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

export function getFeedbackReasonLabel(code: UserFeedbackReasonCode): string {
  return REASON_LABEL_MAP.get(code) ?? 'Lý do khác';
}

function buildLookupKey(domain: string, targetHostname?: string): string {
  const cleanHost = (targetHostname || domain).replace(/^www\./, '').toLowerCase();
  if (isSharedHostingDomain(cleanHost)) {
    return cleanHost;
  }
  return domain.replace(/^www\./, '').toLowerCase() || cleanHost;
}

function toPublicItem(record: StoredFeedbackRecord): PublicUserFeedbackItem {
  return {
    id: record.id,
    scanId: record.scanId,
    domain: record.domain,
    targetHostname: record.targetHostname,
    feedbackType: record.feedbackType,
    reasonCode: record.reasonCode,
    reasonLabel: record.reasonLabel,
    maskedEmail: record.maskedEmail,
    detailText: record.detailText,
    hasImageEvidence: record.hasImageEvidence,
    imageUrl: record.imageUrl,
    createdAt: record.createdAt,
  };
}

async function readLocalRecords(): Promise<StoredFeedbackRecord[]> {
  try {
    const raw = await readFile(LOCAL_FEEDBACK_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredFeedbackRecord[]) : [];
  } catch {
    return [];
  }
}

async function appendLocalRecord(record: StoredFeedbackRecord): Promise<void> {
  await enqueueLocal(async () => {
    await mkdir(DATA_DIR, { recursive: true });
    const current = await readLocalRecords();
    current.unshift(record);
    await writeFile(LOCAL_FEEDBACK_FILE, JSON.stringify(current.slice(0, 500), null, 2), 'utf8');
  });
}

async function persistEvidenceImageDataUrl(
  feedbackId: string,
  imageDataUrl: string
): Promise<{ ok: true; imageUrl: string } | { ok: false; error: string }> {
  const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) {
    return {
      ok: false,
      error: 'Định dạng ảnh bằng chứng không hợp lệ. Chỉ hỗ trợ PNG, JPEG hoặc WebP.',
    };
  }

  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME_TO_EXT[mime];
  if (!ext) {
    return { ok: false, error: 'Định dạng ảnh không được hỗ trợ.' };
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Dung lượng ảnh bằng chứng phải nhỏ hơn hoặc bằng 2 MB.',
    };
  }

  await mkdir(FEEDBACK_IMAGE_DIR, { recursive: true });
  const filename = `${feedbackId}.${ext}`;
  await writeFile(path.join(FEEDBACK_IMAGE_DIR, filename), buffer);

  return {
    ok: true,
    imageUrl: `/api/v1/feedback-image/${feedbackId}`,
  };
}

export interface SubmitUserFeedbackInput {
  scanId: string;
  domain: string;
  targetHostname?: string;
  targetUrl?: string;
  feedbackType: UserFeedbackType;
  email: string;
  reasonCode: UserFeedbackReasonCode;
  detailText: string;
  imageDataUrl?: string | null;
}

export async function submitUserFeedback(
  input: SubmitUserFeedbackInput
): Promise<
  | { ok: true; item: PublicUserFeedbackItem }
  | { ok: false; error: string; statusCode: number }
> {
  const cleanEmail = input.email.trim();
  if (!isValidFeedbackEmail(cleanEmail)) {
    return {
      ok: false,
      error: 'Vui lòng cung cấp địa chỉ Email hợp lệ để gửi đánh giá.',
      statusCode: 400,
    };
  }

  if (!REASON_LABEL_MAP.has(input.reasonCode)) {
    return {
      ok: false,
      error: 'Vui lòng chọn lý do đánh giá hợp lệ từ danh sách có sẵn.',
      statusCode: 400,
    };
  }

  const cleanDetail = input.detailText.trim().slice(0, 2000);
  if (cleanDetail.length < 15) {
    return {
      ok: false,
      error: 'Nội dung mô tả chi tiết cần ít nhất 15 ký tự để cộng đồng đối chiếu.',
      statusCode: 400,
    };
  }

  const feedbackId = `fb-${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
  let imageUrl: string | null = null;
  let hasImageEvidence = false;

  if (typeof input.imageDataUrl === 'string' && input.imageDataUrl.trim().length > 0) {
    const saved = await persistEvidenceImageDataUrl(feedbackId, input.imageDataUrl.trim());
    if (!saved.ok) {
      return { ok: false, error: saved.error, statusCode: 400 };
    }
    imageUrl = saved.imageUrl;
    hasImageEvidence = true;
  }

  const cleanDomain = input.domain.replace(/^www\./, '').toLowerCase();
  const cleanHost = (input.targetHostname || cleanDomain).replace(/^www\./, '').toLowerCase();
  const lookupKey = buildLookupKey(cleanDomain, cleanHost);
  const emailHash = createHash('sha256').update(cleanEmail.toLowerCase()).digest('hex').slice(0, 16);

  const record: StoredFeedbackRecord = {
    id: feedbackId,
    scanId: input.scanId,
    domain: cleanDomain,
    targetHostname: cleanHost,
    targetUrl: input.targetUrl?.slice(0, 500),
    lookupKey,
    emailHash,
    feedbackType: input.feedbackType,
    reasonCode: input.reasonCode,
    reasonLabel: getFeedbackReasonLabel(input.reasonCode),
    maskedEmail: maskEmailAddress(cleanEmail),
    detailText: cleanDetail,
    hasImageEvidence,
    imageUrl,
    createdAt: new Date().toISOString(),
  };

  const db = getAdminFirestore();
  if (db) {
    await db
      .collection(COLLECTION_NAME)
      .doc(feedbackId)
      .set(JSON.parse(JSON.stringify(record)));
  } else {
    await appendLocalRecord(record);
  }

  return { ok: true, item: toPublicItem(record) };
}

export function summarizeFeedbackRecords(
  records: PublicUserFeedbackItem[],
  hasOfficialThreatHit = false
): UserFeedbackSummary {
  let scamReportCount = 0;
  let falsePositiveCount = 0;
  let additionalEvidenceCount = 0;
  let rawDelta = 0;

  for (const item of records) {
    if (item.feedbackType === 'report_scam') {
      scamReportCount++;
      rawDelta += item.hasImageEvidence ? 6 : 4;
    } else if (item.feedbackType === 'additional_evidence') {
      additionalEvidenceCount++;
      rawDelta += item.hasImageEvidence ? 5 : 3;
    } else if (item.feedbackType === 'false_positive') {
      falsePositiveCount++;
      if (!hasOfficialThreatHit) {
        rawDelta -= item.hasImageEvidence ? 4 : 3;
      }
    }
  }

  // Bounded weight: meaningful contribution without overpowering hard technical intel
  const boundedDelta = Math.max(-10, Math.min(15, rawDelta));
  const sorted = [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    totalCount: records.length,
    scamReportCount,
    falsePositiveCount,
    additionalEvidenceCount,
    scoreAdjustment: boundedDelta,
    recentItems: sorted.slice(0, 12),
  };
}

export async function getUserFeedbackSummaryForDomain(
  domain: string,
  hostname?: string,
  hasOfficialThreatHit = false
): Promise<UserFeedbackSummary> {
  const cleanDomain = domain.replace(/^www\./, '').toLowerCase();
  const cleanHost = (hostname || cleanDomain).replace(/^www\./, '').toLowerCase();
  const lookupKey = buildLookupKey(cleanDomain, cleanHost);

  const db = getAdminFirestore();
  let matched: StoredFeedbackRecord[] = [];

  if (db) {
    try {
      // Single-field equality query avoids needing custom composite Firestore indexes
      const snap = await db
        .collection(COLLECTION_NAME)
        .where('lookupKey', '==', lookupKey)
        .limit(30)
        .get();
      matched = snap.docs.map((d) => d.data() as StoredFeedbackRecord);
    } catch {
      matched = [];
    }
  } else {
    const all = await readLocalRecords();
    matched = all.filter((item) => item.lookupKey === lookupKey);
  }

  return summarizeFeedbackRecords(matched.map(toPublicItem), hasOfficialThreatHit);
}
