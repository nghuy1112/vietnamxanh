import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getAdminFirestore } from '@/lib/firebase/admin';
import { WebsiteScanReport } from '@/types/scan';
import {
  EvidenceEntity,
  FirestoreScanDocument,
  ProviderConfigurationEntity,
  ProviderResultEntity,
  ScanJobBundle,
  ScanJobEntity,
  ScanJobEvent,
  ScanJobStatus,
} from '@/types/scan-job';

const SCANS_COLLECTION = 'scans';
const PROVIDERS_SUBCOLLECTION = 'providers';
const EVIDENCE_SUBCOLLECTION = 'evidence';

const DATA_DIR = path.join(process.cwd(), '.data');
const LOCAL_FIRESTORE_FILE = path.join(DATA_DIR, 'firestore-local.json');

interface LocalFirestoreSnapshot {
  scans: Record<string, FirestoreScanDocument>;
  providers: Record<string, ProviderResultEntity[]>;
  evidence: Record<string, EvidenceEntity[]>;
}

let localWriteQueue: Promise<void> = Promise.resolve();

function enqueueLocalOp<T>(fn: () => Promise<T>): Promise<T> {
  const next = localWriteQueue.then(fn, fn);
  localWriteQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function ensureDataDir(): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
}

async function readLocalSnapshot(): Promise<LocalFirestoreSnapshot> {
  try {
    const raw = await readFile(LOCAL_FIRESTORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalFirestoreSnapshot>;
    return {
      scans: parsed.scans && typeof parsed.scans === 'object' ? parsed.scans : {},
      providers:
        parsed.providers && typeof parsed.providers === 'object' ? parsed.providers : {},
      evidence:
        parsed.evidence && typeof parsed.evidence === 'object' ? parsed.evidence : {},
    };
  } catch {
    return { scans: {}, providers: {}, evidence: {} };
  }
}

async function writeLocalSnapshot(snapshot: LocalFirestoreSnapshot): Promise<void> {
  await ensureDataDir();
  const scanEntries = Object.entries(snapshot.scans)
    .sort(([, a], [, b]) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 120);

  const keptIds = new Set(scanEntries.map(([id]) => id));
  const prunedScans: Record<string, FirestoreScanDocument> = Object.fromEntries(scanEntries);
  const prunedProviders: Record<string, ProviderResultEntity[]> = {};
  const prunedEvidence: Record<string, EvidenceEntity[]> = {};

  for (const id of keptIds) {
    if (snapshot.providers[id]) prunedProviders[id] = snapshot.providers[id];
    if (snapshot.evidence[id]) prunedEvidence[id] = snapshot.evidence[id];
  }

  await writeFile(
    LOCAL_FIRESTORE_FILE,
    JSON.stringify(
      {
        scans: prunedScans,
        providers: prunedProviders,
        evidence: prunedEvidence,
      },
      null,
      2
    ),
    'utf8'
  );
}

/**
 * SHA-256 chi dung lam urlFingerprint phuc vu truy van & chong trung lap (deduplication),
 * KHONG dung lam co che ma hoa hai chieu. Moi URL luu tru deu da duoc che token qua redactedUrl.
 */
export function hashUrlFingerprint(url: string): string {
  return createHash('sha256').update(url).digest('hex');
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

function stripUnsafeBlobsFromReport(
  report: WebsiteScanReport | null
): WebsiteScanReport | null {
  if (!report) return null;
  const cloned = JSON.parse(JSON.stringify(report)) as WebsiteScanReport;
  const shotUrl = cloned.aiAnalysis?.screenshotPreview?.realScreenshotUrl;
  // Khong bao gio luu chuoi data:image/ base64 lon vao Firestore document
  if (typeof shotUrl === 'string' && shotUrl.startsWith('data:')) {
    cloned.aiAnalysis.screenshotPreview.realScreenshotUrl = null;
  }
  return cloned;
}

function toPlainFirestoreObject<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildScanDocumentFromJob(
  job: ScanJobEntity,
  events: ScanJobEvent[] = []
): FirestoreScanDocument {
  return {
    scanId: job.id,
    redactedUrl: job.redactedUrl,
    urlFingerprint: job.urlFingerprint,
    domain: job.domain,
    status: job.status,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    riskScore: null,
    riskLevel: null,
    confidence: null,
    coverage: null,
    summary: null,
    errorCode: job.errorCode,
    errorMessage: job.errorMessage,
    consentToSubmitUrlToThirdParties: job.consentToSubmitUrlToThirdParties,
    events,
    result: null,
    browserFindings: [],
    aiFindings: [],
    artifacts: [],
    report: null,
  };
}

function docToScanJobEntity(doc: FirestoreScanDocument): ScanJobEntity {
  return {
    id: doc.scanId,
    userId: null,
    urlFingerprint: doc.urlFingerprint,
    redactedUrl: doc.redactedUrl,
    normalizedUrl: doc.redactedUrl,
    domain: doc.domain,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    startedAt: doc.startedAt,
    completedAt: doc.completedAt,
    errorCode: doc.errorCode,
    errorMessage: doc.errorMessage,
    consentToSubmitUrlToThirdParties: doc.consentToSubmitUrlToThirdParties,
  };
}

/**
 * Khoi tao document quet moi trong Cloud Firestore (`scans/{scanId}`) hoac fallback cuc bo.
 */
export async function createScan(
  job: ScanJobEntity,
  initialEvents: ScanJobEvent[] = []
): Promise<void> {
  const scanDoc = toPlainFirestoreObject(buildScanDocumentFromJob(job, initialEvents));
  const db = getAdminFirestore();

  if (db) {
    await db.collection(SCANS_COLLECTION).doc(job.id).set(scanDoc);
    return;
  }

  await enqueueLocalOp(async () => {
    const snap = await readLocalSnapshot();
    snap.scans[job.id] = scanDoc;
    await writeLocalSnapshot(snap);
  });
}

/**
 * Cap nhat trang thai va su kien cua mot phien quet trong Firestore (`scans/{scanId}`).
 */
export async function updateScan(
  scanId: string,
  partial: Partial<ScanJobEntity> & { events?: ScanJobEvent[] }
): Promise<void> {
  const updatedAt = new Date().toISOString();
  const patchPayload = toPlainFirestoreObject({
    ...(partial.status !== undefined ? { status: partial.status } : {}),
    ...(partial.startedAt !== undefined ? { startedAt: partial.startedAt } : {}),
    ...(partial.completedAt !== undefined ? { completedAt: partial.completedAt } : {}),
    ...(partial.errorCode !== undefined ? { errorCode: partial.errorCode } : {}),
    ...(partial.errorMessage !== undefined ? { errorMessage: partial.errorMessage } : {}),
    ...(partial.domain !== undefined ? { domain: partial.domain } : {}),
    ...(partial.redactedUrl !== undefined ? { redactedUrl: partial.redactedUrl } : {}),
    ...(partial.urlFingerprint !== undefined
      ? { urlFingerprint: partial.urlFingerprint }
      : {}),
    ...(partial.consentToSubmitUrlToThirdParties !== undefined
      ? { consentToSubmitUrlToThirdParties: partial.consentToSubmitUrlToThirdParties }
      : {}),
    ...(partial.events !== undefined ? { events: partial.events } : {}),
    updatedAt,
  });

  const db = getAdminFirestore();
  if (db) {
    await db.collection(SCANS_COLLECTION).doc(scanId).set(patchPayload, { merge: true });
    return;
  }

  await enqueueLocalOp(async () => {
    const snap = await readLocalSnapshot();
    const existing = snap.scans[scanId];
    if (!existing) return;
    snap.scans[scanId] = {
      ...existing,
      ...patchPayload,
    };
    await writeLocalSnapshot(snap);
  });
}

/**
 * Luu danh sach ket qua nha cung cap Threat Intelligence vao subcollection `scans/{scanId}/providers`.
 */
export async function saveProviderResults(
  scanId: string,
  results: ProviderResultEntity[]
): Promise<void> {
  const cleanResults = toPlainFirestoreObject(results);
  const db = getAdminFirestore();

  if (db) {
    if (cleanResults.length === 0) return;
    const batch = db.batch();
    const subCol = db
      .collection(SCANS_COLLECTION)
      .doc(scanId)
      .collection(PROVIDERS_SUBCOLLECTION);

    for (const item of cleanResults) {
      const docId = sanitizeDocId(item.providerId || item.id);
      batch.set(subCol.doc(docId), {
        providerId: item.providerId ?? docId,
        provider: item.provider,
        status: item.status,
        detected: item.detected,
        threatTypes: item.threatTypes,
        checkedAt: item.checkedAt,
        errorCode: item.errorCode,
        detailLabel: item.detailLabel ?? '',
        summary: item.summary ?? '',
        id: item.id,
        scanJobId: scanId,
      });
    }
    await batch.commit();
    return;
  }

  await enqueueLocalOp(async () => {
    const snap = await readLocalSnapshot();
    snap.providers[scanId] = cleanResults;
    await writeLocalSnapshot(snap);
  });
}

/**
 * Luu cac bang chung da chuan hoa vao subcollection `scans/{scanId}/evidence`.
 */
export async function saveEvidence(
  scanId: string,
  evidences: EvidenceEntity[]
): Promise<void> {
  const cleanEvidences = toPlainFirestoreObject(evidences);
  const db = getAdminFirestore();

  if (db) {
    if (cleanEvidences.length === 0) return;
    const batch = db.batch();
    const subCol = db
      .collection(SCANS_COLLECTION)
      .doc(scanId)
      .collection(EVIDENCE_SUBCOLLECTION);

    for (const item of cleanEvidences) {
      const docId = sanitizeDocId(item.id || item.fingerprint);
      batch.set(subCol.doc(docId), {
        ...item,
        timestamp: item.collectedAt,
      });
    }
    await batch.commit();
    return;
  }

  await enqueueLocalOp(async () => {
    const snap = await readLocalSnapshot();
    snap.evidence[scanId] = cleanEvidences;
    await writeLocalSnapshot(snap);
  });
}

/**
 * Hoan tat phien quet, dong bo diem rui ro, do tin cay va bao cao hop nhat vao `scans/{scanId}`.
 */
export async function completeScan(bundle: ScanJobBundle): Promise<void> {
  const sanitizedReport = stripUnsafeBlobsFromReport(bundle.report);
  const nowIso = new Date().toISOString();

  const scanDoc: FirestoreScanDocument = toPlainFirestoreObject({
    scanId: bundle.job.id,
    redactedUrl: bundle.job.redactedUrl,
    urlFingerprint: bundle.job.urlFingerprint,
    domain: bundle.job.domain,
    status: bundle.job.status,
    createdAt: bundle.job.createdAt,
    updatedAt: bundle.job.updatedAt || nowIso,
    startedAt: bundle.job.startedAt,
    completedAt: bundle.job.completedAt ?? nowIso,
    riskScore: sanitizedReport?.verdict.riskScore ?? bundle.result?.riskScore ?? null,
    riskLevel: sanitizedReport?.verdict.riskLevel ?? null,
    confidence: sanitizedReport?.verdict.confidence ?? bundle.result?.confidence ?? null,
    coverage: sanitizedReport?.verdict.dataCoverage ?? bundle.result?.coverage ?? null,
    summary: sanitizedReport?.verdict.summary ?? bundle.result?.summary ?? bundle.job.errorMessage ?? null,
    errorCode: bundle.job.errorCode,
    errorMessage: bundle.job.errorMessage,
    consentToSubmitUrlToThirdParties: bundle.job.consentToSubmitUrlToThirdParties,
    events: bundle.events,
    result: bundle.result,
    browserFindings: bundle.browserFindings,
    aiFindings: bundle.aiFindings,
    artifacts: bundle.artifacts,
    report: sanitizedReport,
  });

  const db = getAdminFirestore();
  if (db) {
    await db.collection(SCANS_COLLECTION).doc(bundle.job.id).set(scanDoc, { merge: true });
    await Promise.all([
      saveProviderResults(bundle.job.id, bundle.providerResults),
      saveEvidence(bundle.job.id, bundle.evidences),
    ]);
    return;
  }

  await enqueueLocalOp(async () => {
    const snap = await readLocalSnapshot();
    snap.scans[bundle.job.id] = scanDoc;
    snap.providers[bundle.job.id] = toPlainFirestoreObject(bundle.providerResults);
    snap.evidence[bundle.job.id] = toPlainFirestoreObject(bundle.evidences);
    await writeLocalSnapshot(snap);
  });
}

/**
 * Lay toan bo du lieu ScanJobBundle tu Firestore (`scans/{scanId}` + subcollections `providers`, `evidence`).
 */
export async function getScan(scanId: string): Promise<ScanJobBundle | null> {
  const db = getAdminFirestore();
  if (db) {
    const docRef = db.collection(SCANS_COLLECTION).doc(scanId);
    const [scanSnap, providersSnap, evidenceSnap] = await Promise.all([
      docRef.get(),
      docRef.collection(PROVIDERS_SUBCOLLECTION).get(),
      docRef.collection(EVIDENCE_SUBCOLLECTION).get(),
    ]);

    if (!scanSnap.exists) return null;
    const data = scanSnap.data() as FirestoreScanDocument;

    const providerResults = providersSnap.docs.map(
      (d) => d.data() as ProviderResultEntity
    );
    const evidences = evidenceSnap.docs.map((d) => d.data() as EvidenceEntity);

    return {
      job: docToScanJobEntity(data),
      events: Array.isArray(data.events) ? data.events : [],
      result: data.result ?? null,
      evidences,
      providerResults,
      browserFindings: Array.isArray(data.browserFindings) ? data.browserFindings : [],
      aiFindings: Array.isArray(data.aiFindings) ? data.aiFindings : [],
      artifacts: Array.isArray(data.artifacts) ? data.artifacts : [],
      report: data.report ?? null,
    };
  }

  const snap = await readLocalSnapshot();
  const data = snap.scans[scanId];
  if (!data) return null;

  return {
    job: docToScanJobEntity(data),
    events: Array.isArray(data.events) ? data.events : [],
    result: data.result ?? null,
    evidences: snap.evidence[scanId] ?? [],
    providerResults: snap.providers[scanId] ?? [],
    browserFindings: Array.isArray(data.browserFindings) ? data.browserFindings : [],
    aiFindings: Array.isArray(data.aiFindings) ? data.aiFindings : [],
    artifacts: Array.isArray(data.artifacts) ? data.artifacts : [],
    report: data.report ?? null,
  };
}

export async function getReport(scanId: string): Promise<WebsiteScanReport | null> {
  const bundle = await getScan(scanId);
  return bundle?.report ?? null;
}

export async function saveScanJobBundle(bundle: ScanJobBundle): Promise<void> {
  await completeScan(bundle);
}

export async function getScanJobBundleById(id: string): Promise<ScanJobBundle | null> {
  return getScan(id);
}

/**
 * Tim phien quet gan day cho cung URL (theo redactedUrl hoac urlFingerprint) trong TTL de tranh quet trung lap.
 */
export async function findRecentReusableScanJob(
  redactedUrl: string,
  ttlSeconds = 180
): Promise<ScanJobBundle | null> {
  const cutoffMs = Date.now() - ttlSeconds * 1000;
  const doneStatuses: ScanJobStatus[] = ['COMPLETED', 'PARTIAL'];
  const db = getAdminFirestore();

  if (db) {
    // Su dung single-field query mac dinh tren `createdAt` de khong phu thuoc composite index thu cong
    const snap = await db
      .collection(SCANS_COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(30)
      .get();

    for (const doc of snap.docs) {
      const data = doc.data() as FirestoreScanDocument;
      if (!doneStatuses.includes(data.status)) continue;
      if (data.redactedUrl !== redactedUrl) continue;
      const completedTime = data.completedAt ? new Date(data.completedAt).getTime() : 0;
      if (completedTime >= cutoffMs && data.report) {
        return getScan(data.scanId);
      }
    }
    return null;
  }

  const localSnap = await readLocalSnapshot();
  const candidates = Object.values(localSnap.scans).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const matched = candidates.find((item) => {
    if (!doneStatuses.includes(item.status)) return false;
    if (item.redactedUrl !== redactedUrl) return false;
    const completedTime = item.completedAt ? new Date(item.completedAt).getTime() : 0;
    return completedTime >= cutoffMs && Boolean(item.report);
  });

  return matched ? getScan(matched.scanId) : null;
}

export async function listRecentScansFromRepository(
  limit = 20
): Promise<WebsiteScanReport[]> {
  const db = getAdminFirestore();
  if (db) {
    const snap = await db
      .collection(SCANS_COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(Math.max(1, Math.min(limit, 100)))
      .get();

    return snap.docs
      .map((doc) => (doc.data() as FirestoreScanDocument).report)
      .filter((rep): rep is WebsiteScanReport => Boolean(rep));
  }

  const localSnap = await readLocalSnapshot();
  return Object.values(localSnap.scans)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => item.report)
    .filter((rep): rep is WebsiteScanReport => Boolean(rep))
    .slice(0, limit);
}

export function getProviderConfigurations(): ProviderConfigurationEntity[] {
  const hasSafeBrowsing = Boolean(process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim());
  const hasPhishTank = Boolean(process.env.PHISHTANK_APP_KEY?.trim());
  const hasUrlhaus = Boolean(process.env.URLHAUS_AUTH_KEY?.trim());
  const hasVt = Boolean(process.env.VIRUSTOTAL_API_KEY?.trim());
  const hasWebRisk = Boolean(process.env.GOOGLE_WEBRISK_API_KEY?.trim());
  const hasUrlscanKey = Boolean(process.env.URLSCAN_API_KEY?.trim());

  const configs: ProviderConfigurationEntity[] = [
    {
      providerId: 'openphish',
      providerName: 'OpenPhish Community Feed',
      endpoint: 'https://openphish.com/feed.txt',
      enabled: true,
      configured: true,
      licenseStatus: 'non_commercial_restricted',
      allowedUsage:
        'Community Feed miễn phí cho dự án cộng đồng / phi thương mại; cần xem xét gói thương mại nếu vận hành thương mại.',
      rateLimitConfig: { requestsPerMinute: 4, timeoutMs: 6000, cacheTtlSeconds: 900 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'google-safe-browsing',
      providerName: 'Google Safe Browsing (v4)',
      endpoint: 'https://safebrowsing.googleapis.com/v4/threatMatches:find',
      enabled: hasSafeBrowsing,
      configured: hasSafeBrowsing,
      licenseStatus: 'free_key_required',
      allowedUsage:
        'Sử dụng GOOGLE_SAFE_BROWSING_API_KEY (miễn phí trong hạn mức Lookup API v4 cho phi thương mại).',
      rateLimitConfig: { requestsPerMinute: 60, timeoutMs: 5000, cacheTtlSeconds: 300 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'phishtank',
      providerName: 'PhishTank (Verified Feed & Keyless Fallback)',
      endpoint: 'http://data.phishtank.com/data/online-valid.json.gz',
      enabled: true,
      configured: true,
      licenseStatus: hasPhishTank ? 'free_key_required' : 'open_public',
      allowedUsage: hasPhishTank
        ? 'Hoạt động với PHISHTANK_APP_KEY và Verified Public Feed.'
        : 'Hoạt động ở chế độ Verified Online Public Feed + Keyless CheckURL API hạn mức thấp.',
      rateLimitConfig: { requestsPerMinute: 30, timeoutMs: 5500, cacheTtlSeconds: 900 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'urlhaus',
      providerName: 'URLhaus (abuse.ch)',
      endpoint: 'https://urlhaus-api.abuse.ch/v1/host/',
      enabled: hasUrlhaus,
      configured: hasUrlhaus,
      licenseStatus: 'free_key_required',
      allowedUsage: 'Yêu cầu URLHAUS_AUTH_KEY miễn phí từ abuse.ch.',
      rateLimitConfig: { requestsPerMinute: 60, timeoutMs: 5000, cacheTtlSeconds: 600 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'cloudflare-security-dns',
      providerName: 'Cloudflare Security DNS (1.1.1.2)',
      endpoint: 'https://security.cloudflare-dns.com/dns-query',
      enabled: true,
      configured: true,
      licenseStatus: 'open_public',
      allowedUsage: 'Kiểm tra tên miền qua bộ lọc DoH công khai không yêu cầu khóa.',
      rateLimitConfig: { requestsPerMinute: 60, timeoutMs: 4500, cacheTtlSeconds: 300 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'quad9-dns',
      providerName: 'Quad9 Threat-Blocking DNS',
      endpoint: 'https://dns.quad9.net:5053/dns-query',
      enabled: true,
      configured: true,
      licenseStatus: 'open_public',
      allowedUsage: 'Đối chiếu phân giải DNS chặn đe dọa công khai.',
      rateLimitConfig: { requestsPerMinute: 60, timeoutMs: 4500, cacheTtlSeconds: 300 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'urlscan',
      providerName: 'urlscan.io (Anonymous Search)',
      endpoint: 'https://urlscan.io/api/v1/search/',
      enabled: true,
      configured: true,
      licenseStatus: hasUrlscanKey ? 'free_key_required' : 'open_public',
      allowedUsage:
        'Sử dụng Anonymous Search API tìm kiếm báo cáo công khai đã có (trả NO_DATA nếu chưa có dữ liệu); không gửi URL chứa token.',
      rateLimitConfig: { requestsPerMinute: 20, timeoutMs: 5500, cacheTtlSeconds: 600 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'crtsh',
      providerName: 'crt.sh Certificate Transparency',
      endpoint: 'https://crt.sh/',
      enabled: true,
      configured: true,
      licenseStatus: 'open_public',
      allowedUsage: 'Đọc nhật ký chứng chỉ TLS công khai.',
      rateLimitConfig: { requestsPerMinute: 20, timeoutMs: 5500, cacheTtlSeconds: 900 },
      lastSuccessfulCheck: null,
    },
    {
      providerId: 'virustotal',
      providerName: 'VirusTotal',
      endpoint: 'https://www.virustotal.com/api/v3/urls',
      enabled: hasVt,
      configured: hasVt,
      licenseStatus: 'non_commercial_restricted',
      allowedUsage:
        'Yêu cầu VIRUSTOTAL_API_KEY; Public API chỉ dùng cho mục đích phi thương mại theo điều khoản dịch vụ.',
      rateLimitConfig: { requestsPerMinute: 4, timeoutMs: 5500, cacheTtlSeconds: 900 },
      lastSuccessfulCheck: null,
    },
  ];

  if (hasWebRisk) {
    configs.push({
      providerId: 'google-webrisk',
      providerName: 'Google Web Risk',
      endpoint: 'https://webrisk.googleapis.com/v1/uris:search',
      enabled: true,
      configured: true,
      licenseStatus: 'commercial_license_required',
      allowedUsage: 'Cấu hình tùy chọn qua GOOGLE_WEBRISK_API_KEY.',
      rateLimitConfig: { requestsPerMinute: 60, timeoutMs: 5000, cacheTtlSeconds: 300 },
      lastSuccessfulCheck: null,
    });
  }

  return configs;
}
