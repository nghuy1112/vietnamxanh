import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { detectSharedHostingPaas } from './deep-phishing-analyzer';
import { IntelProviderResult } from '@/types/provider';

export function isSharedHostingDomain(domainOrHost: string): boolean {
  return detectSharedHostingPaas(domainOrHost).isSharedHostingPaas;
}

interface PhishTankEntryCompact {
  phishId: string;
  url: string;
  urlFingerprint: string;
  detailPage: string;
  target: string;
  verifiedAt: string;
}

interface PhishTankFeedDiskCache {
  updatedAt: string;
  sourceUrl: string;
  totalOnlineValid: number;
  entries: PhishTankEntryCompact[];
}

interface PhishTankMemoryIndex {
  updatedAt: string;
  fetchedAtMs: number;
  sourceUrl: string;
  totalOnlineValid: number;
  byFingerprint: Map<string, PhishTankEntryCompact>;
  byExactUrl: Map<string, PhishTankEntryCompact>;
  byDomain: Map<string, PhishTankEntryCompact[]>;
}

const FEED_URL = 'http://data.phishtank.com/data/online-valid.json.gz';
const CHECKURL_ENDPOINT = 'https://checkurl.phishtank.com/checkurl/';
const FEED_TTL_MS = 4 * 60 * 60 * 1000; // 4 gio
const CHECKURL_CACHE_TTL_MS = 15 * 60 * 1000; // 15 phut
const DATA_DIR = path.join(process.cwd(), '.data');
const FEED_CACHE_FILE = path.join(DATA_DIR, 'phishtank-feed-index.json');

let memoryFeedIndex: PhishTankMemoryIndex | null = null;
let inFlightFeedLoad: Promise<PhishTankMemoryIndex | null> | null = null;
let keylessCooldownUntilMs = 0;

const checkUrlMemoryCache = new Map<
  string,
  { expiresAt: number; result: IntelProviderResult }
>();

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function normalizeUrlForLookup(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    return u.toString();
  } catch {
    return raw.trim();
  }
}

function buildMemoryIndex(cache: PhishTankFeedDiskCache): PhishTankMemoryIndex {
  const byFingerprint = new Map<string, PhishTankEntryCompact>();
  const byExactUrl = new Map<string, PhishTankEntryCompact>();
  const byDomain = new Map<string, PhishTankEntryCompact[]>();

  for (const item of cache.entries) {
    byFingerprint.set(item.urlFingerprint, item);
    byExactUrl.set(item.url.toLowerCase(), item);
    try {
      const host = new URL(item.url).hostname.replace(/^www\./, '').toLowerCase();
      if (host) {
        const list = byDomain.get(host) ?? [];
        if (list.length < 3) {
          list.push(item);
          byDomain.set(host, list);
        }
      }
    } catch {
      // Bo qua URL khong hop le trong feed
    }
  }

  return {
    updatedAt: cache.updatedAt,
    fetchedAtMs: new Date(cache.updatedAt).getTime() || Date.now(),
    sourceUrl: cache.sourceUrl,
    totalOnlineValid: cache.totalOnlineValid,
    byFingerprint,
    byExactUrl,
    byDomain,
  };
}

async function readFeedFromDisk(): Promise<PhishTankMemoryIndex | null> {
  try {
    const raw = await readFile(FEED_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PhishTankFeedDiskCache;
    if (!parsed || !Array.isArray(parsed.entries) || !parsed.updatedAt) return null;
    const ageMs = Date.now() - new Date(parsed.updatedAt).getTime();
    if (Number.isNaN(ageMs) || ageMs > FEED_TTL_MS) return null;
    return buildMemoryIndex(parsed);
  } catch {
    return null;
  }
}

async function writeFeedToDisk(cache: PhishTankFeedDiskCache): Promise<void> {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${FEED_CACHE_FILE}.${process.pid}.tmp`;
    await writeFile(tmpFile, JSON.stringify(cache), 'utf8');
    await rename(tmpFile, FEED_CACHE_FILE);
  } catch {
    // Khong lam ngung quy trinh neu filesystem la read-only (serverless)
  }
}

async function refreshPublicFeedIndex(): Promise<PhishTankMemoryIndex | null> {
  const disk = await readFeedFromDisk();
  if (disk) {
    memoryFeedIndex = disk;
    return disk;
  }

  try {
    const res = await fetch(FEED_URL, {
      signal: AbortSignal.timeout(10000),
      headers: {
        'User-Agent': 'phishtank/vietnamxanh-scanner',
        Accept: 'application/gzip, application/json',
      },
    });
    if (!res.ok) return null;

    const compressed = Buffer.from(await res.arrayBuffer());
    const decompressedText = gunzipSync(compressed).toString('utf8');
    const parsed = JSON.parse(decompressedText) as Array<{
      phish_id?: string | number;
      url?: string;
      phish_detail_url?: string;
      verification_time?: string;
      verified?: string;
      online?: string;
      target?: string;
    }>;

    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const compactEntries: PhishTankEntryCompact[] = [];
    for (const row of parsed) {
      if (typeof row.url !== 'string' || !row.url.startsWith('http')) continue;
      if (row.verified !== 'yes' || row.online !== 'yes') continue;
      const cleanUrl = normalizeUrlForLookup(row.url);
      compactEntries.push({
        phishId: String(row.phish_id ?? ''),
        url: cleanUrl,
        urlFingerprint: sha256Hex(cleanUrl),
        detailPage:
          typeof row.phish_detail_url === 'string'
            ? row.phish_detail_url
            : 'https://phishtank.org/',
        target: typeof row.target === 'string' ? row.target : 'Other',
        verifiedAt: typeof row.verification_time === 'string' ? row.verification_time : '',
      });
    }

    const diskPayload: PhishTankFeedDiskCache = {
      updatedAt: new Date().toISOString(),
      sourceUrl: FEED_URL,
      totalOnlineValid: compactEntries.length,
      entries: compactEntries,
    };

    const idx = buildMemoryIndex(diskPayload);
    memoryFeedIndex = idx;
    await writeFeedToDisk(diskPayload);
    return idx;
  } catch {
    return null;
  }
}

export async function getPhishTankPublicFeed(): Promise<PhishTankMemoryIndex | null> {
  const now = Date.now();
  if (memoryFeedIndex && now - memoryFeedIndex.fetchedAtMs < FEED_TTL_MS) {
    return memoryFeedIndex;
  }
  if (!inFlightFeedLoad) {
    inFlightFeedLoad = refreshPublicFeedIndex().finally(() => {
      inFlightFeedLoad = null;
    });
  }
  return inFlightFeedLoad;
}

async function queryPhishTankCheckUrlApi(
  url: string,
  domain: string,
  appKey?: string
): Promise<IntelProviderResult> {
  const cacheKey = `${appKey ? 'keyed' : 'keyless'}:${url.toLowerCase()}`;
  const cached = checkUrlMemoryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  if (!appKey && Date.now() < keylessCooldownUntilMs) {
    return {
      id: 'phishtank',
      name: 'PhishTank',
      category: 'threat_intel',
      status: 'unavailable',
      providerStatusCode: 'RATE_LIMITED',
      providerMode: 'keyless_api',
      detailLabel: 'Giới hạn tần suất tạm thời (Keyless API cooldown)',
      summary:
        'PhishTank Keyless API đang trong thời gian chờ để tuân thủ giới hạn tần suất.',
      checkedAt: null,
      externalUrl: `https://phishtank.org/checkurl/?url=${encodeURIComponent(domain)}`,
      error: 'RATE_LIMITED',
    };
  }

  const started = Date.now();
  const checkedAt = new Date().toISOString();
  const mode = appKey ? 'keyed_api' : 'keyless_api';

  try {
    const form = new URLSearchParams({
      url,
      format: 'json',
      ...(appKey ? { app_key: appKey } : {}),
    });

    const res = await fetch(CHECKURL_ENDPOINT, {
      method: 'POST',
      signal: AbortSignal.timeout(5500),
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'phishtank/vietnamxanh-scanner',
      },
      body: form.toString(),
    });

    if (res.status === 429 || res.status === 509) {
      const retryAfterSec = Number(res.headers.get('retry-after') ?? 120);
      if (!appKey) {
        keylessCooldownUntilMs =
          Date.now() + Math.max(30, Number.isFinite(retryAfterSec) ? retryAfterSec : 120) * 1000;
      }
      return {
        id: 'phishtank',
        name: 'PhishTank',
        category: 'threat_intel',
        status: 'unavailable',
        providerStatusCode: 'RATE_LIMITED',
        providerMode: mode,
        detailLabel: `Giới hạn truy vấn (HTTP ${res.status})`,
        summary: 'PhishTank API tạm thời đạt giới hạn yêu cầu cho phép.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: 'https://phishtank.org/',
        error: `HTTP_${res.status}`,
      };
    }

    if (res.status === 401 || res.status === 403) {
      return {
        id: 'phishtank',
        name: 'PhishTank',
        category: 'threat_intel',
        status: 'unauthorized',
        providerStatusCode: 'NOT_CONFIGURED',
        providerMode: mode,
        detailLabel: `Từ chối quyền truy cập (HTTP ${res.status})`,
        summary: 'PhishTank API từ chối yêu cầu với cấu hình hiện tại.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: 'https://phishtank.org/',
        error: `HTTP_${res.status}`,
      };
    }

    if (!res.ok) {
      return {
        id: 'phishtank',
        name: 'PhishTank',
        category: 'threat_intel',
        status: 'unavailable',
        providerStatusCode: 'ERROR',
        providerMode: mode,
        detailLabel: `HTTP ${res.status}`,
        summary: 'PhishTank API không phản hồi thành công.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: 'https://phishtank.org/',
        error: `HTTP_${res.status}`,
      };
    }

    const payload = (await res.json()) as {
      meta?: { status?: string; timestamp?: string };
      results?: {
        in_database?: boolean;
        verified?: boolean;
        valid?: boolean;
        phish_detail_page?: string;
      };
    };

    const inDb = Boolean(payload.results?.in_database);
    const verified = Boolean(payload.results?.verified);
    const valid = Boolean(payload.results?.valid);
    const detected = inDb && valid;

    const result: IntelProviderResult = {
      id: 'phishtank',
      name: 'PhishTank',
      category: 'threat_intel',
      status: detected ? 'detected' : 'clean',
      providerStatusCode: detected ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: mode,
      detailLabel: detected
        ? verified
          ? 'Phishing đã xác minh trong PhishTank'
          : 'URL có trong hồ sơ PhishTank (còn hiệu lực)'
        : `Không nằm trong danh sách phishing hiệu lực (${mode})`,
      summary: detected
        ? 'PhishTank CheckURL API ghi nhận URL này đang hoạt động với trạng thái lừa đảo/phishing.'
        : 'Truy vấn PhishTank CheckURL API không ghi nhận URL này là phishing đang hiệu lực.',
      threatTypes: detected ? ['PHISHING'] : [],
      checkedAt,
      dataFreshness: payload.meta?.timestamp ?? checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: payload.results?.phish_detail_page || 'https://phishtank.org/',
      error: null,
    };

    checkUrlMemoryCache.set(cacheKey, {
      expiresAt: Date.now() + CHECKURL_CACHE_TTL_MS,
      result,
    });
    return result;
  } catch (err) {
    return {
      id: 'phishtank',
      name: 'PhishTank',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: mode,
      detailLabel: 'Lỗi kết nối API',
      summary: 'Không thể kết nối tới PhishTank API.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      externalUrl: 'https://phishtank.org/',
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

/**
 * Kiểm tra PhishTank theo thứ tự ưu tiên:
 * 1. API có khóa (nếu có PHISHTANK_APP_KEY).
 * 2. Cơ sở dữ liệu public feed verified/online đã nén (.json.gz) giải nén & lập chỉ mục cục bộ.
 * 3. API CheckURL không cần khóa ở hạn mức thấp + cache.
 * 4. NOT_AVAILABLE nếu tất cả đều không khả dụng.
 */
export async function checkPhishTankResilient(
  url: string,
  domain: string,
  hostname?: string
): Promise<IntelProviderResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  const appKey = process.env.PHISHTANK_APP_KEY?.trim();
  let exactHostname = (hostname || domain).replace(/^www\./, '').toLowerCase();
  if (!hostname) {
    try {
      exactHostname = new URL(url).hostname.replace(/^www\./, '').toLowerCase() || exactHostname;
    } catch {
      // keep fallback
    }
  }
  const cleanDomain = domain.replace(/^www\./, '').toLowerCase();

  // 1. Keyed API neu sau nay duoc cau hinh
  if (appKey) {
    const keyed = await queryPhishTankCheckUrlApi(url, domain, appKey);
    if (keyed.status === 'detected' || keyed.status === 'clean') {
      return keyed;
    }
  }

  // 2. Public Feed offline/cached (online-valid.json.gz)
  const feed = await getPhishTankPublicFeed();
  if (feed) {
    const normalized = normalizeUrlForLookup(url);
    const fp = sha256Hex(normalized);
    const exactMatch =
      feed.byFingerprint.get(fp) ?? feed.byExactUrl.get(normalized.toLowerCase());
    const hostMatches = feed.byDomain.get(exactHostname) ?? [];
    const allowDomainFallback =
      !isSharedHostingDomain(exactHostname) &&
      !isSharedHostingDomain(cleanDomain) &&
      exactHostname !== cleanDomain;
    const domainMatches =
      hostMatches.length > 0
        ? hostMatches
        : allowDomainFallback
          ? (feed.byDomain.get(cleanDomain) ?? [])
          : [];

    if (exactMatch) {
      return {
        id: 'phishtank',
        name: 'PhishTank',
        category: 'threat_intel',
        status: 'detected',
        providerStatusCode: 'DETECTED',
        providerMode: 'public_feed_verified',
        detailLabel: `Khớp Exact URL trong PhishTank Verified Feed (ID #${exactMatch.phishId})`,
        summary: `PhishTank Verified Online Feed xác nhận URL này đang hoạt động với mục tiêu giả mạo: ${exactMatch.target}.`,
        threatTypes: ['PHISHING'],
        checkedAt,
        dataFreshness: feed.updatedAt,
        latencyMs: Date.now() - started,
        externalUrl: exactMatch.detailPage,
        error: null,
      };
    }

    if (domainMatches.length > 0) {
      const sample = domainMatches[0];
      return {
        id: 'phishtank',
        name: 'PhishTank',
        category: 'threat_intel',
        status: 'detected',
        providerStatusCode: 'DETECTED',
        providerMode: 'public_feed_verified',
        detailLabel: `Host ${exactHostname} xuất hiện ${domainMatches.length} lần trong PhishTank Feed`,
        summary: `PhishTank Verified Feed ghi nhận URL phishing trên máy chủ ${exactHostname} (cập nhật lúc ${feed.updatedAt.slice(0, 16)}).`,
        threatTypes: ['PHISHING'],
        checkedAt,
        dataFreshness: feed.updatedAt,
        latencyMs: Date.now() - started,
        externalUrl: sample.detailPage,
        error: null,
      };
    }

    return {
      id: 'phishtank',
      name: 'PhishTank',
      category: 'threat_intel',
      status: 'clean',
      providerStatusCode: 'NOT_DETECTED',
      providerMode: 'public_feed_verified',
      detailLabel: `Không khớp ${feed.totalOnlineValid.toLocaleString('vi-VN')} URL phishing trong Feed`,
      summary: `Đã đối chiếu trực tiếp với cơ sở dữ liệu PhishTank Verified Online Feed (cập nhật ${feed.updatedAt.slice(0, 16)}). Không có khớp tức thì (vẫn cần kiểm tra trang mới phát sinh).`,
      threatTypes: [],
      checkedAt,
      dataFreshness: feed.updatedAt,
      latencyMs: Date.now() - started,
      externalUrl: 'https://phishtank.org/',
      error: null,
    };
  }

  // 3. Fallback Keyless CheckURL API neu feed cong khai tam thoi khong tai duoc
  const keyless = await queryPhishTankCheckUrlApi(url, domain);
  if (keyless.status === 'detected' || keyless.status === 'clean') {
    return keyless;
  }

  // 4. NOT_AVAILABLE khi ca 2 phuong an khong kha dung
  return {
    id: 'phishtank',
    name: 'PhishTank',
    category: 'threat_intel',
    status: 'unavailable',
    providerStatusCode: keyless.providerStatusCode ?? 'ERROR',
    providerMode: 'not_available',
    detailLabel: 'NOT_AVAILABLE (Feed và API không phản hồi)',
    summary:
      'Không tải được PhishTank Verified Feed và Keyless CheckURL API tạm thời không khả dụng; hệ thống bỏ qua nguồn này mà không chặn các bước khác.',
    checkedAt: null,
    latencyMs: Date.now() - started,
    externalUrl: 'https://phishtank.org/',
    error: keyless.error ?? 'PHISHTANK_UNAVAILABLE',
  };
}
