import { IntelProviderResult } from '@/types/provider';
import { checkPhishTankResilient, isSharedHostingDomain } from './phishtank-service';

interface OpenPhishCache {
  urls: Set<string>;
  domains: Set<string>;
  totalCount: number;
  fetchedAt: number;
}

export interface RealThreatIntelBundle {
  providerResults: IntelProviderResult[];
  latestScreenshotUrl: string | null;
  urlscanMaliciousCount: number;
}

let openPhishCache: OpenPhishCache | null = null;
const OPENPHISH_TTL_MS = 15 * 60 * 1000;

let urlscanRateLimitUntilMs = 0;
const urlscanSearchCache = new Map<
  string,
  { expiresAt: number; outcome: UrlscanSearchOutcome }
>();
const intelBundleCache = new Map<
  string,
  { expiresAt: number; bundle: RealThreatIntelBundle }
>();

const PROVIDER_RESULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 phut cache tiet kiem quota API

export async function getOpenPhishFeed(): Promise<OpenPhishCache | null> {
  const now = Date.now();
  if (openPhishCache && now - openPhishCache.fetchedAt < OPENPHISH_TTL_MS) {
    return openPhishCache;
  }

  try {
    const res = await fetch('https://openphish.com/feed.txt', {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'VietNamXanh-SecurityScanner/1.0' },
    });
    if (!res.ok) return openPhishCache;
    const text = await res.text();
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('http'));

    const urls = new Set<string>();
    const domains = new Set<string>();
    for (const line of lines) {
      urls.add(line.toLowerCase());
      try {
        const host = new URL(line).hostname.replace(/^www\./, '').toLowerCase();
        if (host) domains.add(host);
      } catch {
        // Bo qua URL loi trong feed
      }
    }

    openPhishCache = {
      urls,
      domains,
      totalCount: lines.length,
      fetchedAt: now,
    };
    return openPhishCache;
  } catch {
    return openPhishCache;
  }
}

async function checkGoogleSafeBrowsingIfConfigured(
  url: string
): Promise<IntelProviderResult> {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
  if (!apiKey) {
    return {
      id: 'google-safe-browsing',
      name: 'Google Safe Browsing (v4)',
      category: 'threat_intel',
      status: 'unauthorized',
      providerStatusCode: 'NOT_CONFIGURED',
      providerMode: 'keyed_api',
      detailLabel: 'NOT_CONFIGURED (Thiếu GOOGLE_SAFE_BROWSING_API_KEY)',
      summary:
        'Chưa cấu hình GOOGLE_SAFE_BROWSING_API_KEY trong .env.local. Hệ thống hiển thị trạng thái chưa cấu hình thay vì tự nhận xét an toàn.',
      checkedAt: null,
      externalUrl: 'https://developers.google.com/safe-browsing/v4',
      error: 'NOT_CONFIGURED',
    };
  }

  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const endpoint = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client: {
          clientId: 'vietnamxanh-scamguard',
          clientVersion: '1.0.0',
        },
        threatInfo: {
          threatTypes: [
            'MALWARE',
            'SOCIAL_ENGINEERING',
            'UNWANTED_SOFTWARE',
            'POTENTIALLY_HARMFUL_APPLICATION',
          ],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url }],
        },
      }),
    });

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return {
        id: 'google-safe-browsing',
        name: 'Google Safe Browsing (v4)',
        category: 'threat_intel',
        status: 'unauthorized',
        providerStatusCode: 'NOT_CONFIGURED',
        providerMode: 'keyed_api',
        detailLabel: `Khóa API không hợp lệ hoặc thiếu quyền (HTTP ${res.status})`,
        summary: 'Google Safe Browsing API v4 từ chối truy vấn do cấu hình khóa API.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: 'https://developers.google.com/safe-browsing/v4',
        error: `HTTP_${res.status}`,
      };
    }

    if (res.status === 429) {
      return {
        id: 'google-safe-browsing',
        name: 'Google Safe Browsing (v4)',
        category: 'threat_intel',
        status: 'unavailable',
        providerStatusCode: 'RATE_LIMITED',
        providerMode: 'keyed_api',
        detailLabel: 'Giới hạn truy vấn (HTTP 429)',
        summary: 'Google Safe Browsing API đạt giới hạn tần suất tạm thời.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: 'https://developers.google.com/safe-browsing/v4',
        error: 'RATE_LIMITED',
      };
    }

    if (!res.ok) {
      return {
        id: 'google-safe-browsing',
        name: 'Google Safe Browsing (v4)',
        category: 'threat_intel',
        status: 'unavailable',
        providerStatusCode: 'ERROR',
        providerMode: 'keyed_api',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Google Safe Browsing API tạm thời không phản hồi hợp lệ.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: 'https://developers.google.com/safe-browsing/v4',
        error: `HTTP_${res.status}`,
      };
    }

    const data = (await res.json()) as {
      matches?: Array<{ threatType?: string; platformType?: string }>;
    };
    const matches = Array.isArray(data.matches) ? data.matches : [];
    const threatTypes = Array.from(
      new Set(matches.map((m) => m.threatType).filter((t): t is string => Boolean(t)))
    );
    const detected = matches.length > 0;

    return {
      id: 'google-safe-browsing',
      name: 'Google Safe Browsing (v4)',
      category: 'threat_intel',
      status: detected ? 'detected' : 'clean',
      providerStatusCode: detected ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: 'keyed_api',
      detailLabel: detected
        ? `Cảnh báo: ${threatTypes.join(', ') || 'THREAT_MATCH'}`
        : 'Không khớp danh sách đe dọa Safe Browsing',
      summary: detected
        ? 'Google Safe Browsing API v4 phát hiện URL nằm trong danh sách lừa đảo hoặc mã độc.'
        : 'Truy vấn trực tiếp Google Safe Browsing Lookup API v4 không ghi nhận cảnh báo tại thời điểm quét.',
      threatTypes,
      checkedAt,
      dataFreshness: checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: 'https://developers.google.com/safe-browsing/v4',
      error: null,
    };
  } catch (err) {
    return {
      id: 'google-safe-browsing',
      name: 'Google Safe Browsing (v4)',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'keyed_api',
      detailLabel: 'Lỗi kết nối API',
      summary: 'Không thể kết nối tới Google Safe Browsing API v4 trong thời gian cho phép.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      externalUrl: 'https://developers.google.com/safe-browsing/v4',
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

async function checkCloudflareSecurityDns(domain: string): Promise<IntelProviderResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const res = await fetch(
      `https://security.cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=A`,
      {
        signal: AbortSignal.timeout(4500),
        headers: { Accept: 'application/dns-json' },
      }
    );
    if (!res.ok) {
      return {
        id: 'cloudflare-security-dns',
        name: 'Cloudflare Security DNS (1.1.1.2)',
        category: 'threat_intel',
        status: 'connection_error',
        providerStatusCode: 'ERROR',
        providerMode: 'live_doh',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Không thể nhận phản hồi từ Cloudflare DoH.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        error: `HTTP_${res.status}`,
      };
    }
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ data?: string }>;
    };
    const answers = data.Answer?.map((a) => a.data ?? '') ?? [];
    const isBlocked = answers.includes('0.0.0.0') || answers.includes('::');
    return {
      id: 'cloudflare-security-dns',
      name: 'Cloudflare Security DNS (1.1.1.2)',
      category: 'threat_intel',
      status: isBlocked ? 'detected' : 'clean',
      providerStatusCode: isBlocked ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: 'live_doh',
      detailLabel: isBlocked
        ? 'Bị chặn bởi bộ lọc Malware/Phishing'
        : 'Không bị chặn ở tầng DNS bảo mật',
      summary: isBlocked
        ? 'Cloudflare Security DNS trả về 0.0.0.0 (đã đưa vào danh sách chặn).'
        : 'Truy vấn thời gian thực không ghi nhận chặn từ bộ lọc Cloudflare Malware/Phishing.',
      threatTypes: isBlocked ? ['MALWARE_OR_PHISHING_DNS_BLOCK'] : [],
      checkedAt,
      dataFreshness: checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: 'https://radar.cloudflare.com/',
      error: null,
    };
  } catch (err) {
    return {
      id: 'cloudflare-security-dns',
      name: 'Cloudflare Security DNS (1.1.1.2)',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'live_doh',
      detailLabel: 'Hết thời gian kết nối',
      summary: 'Không thể kết nối tới resolver Cloudflare Security.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

async function checkQuad9SecurityDns(
  domain: string,
  hasStandardResolution: boolean
): Promise<IntelProviderResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const res = await fetch(
      `https://dns.quad9.net:5053/dns-query?name=${encodeURIComponent(domain)}&type=A`,
      {
        signal: AbortSignal.timeout(4500),
        headers: { Accept: 'application/dns-json' },
      }
    );
    if (!res.ok) {
      return {
        id: 'quad9-dns',
        name: 'Quad9 Threat-Blocking DNS',
        category: 'threat_intel',
        status: 'connection_error',
        providerStatusCode: 'ERROR',
        providerMode: 'live_doh',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Không thể nhận phản hồi từ Quad9 DoH.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        error: `HTTP_${res.status}`,
      };
    }
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ data?: string }>;
    };
    const blockedByQuad9 =
      hasStandardResolution && data.Status === 3 && (!data.Answer || data.Answer.length === 0);

    return {
      id: 'quad9-dns',
      name: 'Quad9 Threat-Blocking DNS',
      category: 'threat_intel',
      status: blockedByQuad9 ? 'detected' : 'clean',
      providerStatusCode: blockedByQuad9 ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: 'live_doh',
      detailLabel: blockedByQuad9
        ? 'Bị Quad9 Threat Intel chặn (NXDOMAIN)'
        : 'Không bị chặn bởi Quad9',
      summary: blockedByQuad9
        ? 'Quad9 chặn phân giải tên miền này do trùng khớp nguồn dữ liệu đe dọa.'
        : 'Không ghi nhận chặn từ mạng Threat Intelligence của Quad9.',
      threatTypes: blockedByQuad9 ? ['THREAT_DNS_BLOCK'] : [],
      checkedAt,
      dataFreshness: checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: 'https://www.quad9.net/',
      error: null,
    };
  } catch (err) {
    return {
      id: 'quad9-dns',
      name: 'Quad9 Threat-Blocking DNS',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'live_doh',
      detailLabel: 'Lỗi kết nối',
      summary: 'Không thể kết nối tới Quad9 DoH.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

async function checkOpenPhish(url: string, domain: string): Promise<IntelProviderResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  const feed = await getOpenPhishFeed();
  if (!feed) {
    return {
      id: 'openphish',
      name: 'OpenPhish Community Feed',
      category: 'threat_intel',
      status: 'unavailable',
      providerStatusCode: 'ERROR',
      providerMode: 'public_feed',
      detailLabel: 'Không tải được dữ liệu feed',
      summary: 'Nguồn OpenPhish công khai tạm thời không phản hồi.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      externalUrl: 'https://openphish.com/',
      error: 'FEED_UNAVAILABLE',
    };
  }

  const normalizedUrl = url.toLowerCase();
  const exactMatch = feed.urls.has(normalizedUrl);
  const domainMatch = feed.domains.has(domain.toLowerCase());
  const detected = exactMatch || domainMatch;

  return {
    id: 'openphish',
    name: 'OpenPhish Community Feed',
    category: 'threat_intel',
    status: detected ? 'detected' : 'clean',
    providerStatusCode: detected ? 'DETECTED' : 'NOT_DETECTED',
    providerMode: 'public_feed',
    detailLabel: detected
      ? exactMatch
        ? 'URL có trong danh sách Phishing đang hoạt động'
        : 'Tên miền xuất hiện trong feed Phishing'
      : `Không khớp (${feed.totalCount.toLocaleString('vi-VN')} mẫu đang theo dõi)`,
    summary: detected
      ? 'Trùng khớp trực tiếp với dữ liệu giả mạo đang hoạt động từ OpenPhish.'
      : 'Không tìm thấy trong danh sách URL giả mạo công khai mới nhất của OpenPhish.',
    threatTypes: detected ? ['PHISHING'] : [],
    checkedAt,
    dataFreshness: new Date(feed.fetchedAt).toISOString(),
    latencyMs: Date.now() - started,
    externalUrl: 'https://openphish.com/',
    error: null,
  };
}

interface UrlscanSearchOutcome {
  provider: IntelProviderResult;
  latestScreenshotUrl: string | null;
  totalHistoricalScans: number;
  maliciousScans: number;
}

/**
 * Tra cuu urlscan.io Search API khong can API key (Anonymous Search API).
 * Khong bao gio tu dong submit URL scan cong khai khi khong co API key/dong y,
 * va khong gui URL chua token/du lieu rieng tu.
 */
async function checkUrlscanAnonymousSearch(
  domain: string,
  hostname?: string
): Promise<UrlscanSearchOutcome> {
  const cleanHost = (hostname || domain).toLowerCase();
  const cacheKey = `${domain}:${cleanHost}`;
  const cached = urlscanSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.outcome;
  }

  const apiKey = process.env.URLSCAN_API_KEY?.trim();
  const mode = apiKey ? 'keyed_search' : 'anonymous_search';
  const searchQuery =
    cleanHost !== domain
      ? `page.domain:"${cleanHost}" OR domain:"${domain}"`
      : `domain:"${domain}"`;
  const searchLink = `https://urlscan.io/search/#domain%3A${encodeURIComponent(domain)}`;

  if (Date.now() < urlscanRateLimitUntilMs) {
    return {
      provider: {
        id: 'urlscan',
        name: 'urlscan.io (Archive Search)',
        category: 'infrastructure',
        status: 'unavailable',
        providerStatusCode: 'RATE_LIMITED',
        providerMode: mode,
        detailLabel: 'RATE_LIMITED (Đang chờ Retry-After)',
        summary:
          'urlscan.io đang trong thời gian chờ quota; hệ thống sử dụng Browser Sandbox nội bộ để tự quan sát trang.',
        checkedAt: null,
        externalUrl: searchLink,
        error: 'RATE_LIMITED',
      },
      latestScreenshotUrl: null,
      totalHistoricalScans: 0,
      maliciousScans: 0,
    };
  }

  const started = Date.now();
  const checkedAt = new Date().toISOString();

  try {
    const res = await fetch(
      `https://urlscan.io/api/v1/search/?q=${encodeURIComponent(searchQuery)}&size=5`,
      {
        signal: AbortSignal.timeout(5500),
        headers: {
          Accept: 'application/json',
          'User-Agent': 'VietNamXanh-SecurityScanner/1.0',
          ...(apiKey ? { 'API-Key': apiKey } : {}),
        },
      }
    );

    if (res.status === 429) {
      const retryAfterSec = Number(res.headers.get('retry-after') ?? 60);
      urlscanRateLimitUntilMs =
        Date.now() + Math.max(15, Number.isFinite(retryAfterSec) ? retryAfterSec : 60) * 1000;
      return {
        provider: {
          id: 'urlscan',
          name: 'urlscan.io (Archive Search)',
          category: 'infrastructure',
          status: 'unavailable',
          providerStatusCode: 'RATE_LIMITED',
          providerMode: mode,
          detailLabel: 'RATE_LIMITED (HTTP 429)',
          summary:
            'urlscan.io Anonymous Search đạt giới hạn truy vấn. Không thử vượt giới hạn.',
          checkedAt: null,
          latencyMs: Date.now() - started,
          externalUrl: searchLink,
          error: 'HTTP_429',
        },
        latestScreenshotUrl: null,
        totalHistoricalScans: 0,
        maliciousScans: 0,
      };
    }

    if (res.status === 401 || res.status === 403) {
      return {
        provider: {
          id: 'urlscan',
          name: 'urlscan.io (Archive Search)',
          category: 'infrastructure',
          status: 'unauthorized',
          providerStatusCode: 'NOT_CONFIGURED',
          providerMode: mode,
          detailLabel: `Từ chối truy vấn (HTTP ${res.status})`,
          summary: 'urlscan.io yêu cầu xác thực cho truy vấn này.',
          checkedAt: null,
          latencyMs: Date.now() - started,
          externalUrl: searchLink,
          error: `HTTP_${res.status}`,
        },
        latestScreenshotUrl: null,
        totalHistoricalScans: 0,
        maliciousScans: 0,
      };
    }

    if (res.status === 404) {
      const outcome: UrlscanSearchOutcome = {
        provider: {
          id: 'urlscan',
          name: 'urlscan.io (Archive Search)',
          category: 'infrastructure',
          status: 'unchecked',
          providerStatusCode: 'NO_DATA',
          providerMode: mode,
          detailLabel: 'NO_DATA (Chưa có báo cáo công khai)',
          summary: 'urlscan.io chưa có dữ liệu lưu trữ công khai (NO_DATA không đồng nghĩa an toàn).',
          checkedAt,
          latencyMs: Date.now() - started,
          externalUrl: searchLink,
          error: null,
        },
        latestScreenshotUrl: null,
        totalHistoricalScans: 0,
        maliciousScans: 0,
      };
      urlscanSearchCache.set(cacheKey, {
        expiresAt: Date.now() + PROVIDER_RESULT_CACHE_TTL_MS,
        outcome,
      });
      return outcome;
    }

    if (!res.ok) {
      return {
        provider: {
          id: 'urlscan',
          name: 'urlscan.io (Archive Search)',
          category: 'infrastructure',
          status: 'unavailable',
          providerStatusCode: 'ERROR',
          providerMode: mode,
          detailLabel: `HTTP ${res.status}`,
          summary: 'Không thể truy vấn kho lưu trữ công khai urlscan.io lúc này.',
          checkedAt: null,
          latencyMs: Date.now() - started,
          externalUrl: searchLink,
          error: `HTTP_${res.status}`,
        },
        latestScreenshotUrl: null,
        totalHistoricalScans: 0,
        maliciousScans: 0,
      };
    }

    const data = (await res.json()) as {
      total?: number;
      results?: Array<{
        _id?: string;
        task?: { time?: string };
        page?: { url?: string; ip?: string; asnname?: string };
        screenshot?: string;
        verdicts?: { overall?: { malicious?: boolean; score?: number; categories?: string[] } };
      }>;
    };

    const results = data.results ?? [];
    const total = data.total ?? results.length;

    if (total === 0 || results.length === 0) {
      const outcome: UrlscanSearchOutcome = {
        provider: {
          id: 'urlscan',
          name: 'urlscan.io (Archive Search)',
          category: 'infrastructure',
          status: 'unchecked',
          providerStatusCode: 'NO_DATA',
          providerMode: mode,
          detailLabel: 'NO_DATA (Chưa có báo cáo công khai)',
          summary:
            'Tên miền này chưa có phiên quét lưu trữ công khai trên urlscan.io (NO_DATA không đồng nghĩa an toàn).',
          checkedAt,
          dataFreshness: checkedAt,
          latencyMs: Date.now() - started,
          externalUrl: searchLink,
          error: null,
        },
        latestScreenshotUrl: null,
        totalHistoricalScans: 0,
        maliciousScans: 0,
      };
      urlscanSearchCache.set(cacheKey, {
        expiresAt: Date.now() + PROVIDER_RESULT_CACHE_TTL_MS,
        outcome,
      });
      return outcome;
    }

    const maliciousResults = results.filter(
      (r) => r.verdicts?.overall?.malicious === true
    );
    const maliciousCount = maliciousResults.length;
    const latest = results[0];
    const latestWithShot = results.find((r) => r.screenshot || r._id);
    const screenshotUrl = latestWithShot?.screenshot
      ? latestWithShot.screenshot
      : latestWithShot?._id
        ? `https://urlscan.io/screenshots/${latestWithShot._id}.png`
        : null;

    const threatTypes = Array.from(
      new Set(
        maliciousResults.flatMap((r) => r.verdicts?.overall?.categories ?? [])
      )
    );

    const outcome: UrlscanSearchOutcome = {
      provider: {
        id: 'urlscan',
        name: 'urlscan.io (Archive Search)',
        category: 'infrastructure',
        status: maliciousCount > 0 ? 'detected' : 'clean',
        providerStatusCode: maliciousCount > 0 ? 'DETECTED' : 'NOT_DETECTED',
        providerMode: mode,
        detailLabel:
          maliciousCount > 0
            ? `${maliciousCount}/${results.length} phiên công khai gắn cờ độc hại`
            : `${total.toLocaleString('vi-VN')} phiên công khai (${latest?.page?.asnname ?? 'đã lưu trữ'})`,
        summary:
          maliciousCount > 0
            ? 'Kho lưu trữ công khai urlscan.io ghi nhận đánh giá độc hại cho tên miền này.'
            : `Đã tìm thấy ${total.toLocaleString('vi-VN')} bản ghi công khai qua Anonymous Search API, chưa thấy verdict độc hại.`,
        threatTypes,
        checkedAt,
        dataFreshness: latest?.task?.time ?? checkedAt,
        latencyMs: Date.now() - started,
        externalUrl: searchLink,
        error: null,
      },
      latestScreenshotUrl: screenshotUrl,
      totalHistoricalScans: total,
      maliciousScans: maliciousCount,
    };

    urlscanSearchCache.set(cacheKey, {
      expiresAt: Date.now() + PROVIDER_RESULT_CACHE_TTL_MS,
      outcome,
    });
    return outcome;
  } catch (err) {
    return {
      provider: {
        id: 'urlscan',
        name: 'urlscan.io (Archive Search)',
        category: 'infrastructure',
        status: 'connection_error',
        providerStatusCode: 'ERROR',
        providerMode: mode,
        detailLabel: 'Lỗi kết nối',
        summary: 'Không thể kết nối tới API tìm kiếm công khai của urlscan.io.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: searchLink,
        error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
      },
      latestScreenshotUrl: null,
      totalHistoricalScans: 0,
      maliciousScans: 0,
    };
  }
}

async function checkCrtSh(domain: string): Promise<IntelProviderResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const res = await fetch(
      `https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`,
      {
        signal: AbortSignal.timeout(5500),
        headers: { Accept: 'application/json' },
      }
    );
    if (!res.ok) {
      return {
        id: 'crtsh',
        name: 'crt.sh Certificate Transparency',
        category: 'infrastructure',
        status: 'unavailable',
        providerStatusCode: res.status === 429 ? 'RATE_LIMITED' : 'ERROR',
        providerMode: 'open_public',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Máy chủ nhật ký chứng chỉ crt.sh đang bận.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: `https://crt.sh/?q=${encodeURIComponent(domain)}`,
        error: `HTTP_${res.status}`,
      };
    }

    const entries = (await res.json()) as Array<{ not_before?: string }>;
    const count = Array.isArray(entries) ? entries.length : 0;
    const earliest = entries
      .map((e) => e.not_before)
      .filter((v): v is string => Boolean(v))
      .sort()[0];

    return {
      id: 'crtsh',
      name: 'crt.sh Certificate Transparency',
      category: 'infrastructure',
      status: count > 0 ? 'clean' : 'unchecked',
      providerStatusCode: count > 0 ? 'NOT_DETECTED' : 'NO_DATA',
      providerMode: 'open_public',
      detailLabel:
        count > 0
          ? `${count} chứng chỉ TLS từng cấp${earliest ? ` (từ ${earliest.slice(0, 10)})` : ''}`
          : 'Chưa ghi nhận chứng chỉ TLS (NO_DATA)',
      summary:
        count > 0
          ? 'Đã đối chiếu lịch sử cấp phát chứng chỉ công khai trong Certificate Transparency logs.'
          : 'Tên miền chưa có chứng chỉ SSL/TLS nào trong nhật ký CT công khai.',
      checkedAt,
      dataFreshness: checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: `https://crt.sh/?q=${encodeURIComponent(domain)}`,
      error: null,
    };
  } catch (err) {
    return {
      id: 'crtsh',
      name: 'crt.sh Certificate Transparency',
      category: 'infrastructure',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'open_public',
      detailLabel: 'Hết thời gian truy vấn',
      summary: 'crt.sh không phản hồi trong giới hạn 5.5 giây.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      externalUrl: `https://crt.sh/?q=${encodeURIComponent(domain)}`,
      error: err instanceof Error ? err.message : 'TIMEOUT',
    };
  }
}

async function checkVirusTotalIfConfigured(
  url: string,
  domain: string
): Promise<IntelProviderResult> {
  const apiKey = process.env.VIRUSTOTAL_API_KEY?.trim();
  if (!apiKey) {
    return {
      id: 'virustotal',
      name: 'VirusTotal',
      category: 'threat_intel',
      status: 'unauthorized',
      providerStatusCode: 'NOT_CONFIGURED',
      providerMode: 'keyed_api',
      detailLabel: 'NOT_CONFIGURED (Thiếu VIRUSTOTAL_API_KEY)',
      summary:
        'Cần thêm VIRUSTOTAL_API_KEY vào .env.local để truy vấn trực tiếp VirusTotal.',
      checkedAt: null,
      externalUrl: `https://www.virustotal.com/gui/domain/${encodeURIComponent(domain)}`,
      error: 'NOT_CONFIGURED',
    };
  }

  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const urlId = Buffer.from(url).toString('base64url');
    const res = await fetch(`https://www.virustotal.com/api/v3/urls/${urlId}`, {
      signal: AbortSignal.timeout(5500),
      headers: { 'x-apikey': apiKey },
    });
    if (res.status === 404) {
      return {
        id: 'virustotal',
        name: 'VirusTotal',
        category: 'threat_intel',
        status: 'unchecked',
        providerStatusCode: 'NO_DATA',
        providerMode: 'keyed_api',
        detailLabel: 'NO_DATA (URL chưa có báo cáo trên VirusTotal)',
        summary: 'API VirusTotal hợp lệ nhưng URL này chưa có bản ghi phân tích trước đó.',
        checkedAt,
        latencyMs: Date.now() - started,
        externalUrl: `https://www.virustotal.com/gui/domain/${encodeURIComponent(domain)}`,
        error: null,
      };
    }
    if (res.status === 429) {
      return {
        id: 'virustotal',
        name: 'VirusTotal',
        category: 'threat_intel',
        status: 'unavailable',
        providerStatusCode: 'RATE_LIMITED',
        providerMode: 'keyed_api',
        detailLabel: 'RATE_LIMITED (HTTP 429)',
        summary: 'VirusTotal Public API đạt giới hạn 4 truy vấn/phút.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        externalUrl: `https://www.virustotal.com/gui/domain/${encodeURIComponent(domain)}`,
        error: 'RATE_LIMITED',
      };
    }
    if (!res.ok) {
      return {
        id: 'virustotal',
        name: 'VirusTotal',
        category: 'threat_intel',
        status: res.status === 401 || res.status === 403 ? 'unauthorized' : 'unavailable',
        providerStatusCode:
          res.status === 401 || res.status === 403 ? 'NOT_CONFIGURED' : 'ERROR',
        providerMode: 'keyed_api',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Không thể lấy dữ liệu từ VirusTotal API.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        error: `HTTP_${res.status}`,
      };
    }

    const payload = (await res.json()) as {
      data?: {
        attributes?: {
          last_analysis_date?: number;
          last_analysis_stats?: {
            malicious?: number;
            suspicious?: number;
            harmless?: number;
            undetected?: number;
          };
        };
      };
    };
    const stats = payload.data?.attributes?.last_analysis_stats;
    const malicious = stats?.malicious ?? 0;
    const suspicious = stats?.suspicious ?? 0;
    const total =
      malicious + suspicious + (stats?.harmless ?? 0) + (stats?.undetected ?? 0);
    const analysisEpoch = payload.data?.attributes?.last_analysis_date;

    return {
      id: 'virustotal',
      name: 'VirusTotal',
      category: 'threat_intel',
      status: malicious > 0 || suspicious > 1 ? 'detected' : 'clean',
      providerStatusCode: malicious > 0 || suspicious > 1 ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: 'keyed_api',
      detailLabel: `${malicious} độc hại · ${suspicious} nghi vấn / ${total} engine`,
      summary:
        malicious > 0
          ? `VirusTotal ghi nhận ${malicious} hãng bảo mật gắn cờ độc hại.`
          : `Truy vấn VirusTotal API thành công (${total} engine, 0 cảnh báo độc hại).`,
      threatTypes: malicious > 0 ? ['VT_MALICIOUS'] : suspicious > 1 ? ['VT_SUSPICIOUS'] : [],
      checkedAt,
      dataFreshness: analysisEpoch ? new Date(analysisEpoch * 1000).toISOString() : checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: `https://www.virustotal.com/gui/domain/${encodeURIComponent(domain)}`,
      error: null,
    };
  } catch (err) {
    return {
      id: 'virustotal',
      name: 'VirusTotal',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'keyed_api',
      detailLabel: 'Lỗi kết nối API',
      summary: 'Không thể kết nối tới VirusTotal.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

async function checkGoogleWebRiskIfNeeded(
  url: string,
  safeBrowsingAlreadyWorked: boolean
): Promise<IntelProviderResult | null> {
  const apiKey = process.env.GOOGLE_WEBRISK_API_KEY?.trim();
  // Tranh goi trung lap Google Web Risk neu Google Safe Browsing da hoat dong binh thuong
  if (!apiKey || safeBrowsingAlreadyWorked) {
    return null;
  }

  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const endpoint = new URL('https://webrisk.googleapis.com/v1/uris:search');
    endpoint.searchParams.set('key', apiKey);
    endpoint.searchParams.set('uri', url);
    endpoint.searchParams.append('threatTypes', 'MALWARE');
    endpoint.searchParams.append('threatTypes', 'SOCIAL_ENGINEERING');
    endpoint.searchParams.append('threatTypes', 'UNWANTED_SOFTWARE');

    const res = await fetch(endpoint.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return {
        id: 'google-webrisk',
        name: 'Google Web Risk',
        category: 'threat_intel',
        status: res.status === 401 || res.status === 403 ? 'unauthorized' : 'unavailable',
        providerStatusCode: res.status === 429 ? 'RATE_LIMITED' : 'ERROR',
        providerMode: 'keyed_api',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Google Web Risk trả về mã lỗi truy vấn.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        error: `HTTP_${res.status}`,
      };
    }
    const data = (await res.json()) as { threat?: { threatTypes?: string[] } };
    const threats = data.threat?.threatTypes ?? [];
    return {
      id: 'google-webrisk',
      name: 'Google Web Risk',
      category: 'threat_intel',
      status: threats.length > 0 ? 'detected' : 'clean',
      providerStatusCode: threats.length > 0 ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: 'keyed_api',
      detailLabel:
        threats.length > 0 ? `Phát hiện: ${threats.join(', ')}` : 'Không có cảnh báo',
      summary:
        threats.length > 0
          ? 'Google Web Risk xác nhận URL nằm trong danh sách đe dọa.'
          : 'Không có chỉ báo trên Google Web Risk.',
      threatTypes: threats,
      checkedAt,
      dataFreshness: checkedAt,
      latencyMs: Date.now() - started,
      error: null,
    };
  } catch (err) {
    return {
      id: 'google-webrisk',
      name: 'Google Web Risk',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'keyed_api',
      detailLabel: 'Lỗi kết nối',
      summary: 'Không thể kết nối tới Google Web Risk.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

async function checkUrlhausIfConfigured(domain: string): Promise<IntelProviderResult> {
  const authKey = process.env.URLHAUS_AUTH_KEY?.trim();
  if (!authKey) {
    return {
      id: 'urlhaus',
      name: 'URLhaus (abuse.ch)',
      category: 'threat_intel',
      status: 'unauthorized',
      providerStatusCode: 'NOT_CONFIGURED',
      providerMode: 'keyed_api',
      detailLabel: 'NOT_CONFIGURED (Thiếu URLHAUS_AUTH_KEY)',
      summary:
        'abuse.ch yêu cầu Auth-Key miễn phí (URLHAUS_AUTH_KEY) để truy vấn API tự động.',
      checkedAt: null,
      externalUrl: `https://urlhaus.abuse.ch/browse.php?search=${encodeURIComponent(domain)}`,
      error: 'NOT_CONFIGURED',
    };
  }

  const started = Date.now();
  const checkedAt = new Date().toISOString();
  try {
    const body = new URLSearchParams({ host: domain });
    const res = await fetch('https://urlhaus-api.abuse.ch/v1/host/', {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: {
        'Auth-Key': authKey,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (res.status === 401 || res.status === 403) {
      return {
        id: 'urlhaus',
        name: 'URLhaus (abuse.ch)',
        category: 'threat_intel',
        status: 'unauthorized',
        providerStatusCode: 'NOT_CONFIGURED',
        providerMode: 'keyed_api',
        detailLabel: `Auth-Key không hợp lệ (HTTP ${res.status})`,
        summary: 'URLhaus từ chối xác thực với URLHAUS_AUTH_KEY hiện tại.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        error: `HTTP_${res.status}`,
      };
    }
    if (!res.ok) {
      return {
        id: 'urlhaus',
        name: 'URLhaus (abuse.ch)',
        category: 'threat_intel',
        status: 'unavailable',
        providerStatusCode: res.status === 429 ? 'RATE_LIMITED' : 'ERROR',
        providerMode: 'keyed_api',
        detailLabel: `HTTP ${res.status}`,
        summary: 'Không thể lấy phản hồi hợp lệ từ URLhaus.',
        checkedAt: null,
        latencyMs: Date.now() - started,
        error: `HTTP_${res.status}`,
      };
    }
    const data = (await res.json()) as {
      query_status?: string;
      url_count?: number;
      urls?: Array<{ threat?: string }>;
    };
    const detected = data.query_status === 'ok' && (data.url_count ?? 0) > 0;
    const threats = Array.from(
      new Set(
        (data.urls ?? [])
          .map((u) => u.threat)
          .filter((t): t is string => Boolean(t))
      )
    );
    return {
      id: 'urlhaus',
      name: 'URLhaus (abuse.ch)',
      category: 'threat_intel',
      status: detected ? 'detected' : 'clean',
      providerStatusCode: detected ? 'DETECTED' : 'NOT_DETECTED',
      providerMode: 'keyed_api',
      detailLabel: detected
        ? `Ghi nhận ${data.url_count} URL phát tán mã độc`
        : 'Không có chỉ báo mã độc',
      summary: detected
        ? 'URLhaus ghi nhận tên miền từng phân phối tệp tin độc hại.'
        : 'Truy vấn URLhaus API thành công, không tìm thấy hồ sơ phát tán mã độc.',
      threatTypes: threats,
      checkedAt,
      dataFreshness: checkedAt,
      latencyMs: Date.now() - started,
      externalUrl: `https://urlhaus.abuse.ch/browse.php?search=${encodeURIComponent(domain)}`,
      error: null,
    };
  } catch (err) {
    return {
      id: 'urlhaus',
      name: 'URLhaus (abuse.ch)',
      category: 'threat_intel',
      status: 'connection_error',
      providerStatusCode: 'ERROR',
      providerMode: 'keyed_api',
      detailLabel: 'Lỗi kết nối',
      summary: 'Không thể kết nối tới URLhaus API.',
      checkedAt: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'CONNECTION_ERROR',
    };
  }
}

export async function gatherRealThreatIntel(
  url: string,
  domain: string,
  hasStandardResolution: boolean,
  options?: { hostname?: string; bypassCache?: boolean }
): Promise<RealThreatIntelBundle> {
  const exactHost = (options?.hostname || domain).replace(/^www\./, '').toLowerCase();
  const targetHostOrDomain = isSharedHostingDomain(exactHost) ? exactHost : domain;
  const cacheKey = `${url.toLowerCase()}|${targetHostOrDomain}`;
  if (!options?.bypassCache) {
    const cached = intelBundleCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.bundle;
    }
  }

  const [
    safeBrowsingResult,
    phishtankResult,
    urlhausResult,
    openPhishResult,
    cfResult,
    quad9Result,
    urlscanOutcome,
    crtShResult,
    vtResult,
  ] = await Promise.all([
    checkGoogleSafeBrowsingIfConfigured(url),
    checkPhishTankResilient(url, domain, options?.hostname),
    checkUrlhausIfConfigured(targetHostOrDomain),
    checkOpenPhish(url, targetHostOrDomain),
    checkCloudflareSecurityDns(targetHostOrDomain),
    checkQuad9SecurityDns(targetHostOrDomain, hasStandardResolution),
    checkUrlscanAnonymousSearch(domain, options?.hostname),
    checkCrtSh(domain),
    checkVirusTotalIfConfigured(url, targetHostOrDomain),
  ]);

  const safeBrowsingSucceeded =
    safeBrowsingResult.status === 'clean' || safeBrowsingResult.status === 'detected';
  const webRiskResult = await checkGoogleWebRiskIfNeeded(url, safeBrowsingSucceeded);

  const providers: IntelProviderResult[] = [
    safeBrowsingResult,
    phishtankResult,
    urlhausResult,
    vtResult,
    openPhishResult,
    cfResult,
    quad9Result,
    urlscanOutcome.provider,
    crtShResult,
  ];
  if (webRiskResult) {
    providers.push(webRiskResult);
  }

  const bundle: RealThreatIntelBundle = {
    providerResults: providers,
    latestScreenshotUrl: urlscanOutcome.latestScreenshotUrl,
    urlscanMaliciousCount: urlscanOutcome.maliciousScans,
  };

  intelBundleCache.set(cacheKey, {
    expiresAt: Date.now() + PROVIDER_RESULT_CACHE_TTL_MS,
    bundle,
  });

  return bundle;
}
