import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getAdminFirestore } from '@/lib/firebase/admin';
import { maskBankAccountNumber, maskPhoneNumber } from '@/lib/utils/cn';
import { AppealRequestPayload, CommunityReportItem, SubmitReportPayload } from '@/types/report';
import { WebsiteScanReport } from '@/types/scan';
import { FirestoreScanDocument } from '@/types/scan-job';
import { getOpenPhishFeed } from './threat-intel-service';

const REPORTS_COLLECTION = 'reports';
const APPEALS_COLLECTION = 'appeals';
const SCANS_COLLECTION = 'scans';

const DATA_DIR = path.join(process.cwd(), '.data');
const LOCAL_FIRESTORE_FILE = path.join(DATA_DIR, 'firestore-local.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const APPEALS_FILE = path.join(DATA_DIR, 'appeals.json');

interface StoredAppeal extends AppealRequestPayload {
  id: string;
  submittedAt: string;
  status: 'received';
}

async function ensureDataDir(): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile<T>(filePath: string, data: T): Promise<void> {
  await ensureDataDir();
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export async function getRealScanReportById(id: string): Promise<WebsiteScanReport | null> {
  const db = getAdminFirestore();
  if (db) {
    const snap = await db.collection(SCANS_COLLECTION).doc(id).get();
    if (!snap.exists) return null;
    return (snap.data() as FirestoreScanDocument).report ?? null;
  }

  const localSnap = await readJsonFile<{
    scans?: Record<string, FirestoreScanDocument>;
  }>(LOCAL_FIRESTORE_FILE, {});
  return localSnap.scans?.[id]?.report ?? null;
}

export async function listRecentRealScans(limit = 10): Promise<WebsiteScanReport[]> {
  const safeLimit = Math.max(1, Math.min(limit, 100));
  const db = getAdminFirestore();
  if (db) {
    const snap = await db
      .collection(SCANS_COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(safeLimit)
      .get();

    return snap.docs
      .map((doc) => (doc.data() as FirestoreScanDocument).report)
      .filter((item): item is WebsiteScanReport => Boolean(item));
  }

  const localSnap = await readJsonFile<{
    scans?: Record<string, FirestoreScanDocument>;
  }>(LOCAL_FIRESTORE_FILE, {});
  const items = Object.values(localSnap.scans ?? {})
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((doc) => doc.report)
    .filter((item): item is WebsiteScanReport => Boolean(item));
  return items.slice(0, safeLimit);
}

export async function getStoredCommunityReports(): Promise<CommunityReportItem[]> {
  const db = getAdminFirestore();
  if (db) {
    const snap = await db
      .collection(REPORTS_COLLECTION)
      .orderBy('submittedAt', 'desc')
      .limit(200)
      .get();
    return snap.docs.map((doc) => doc.data() as CommunityReportItem);
  }

  return readJsonFile<CommunityReportItem[]>(REPORTS_FILE, []);
}

export async function addCommunityReport(
  payload: SubmitReportPayload
): Promise<CommunityReportItem> {
  const id = `RPT-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

  let maskedTarget = payload.targetValue.trim();
  let categoryLabel = 'Website / Tên miền';

  if (payload.targetType === 'phone') {
    maskedTarget = maskPhoneNumber(payload.targetValue);
    categoryLabel = 'Số điện thoại';
  } else if (payload.targetType === 'bank') {
    const bankPrefix = payload.bankCode ? `${payload.bankCode} · ` : '';
    maskedTarget = `${bankPrefix}${maskBankAccountNumber(payload.targetValue)}`;
    categoryLabel = 'Tài khoản ngân hàng';
  } else if (payload.targetType === 'message') {
    maskedTarget = payload.targetValue.trim().slice(0, 80);
    categoryLabel = 'Tin nhắn / Nội dung';
  }

  const newItem: CommunityReportItem = {
    id,
    source: 'community_submission',
    targetType: payload.targetType,
    maskedTargetValue: maskedTarget,
    categoryLabel,
    scamType: payload.scamType,
    riskLevel: 'medium',
    verificationStatus: 'under_review',
    submittedAt: new Date().toISOString(),
    summary: payload.description.trim(),
    evidenceCount: Math.max(1, payload.evidenceFileNames.length),
    affectedRegion: payload.affectedRegion?.trim() || 'Việt Nam',
    moderationNote:
      'Phản ánh vừa được tiếp nhận từ cộng đồng và đang chờ kiểm duyệt đối chiếu bằng chứng.',
  };

  const db = getAdminFirestore();
  if (db) {
    await db.collection(REPORTS_COLLECTION).doc(newItem.id).set(newItem);
    return newItem;
  }

  const existing = await readJsonFile<CommunityReportItem[]>(REPORTS_FILE, []);
  await writeJsonFile(REPORTS_FILE, [newItem, ...existing].slice(0, 500));
  return newItem;
}

export async function findCommunityReportsForDomain(
  domain: string
): Promise<CommunityReportItem[]> {
  const stored = await getStoredCommunityReports();
  const cleanDomain = domain.toLowerCase();
  return stored.filter(
    (item) =>
      item.targetType === 'website' &&
      item.maskedTargetValue.toLowerCase().includes(cleanDomain)
  );
}

export async function findCommunityReportsForPhone(
  normalizedPhone: string
): Promise<CommunityReportItem[]> {
  const stored = await getStoredCommunityReports();
  const masked = maskPhoneNumber(normalizedPhone);
  return stored.filter(
    (item) => item.targetType === 'phone' && item.maskedTargetValue === masked
  );
}

export async function findCommunityReportsForBank(
  bankCode: string,
  accountNumber: string
): Promise<CommunityReportItem[]> {
  const stored = await getStoredCommunityReports();
  const masked = `${bankCode} · ${maskBankAccountNumber(accountNumber)}`;
  return stored.filter(
    (item) => item.targetType === 'bank' && item.maskedTargetValue === masked
  );
}

export async function getAllPublicFeedAndCommunityReports(): Promise<{
  reports: CommunityReportItem[];
  openPhishActiveCount: number;
  storedReportsCount: number;
  storedScansCount: number;
}> {
  const [stored, scans, openPhish] = await Promise.all([
    getStoredCommunityReports(),
    listRecentRealScans(100),
    getOpenPhishFeed(),
  ]);

  const feedEntries: CommunityReportItem[] = [];
  if (openPhish) {
    let idx = 0;
    for (const url of openPhish.urls) {
      if (idx >= 18) break;
      try {
        const host = new URL(url).hostname;
        feedEntries.push({
          id: `OPENPHISH-${idx + 1}`,
          source: 'openphish_feed',
          targetType: 'website',
          maskedTargetValue: host,
          categoryLabel: 'Website / Tên miền',
          scamType: 'Phishing đang hoạt động (OpenPhish Live Feed)',
          riskLevel: 'critical',
          verificationStatus: 'verified',
          submittedAt: new Date(openPhish.fetchedAt).toISOString(),
          summary: `URL đầy đủ bị gắn cờ trên nguồn OpenPhish công khai: ${url.slice(0, 95)}${url.length > 95 ? '...' : ''}`,
          evidenceCount: 1,
          affectedRegion: 'Toàn cầu',
          moderationNote:
            'Đồng bộ trực tiếp từ OpenPhish public feed (https://openphish.com/feed.txt).',
        });
        idx++;
      } catch {
        // Ignore malformed entry
      }
    }
  }

  return {
    reports: [...stored, ...feedEntries],
    openPhishActiveCount: openPhish?.totalCount ?? 0,
    storedReportsCount: stored.length,
    storedScansCount: scans.length,
  };
}

export async function saveAppealRequest(
  payload: AppealRequestPayload
): Promise<StoredAppeal> {
  const record: StoredAppeal = {
    ...payload,
    id: `APL-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`,
    submittedAt: new Date().toISOString(),
    status: 'received',
  };

  const db = getAdminFirestore();
  if (db) {
    await db.collection(APPEALS_COLLECTION).doc(record.id).set(record);
    return record;
  }

  const existing = await readJsonFile<StoredAppeal[]>(APPEALS_FILE, []);
  await writeJsonFile(APPEALS_FILE, [record, ...existing].slice(0, 200));
  return record;
}
