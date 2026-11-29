import { createHash } from 'node:crypto';
import {
  isBrowserScannerAvailable,
  runBrowserSandboxScan,
} from './browser-sandbox-scanner';
import { getUserFeedbackSummaryForDomain } from './feedback-service';
import {
  gatherRealDomainForensics,
  inspectRealHttpAndHtml,
} from './forensics-service';
import { evaluateRealWebsiteScan } from './risk-engine';
import {
  completeScan,
  createScan,
  findRecentReusableScanJob,
  hashUrlFingerprint,
  saveEvidence,
  saveProviderResults,
  updateScan,
} from './scan-repository';
import { findCommunityReportsForDomain } from './storage-service';
import { gatherRealThreatIntel } from './threat-intel-service';
import { validateAndSecureUrl } from './url-security-gateway';
import { IntelProviderResult } from '@/types/provider';
import { RiskLevel } from '@/types/risk';
import { DomainForensics } from '@/types/scan';
import {
  AIFindingEntity,
  BrowserFindingEntity,
  EvidenceEntity,
  ProviderResultEntity,
  ScanArtifactEntity,
  ScanJobBundle,
  ScanJobEntity,
  ScanJobEvent,
  ScanJobStatus,
  VerdictLevel,
} from '@/types/scan-job';

const minuteRateBuckets = new Map<string, number[]>();
const hourlyQuotaBuckets = new Map<string, number[]>();

export function checkScanRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const limit = Number(process.env.SCAN_RATE_LIMIT_PER_MIN ?? 25);
  const windowMs = 60_000;
  const now = Date.now();
  const timestamps = (minuteRateBuckets.get(clientKey) ?? []).filter(
    (t) => now - t < windowMs
  );

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  timestamps.push(now);
  minuteRateBuckets.set(clientKey, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

function checkHourlyExternalScanQuota(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
  limit: number;
} {
  const limit = Math.max(1, Number(process.env.MAX_SCANS_PER_HOUR ?? 30));
  const windowMs = 60 * 60 * 1000;
  const now = Date.now();
  const timestamps = (hourlyQuotaBuckets.get(clientKey) ?? []).filter(
    (t) => now - t < windowMs
  );

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
      limit,
    };
  }

  timestamps.push(now);
  hourlyQuotaBuckets.set(clientKey, timestamps);
  return { allowed: true, retryAfterSeconds: 0, limit };
}

function mapRiskLevelToVerdict(level: RiskLevel): VerdictLevel {
  switch (level) {
    case 'low':
      return 'LOW';
    case 'caution':
      return 'GUARDED';
    case 'medium':
      return 'MODERATE';
    case 'high':
      return 'HIGH';
    case 'critical':
      return 'CRITICAL';
    case 'insufficient_data':
      return 'INSUFFICIENT_DATA';
  }
}

function makeFingerprint(parts: string[]): string {
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 24);
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface CreateScanJobOptions {
  rawUrl: string;
  consentToSubmitUrlToThirdParties?: boolean;
  forceRescan?: boolean;
  clientIp?: string;
  /**
   * Internal-only harness hook for isolated fixture evaluation (NEVER exposed to HTTP routes).
   */
  internalFixtureContext?: {
    allowedOrigin: string;
    domain?: string;
    mockedProviders?: IntelProviderResult[];
    bypassBrowser?: boolean;
    simulateTrustedDomainMetadata?: boolean;
  };
}

export type ScanJobExecutionOutcome =
  | {
    ok: true;
    bundle: ScanJobBundle;
    deduplicated: boolean;
  }
  | {
    ok: false;
    scanId: string;
    status: 'BLOCKED' | 'FAILED';
    errorCode: string;
    error: string;
    statusCode: number;
  };

export async function createAndExecuteScanJob(
  options: CreateScanJobOptions
): Promise<ScanJobExecutionOutcome> {
  const {
    rawUrl,
    consentToSubmitUrlToThirdParties = false,
    forceRescan = false,
    clientIp = 'local',
    internalFixtureContext,
  } = options;

  if (!internalFixtureContext) {
    const rateCheck = checkScanRateLimit(clientIp);
    if (!rateCheck.allowed) {
      return {
        ok: false,
        scanId: 'rate-limited',
        status: 'FAILED',
        errorCode: 'RATE_LIMIT_EXCEEDED',
        error: `Quá giới hạn tần suất kiểm tra theo phút. Vui lòng thử lại sau ${rateCheck.retryAfterSeconds} giây.`,
        statusCode: 429,
      };
    }
  }

  const scanId = `scan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  const events: ScanJobEvent[] = [
    {
      seq: 1,
      status: 'VALIDATING',
      progressPercent: 12,
      message: 'Đang xác minh địa chỉ URL, chuẩn hóa Punycode và kiểm tra bảo mật SSRF.',
      timestamp: createdAt,
    },
  ];

  // Step 1: Validate URL (bypass DNS SSRF block ONLY when executing controlled internal fixture test)
  let exactUrl = rawUrl.trim();
  let redactedUrl = rawUrl.trim();
  let hostname = '';
  let registrableDomain = '';
  let resolvedIps: string[] = [];
  let hasSensitiveTokens = false;
  let hasIdnHomograph = false;
  let unicodeHostname = '';
  let hasEmbeddedCredentials = false;

  if (internalFixtureContext) {
    const parsedTarget = new URL(rawUrl);
    const parsedOrigin = new URL(internalFixtureContext.allowedOrigin);
    if (parsedTarget.origin !== parsedOrigin.origin) {
      throw new Error('Fixture URL origin mismatch');
    }
    exactUrl = parsedTarget.toString();
    redactedUrl = parsedTarget.toString();
    hostname = parsedTarget.hostname;
    registrableDomain = internalFixtureContext.domain ?? parsedTarget.hostname;
    resolvedIps = ['127.0.0.1'];
  } else {
    const secured = await validateAndSecureUrl(rawUrl);
    if (!secured.ok) {
      const isBlocked =
        secured.code === 'BLOCKED_PRIVATE_TARGET' ||
        secured.code === 'FORBIDDEN_PORT' ||
        secured.code === 'FORBIDDEN_PROTOCOL';
      const terminalStatus: ScanJobStatus = isBlocked ? 'BLOCKED' : 'FAILED';
      const finishedAt = new Date().toISOString();

      events.push({
        seq: 2,
        status: terminalStatus,
        progressPercent: 100,
        message: secured.error,
        timestamp: finishedAt,
      });

      const redactedPreview = rawUrl.slice(0, 200);
      const blockedBundle: ScanJobBundle = {
        job: {
          id: scanId,
          userId: null,
          urlFingerprint: hashUrlFingerprint(rawUrl),
          redactedUrl: redactedPreview,
          normalizedUrl: redactedPreview,
          domain: 'blocked-or-invalid',
          status: terminalStatus,
          createdAt,
          updatedAt: finishedAt,
          startedAt: createdAt,
          completedAt: finishedAt,
          errorCode: secured.code,
          errorMessage: secured.error,
          consentToSubmitUrlToThirdParties: false,
        },
        events,
        result: null,
        evidences: [],
        providerResults: [],
        browserFindings: [],
        aiFindings: [],
        artifacts: [],
        report: null,
      };
      await completeScan(blockedBundle);

      return {
        ok: false,
        scanId,
        status: terminalStatus,
        errorCode: secured.code,
        error: secured.error,
        statusCode: isBlocked ? 403 : 400,
      };
    }

    exactUrl = secured.exactUrl;
    redactedUrl = secured.redactedUrl;
    hostname = secured.hostname;
    registrableDomain = secured.registrableDomain;
    resolvedIps = secured.resolvedIps;
    hasSensitiveTokens = secured.signals.hasSensitiveTokens;
    hasIdnHomograph = secured.signals.hasIdnHomograph;
    unicodeHostname = secured.unicodeHostname;
    hasEmbeddedCredentials = secured.signals.hasEmbeddedCredentials;
  }

  // Deduplication check (only when not forced rescan and not fixture evaluation)
  const dedupTtl = Number(process.env.SCAN_DEDUP_TTL_SECONDS ?? 180);
  if (!forceRescan && !internalFixtureContext) {
    const cached = await findRecentReusableScanJob(redactedUrl, dedupTtl);
    if (cached && cached.report && cached.report.deepPhishingSignals !== undefined) {
      return {
        ok: true,
        bundle: cached,
        deduplicated: true,
      };
    }
  }

  // Cost-protection hourly quota
  if (!internalFixtureContext) {
    const hourlyQuota = checkHourlyExternalScanQuota(clientIp);
    if (!hourlyQuota.allowed) {
      return {
        ok: false,
        scanId: 'hourly-quota-exceeded',
        status: 'FAILED',
        errorCode: 'MAX_SCANS_PER_HOUR_EXCEEDED',
        error: `Đã đạt giới hạn bảo vệ chi phí (${hourlyQuota.limit} lượt quét mới/giờ). Vui lòng thử lại sau ${hourlyQuota.retryAfterSeconds} giây.`,
        statusCode: 429,
      };
    }
  }

  const safeThirdPartyConsent =
    consentToSubmitUrlToThirdParties && !hasSensitiveTokens;
  const initialJob: ScanJobEntity = {
    id: scanId,
    userId: null,
    urlFingerprint: hashUrlFingerprint(exactUrl),
    redactedUrl,
    normalizedUrl: redactedUrl,
    domain: registrableDomain,
    status: 'THREAT_LOOKUP',
    createdAt,
    updatedAt: createdAt,
    startedAt: createdAt,
    completedAt: null,
    errorCode: null,
    errorMessage: null,
    consentToSubmitUrlToThirdParties: safeThirdPartyConsent,
  };

  events.push({
    seq: 2,
    status: 'THREAT_LOOKUP',
    progressPercent: 25,
    message:
      'Đang kiểm tra dữ liệu bảo mật (Google Safe Browsing, PhishTank, URLhaus, VirusTotal, urlscan.io, OpenPhish, Cloudflare, Quad9).',
    timestamp: new Date().toISOString(),
  });
  events.push({
    seq: 3,
    status: 'DOMAIN_ANALYSIS',
    progressPercent: 38,
    message: 'Đang phân tích tên miền, DNS, TLS X.509 và dữ liệu đăng ký ICANN RDAP.',
    timestamp: new Date().toISOString(),
  });

  await createScan(initialJob, events);

  const scanTimeoutMs = Math.max(8000, Number(process.env.SCAN_TIMEOUT_MS ?? 35000));
  const primaryIp = resolvedIps[0] ?? null;

  let forensicsBundle: Awaited<ReturnType<typeof gatherRealDomainForensics>>;
  let threatIntelBundle: Awaited<ReturnType<typeof gatherRealThreatIntel>>;
  let communityReports: Awaited<ReturnType<typeof findCommunityReportsForDomain>>;

  try {
    if (internalFixtureContext) {
      let fixtureHttp: Awaited<ReturnType<typeof inspectRealHttpAndHtml>>;
      try {
        const res = await fetch(exactUrl, {
          redirect: 'manual',
          signal: AbortSignal.timeout(4000),
        });
        const location = res.headers.get('location');
        const body =
          res.status >= 200 && res.status < 300 ? (await res.text()).slice(0, 60000) : '';
        const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        fixtureHttp = {
          reachable: true,
          finalUrl: location ? new URL(location, exactUrl).toString() : exactUrl,
          httpStatus: res.status,
          responseTimeMs: 12,
          redirectChain: [{ step: 1, url: exactUrl, statusCode: res.status }],
          htmlMeta: {
            title: titleMatch ? titleMatch[1].trim() : null,
            description: null,
            formCount: (body.match(/<form\b/gi) ?? []).length,
            passwordInputCount: (body.match(/type=["']?password/gi) ?? []).length,
            externalFormActions: [],
            externalScriptDomains: [],
            securityHeaders: {
              strictTransportSecurity: null,
              contentSecurityPolicy: null,
              xFrameOptions: null,
              server: 'FixtureServer',
            },
          },
          visibleSnippet: body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000),
          errorNote: null,
        };
      } catch (e) {
        fixtureHttp = {
          reachable: false,
          finalUrl: exactUrl,
          httpStatus: null,
          responseTimeMs: null,
          redirectChain: [],
          htmlMeta: {
            title: null,
            description: null,
            formCount: 0,
            passwordInputCount: 0,
            externalFormActions: [],
            externalScriptDomains: [],
            securityHeaders: {
              strictTransportSecurity: null,
              contentSecurityPolicy: null,
              xFrameOptions: null,
              server: null,
            },
          },
          visibleSnippet: '',
          errorNote: e instanceof Error ? e.message : 'Unreachable fixture',
        };
      }

      const trustedMeta = Boolean(internalFixtureContext.simulateTrustedDomainMetadata);
      const fixtureForensics: DomainForensics = {
        domain: registrableDomain,
        registrationDate: trustedMeta ? '2020-05-12T00:00:00Z' : null,
        expirationDate: trustedMeta ? '2028-05-12T00:00:00Z' : null,
        registrar: trustedMeta
          ? 'Verified Fixture Registrar'
          : fixtureHttp.reachable
            ? 'Local Test Fixture'
            : null,
        registrantName: null,
        ipAddress: fixtureHttp.reachable ? '127.0.0.1' : null,
        ipLocation: fixtureHttp.reachable ? 'Isolated Test Environment' : null,
        asn: fixtureHttp.reachable ? 'LOCAL-TEST' : null,
        hostingProvider: fixtureHttp.reachable ? 'VietNamXanh Test Harness' : null,
        contactEmail: null,
        contactPhone: null,
        tlsCertificate: {
          available: trustedMeta || exactUrl.startsWith('https://'),
          authorized: trustedMeta || exactUrl.startsWith('https://') ? true : null,
          authorizationError: null,
          issuer: trustedMeta ? 'Fixture Root CA' : null,
          validFrom: null,
          validTo: null,
          subjectAltName: null,
          protocol: trustedMeta ? 'TLSv1.3' : null,
        },
        dnsRecords: fixtureHttp.reachable ? [{ type: 'A', value: '127.0.0.1' }] : [],
        redirectChain: [],
      };

      forensicsBundle = { forensics: fixtureForensics, httpInspection: fixtureHttp };
      threatIntelBundle = {
        providerResults: internalFixtureContext.mockedProviders ?? [],
        latestScreenshotUrl: null,
        urlscanMaliciousCount: 0,
      };
      communityReports = [];
    } else {
      [forensicsBundle, threatIntelBundle, communityReports] = await withTimeout(
        Promise.all([
          gatherRealDomainForensics(exactUrl, registrableDomain, primaryIp),
          gatherRealThreatIntel(
            redactedUrl,
            registrableDomain,
            resolvedIps.length > 0,
            { hostname, bypassCache: forceRescan }
          ),
          findCommunityReportsForDomain(registrableDomain),
        ]),
        Math.min(14000, Math.floor(scanTimeoutMs * 0.45)),
        'Quá thời gian truy vấn Threat Intelligence & Forensics.'
      );
    }
  } catch (err) {
    const failedAt = new Date().toISOString();
    const errMsg =
      err instanceof Error ? err.message : 'Lỗi kết nối hoặc hết thời gian quét.';
    events.push({
      seq: 4,
      status: 'FAILED',
      progressPercent: 100,
      message: errMsg,
      timestamp: failedAt,
    });
    await completeScan({
      job: {
        ...initialJob,
        status: 'FAILED',
        updatedAt: failedAt,
        completedAt: failedAt,
        errorCode: 'SCAN_TIMEOUT',
        errorMessage: errMsg,
      },
      events,
      result: null,
      evidences: [],
      providerResults: [],
      browserFindings: [],
      aiFindings: [],
      artifacts: [],
      report: null,
    });
    return {
      ok: false,
      scanId,
      status: 'FAILED',
      errorCode: 'SCAN_TIMEOUT',
      error: errMsg,
      statusCode: 504,
    };
  }

  const anyDetected = threatIntelBundle.providerResults.some(
    (p) => p.status === 'detected'
  );
  const confirmedMalware = threatIntelBundle.providerResults.some(
    (p) =>
      p.status === 'detected' &&
      (p.id === 'urlhaus' ||
        (p.threatTypes ?? []).some((t) => /MALWARE|UNWANTED/i.test(t)))
  );

  const userFeedbackSummary = internalFixtureContext
    ? null
    : await getUserFeedbackSummaryForDomain(
        registrableDomain,
        hostname,
        anyDetected
      ).catch(() => null);

  // Step 4 & 5: Playwright Isolated Browser Sandbox & Safe Behavior Observation
  events.push({
    seq: 4,
    status: 'BROWSER_ANALYSIS',
    progressPercent: 54,
    message:
      'Đang kiểm tra giao diện website trong trình duyệt cô lập (Playwright Sandbox) & chụp ảnh màn hình.',
    timestamp: new Date().toISOString(),
    preliminaryWarning: anyDetected
      ? 'Kết quả sơ bộ — đang tiếp tục kiểm tra: Có nguồn Threat Intelligence gắn cờ cảnh báo.'
      : undefined,
  });
  await updateScan(scanId, { status: 'BROWSER_ANALYSIS', events });

  let browserOutput: Awaited<ReturnType<typeof runBrowserSandboxScan>> | null = null;
  if (!internalFixtureContext?.bypassBrowser) {
    browserOutput = await withTimeout(
      runBrowserSandboxScan({
        scanId,
        targetUrl: exactUrl,
        registrableDomain,
        hasConfirmedMalwareSignal: confirmedMalware,
        allowedFixtureOrigin: internalFixtureContext?.allowedOrigin,
      }),
      22000,
      'Quá thời gian Browser Sandbox.'
    ).catch((e) => ({
      observation: {
        executed: false,
        sandboxStatus: 'ERROR' as const,
        statusNote:
          e instanceof Error ? e.message : 'BROWSER_SCAN_UNAVAILABLE: Hết thời gian chờ.',
        engineLabel: isBrowserScannerAvailable().engineLabel,
        finalUrl: null,
        redirectChain: [],
        title: null,
        metaDescription: null,
        headings: [],
        navigationLabels: [],
        visibleTextPreview: '',
        forms: [],
        externalLinksCount: 0,
        externalScriptDomains: [],
        connectedDomains: [],
        thirdPartyRequestCount: 0,
        downloadAttemptsBlocked: 0,
        networkErrorsCount: 0,
        safeInteractions: [],
        screenshotArtifactPath: null,
        screenshotPublicUrl: null,
      },
      screenshotBuffer: null,
    }));
  }

  events.push({
    seq: 5,
    status: 'SCANNING',
    progressPercent: 68,
    message: browserOutput?.observation.executed
      ? `Đã quan sát hành vi trang (${browserOutput.observation.forms.length} biểu mẫu, ${browserOutput.observation.safeInteractions.length} thao tác chỉ đọc).`
      : 'Đã hoàn tất bước kiểm tra quan sát trình duyệt (fallback sang dữ liệu HTTP/Forensics).',
    timestamp: new Date().toISOString(),
  });
  await updateScan(scanId, { status: 'SCANNING', events });

  // Steps 6, 7, 8: Gemini Multimodal AI -> Evidence Correlation -> Unified Risk Scoring
  const report = await evaluateRealWebsiteScan({
    scanId,
    inputUrl: redactedUrl,
    hostname,
    normalizedDomain: registrableDomain,
    resolvedIps,
    forensics: forensicsBundle.forensics,
    httpInspection: forensicsBundle.httpInspection,
    providerResults: threatIntelBundle.providerResults,
    latestScreenshotUrl: threatIntelBundle.latestScreenshotUrl,
    communityReports,
    userFeedbackSummary,
    browserObservation: browserOutput?.observation ?? null,
    screenshotBuffer: browserOutput?.screenshotBuffer ?? null,
    onPhaseChange: async (phase) => {
      const phaseInfo: Record<
        'AI_ANALYSIS' | 'CORRELATING' | 'SCORING',
        { seq: number; pct: number; msg: string }
      > = {
        AI_ANALYSIS: {
          seq: 6,
          pct: 80,
          msg: 'Đang phân tích nội dung, giao diện và bằng chứng bằng Gemini AI đa phương thức.',
        },
        CORRELATING: {
          seq: 7,
          pct: 92,
          msg: 'Đang tổng hợp bằng chứng, loại bỏ trùng lặp và kiểm chứng chéo.',
        },
        SCORING: {
          seq: 8,
          pct: 97,
          msg: 'Đang đưa ra kết luận thống nhất và tính độ tin cậy dữ liệu.',
        },
      };
      const meta = phaseInfo[phase];
      events.push({
        seq: meta.seq,
        status: phase,
        progressPercent: meta.pct,
        message: meta.msg,
        timestamp: new Date().toISOString(),
      });
      await updateScan(scanId, { status: phase, events });
    },
  });

  if (hasIdnHomograph) {
    report.securityFindings.unshift({
      id: 'finding-idn-homograph',
      evidenceId: `evidence-${String(report.securityFindings.length + 1).padStart(3, '0')}`,
      title: 'Tên miền chứa ký tự đa bảng chữ cái / Punycode đáng chú ý',
      description: `Tên miền "${unicodeHostname}" (${hostname}) sử dụng Punycode pha trộn ký tự dễ gây nhầm lẫn thị giác.`,
      evidenceType: 'suspicious_signal',
      severity: 'high',
      source: 'URL Security Gateway',
    });
  }
  if (hasEmbeddedCredentials) {
    report.securityFindings.unshift({
      id: 'finding-url-credentials',
      evidenceId: `evidence-${String(report.securityFindings.length + 1).padStart(3, '0')}`,
      title: 'URL chứa thông tin đăng nhập dạng user:pass@',
      description:
        'Cấu trúc user:pass@ trong URL thường được dùng để đánh lừa người dùng về tên miền đích thực sự.',
      evidenceType: 'detected_risk',
      severity: 'high',
      source: 'URL Security Gateway',
    });
  }

  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // Deduplicate & assign canonical Evidence IDs matching report.securityFindings
  const seenFingerprints = new Set<string>();
  const evidences: EvidenceEntity[] = [];

  for (const finding of report.securityFindings) {
    const fp = makeFingerprint([finding.source, finding.id, registrableDomain]);
    if (seenFingerprints.has(fp)) continue;
    seenFingerprints.add(fp);
    evidences.push({
      id: finding.evidenceId ?? `ev-${finding.id}`,
      scanResultId: `res-${scanId}`,
      sourceId: finding.source,
      type:
        finding.evidenceType === 'suspicious_signal'
          ? 'domain_anomaly'
          : finding.evidenceType === 'ai_assessment'
            ? 'ai_observation'
            : finding.evidenceType === 'unverified_community'
              ? 'community_report'
              : finding.evidenceType === 'verified_evidence'
                ? 'confirmed_threat_intel'
                : 'suspected_phishing',
      severity: finding.severity,
      confidence: finding.evidenceType === 'verified_evidence' ? 'high' : 'medium',
      description: `${finding.title}: ${finding.description}`,
      verificationStatus:
        finding.evidenceType === 'verified_evidence'
          ? 'verified'
          : finding.evidenceType === 'ai_assessment'
            ? 'ai_inferred'
            : finding.evidenceType === 'unverified_community'
              ? 'unverified'
              : 'observed',
      subjectType: 'exact_url',
      subjectValue: redactedUrl,
      collectedAt: nowIso,
      observedAt: nowIso,
      expiresAt,
      dataReference: finding.id,
      fingerprint: fp,
      sourceLineage: finding.source,
      redactedPayload: {
        title: finding.title,
        description: finding.description,
      },
    });
  }

  const providerResultEntities: ProviderResultEntity[] = report.providerResults.map(
    (p) => ({
      id: `pr-${scanId}-${p.id}`,
      scanJobId: scanId,
      providerId: p.id,
      provider: p.name,
      status: p.status,
      detected: p.status === 'detected',
      threatTypes: p.threatTypes?.length
        ? p.threatTypes
        : p.status === 'detected'
          ? [p.detailLabel]
          : [],
      checkedAt: p.checkedAt,
      detailLabel: p.detailLabel,
      summary: p.summary,
      errorCode:
        p.status === 'connection_error' ||
        p.status === 'unavailable' ||
        p.status === 'unauthorized'
          ? p.providerStatusCode ?? p.status.toUpperCase()
          : null,
    })
  );

  const browserFindings: BrowserFindingEntity[] = browserOutput?.observation.executed
    ? [
        {
          id: `bf-${scanId}-sandbox`,
          scanJobId: scanId,
          category: 'playwright_sandbox_observation',
          description: browserOutput.observation.statusNote,
          evidenceReference: browserOutput.observation.finalUrl ?? redactedUrl,
          severity:
            browserOutput.observation.downloadAttemptsBlocked > 0 ||
            browserOutput.observation.forms.some((f) => f.isExternalAction)
              ? 'high'
              : browserOutput.observation.forms.some((f) => f.hasOtpField)
                ? 'medium'
                : 'info',
        },
      ]
    : [];

  const aiFindings: AIFindingEntity[] = (report.aiAnalysis.aiFindings ?? []).map((af) => ({
    id: af.id,
    scanJobId: scanId,
    model: 'gemini',
    modelVersion: report.aiAnalysis.modelUsed ?? 'gemini-3.5-flash-lite',
    category: af.category,
    severity: af.severity,
    confidence: af.confidence,
    description: af.description,
    evidenceIds: af.evidenceIds,
  }));

  const artifacts: ScanArtifactEntity[] = [];
  if (report.aiAnalysis.screenshotPreview.realScreenshotUrl) {
    artifacts.push({
      id: `art-${scanId}-shot`,
      scanJobId: scanId,
      artifactType: 'viewport_screenshot',
      storageKey: report.aiAnalysis.screenshotPreview.realScreenshotUrl,
      createdAt: nowIso,
      expiresAt,
    });
  }

  const hasProviderFailures = report.providerResults.some(
    (p) =>
      p.status === 'connection_error' ||
      p.status === 'unavailable' ||
      p.status === 'unauthorized'
  );
  const aiRequestedButFailed =
    process.env.AI_ENABLED?.trim().toLowerCase() === 'true' &&
    report.aiAnalysis.mode !== 'gemini_ai';
  const browserRequestedButFailed =
    process.env.BROWSER_SCAN_ENABLED?.trim().toLowerCase() === 'true' &&
    !browserOutput?.observation.executed &&
    browserOutput?.observation.sandboxStatus !== 'SKIPPED_MALICIOUS';

  const finalStatus: ScanJobStatus =
    (!forensicsBundle.httpInspection.reachable && !browserOutput?.observation.executed) ||
    hasProviderFailures ||
    aiRequestedButFailed ||
    browserRequestedButFailed
      ? 'PARTIAL'
      : 'COMPLETED';

  events.push({
    seq: 9,
    status: finalStatus,
    progressPercent: 100,
    message:
      finalStatus === 'PARTIAL'
        ? 'Hoàn tất tổng hợp & lưu Firestore (một số nguồn hoặc mô-đun không khả dụng đã được gắn nhãn tách biệt).'
        : 'Hoàn tất toàn bộ 8 bước kiểm tra chuyên sâu và lưu báo cáo thống nhất lên Cloud Firestore.',
    timestamp: nowIso,
  });

  report.timeline = [
    ...events.map((ev) => ({
      id: `job-step-${ev.seq}`,
      timestamp: ev.timestamp,
      title: `[${ev.status}] ${ev.message}`,
      description: ev.preliminaryWarning ?? `Tiến độ quy trình quét: ${ev.progressPercent}%`,
      category: 'scan' as const,
    })),
    ...report.timeline.filter((t) => t.id !== 'tl-scan-now'),
  ];

  const bundle: ScanJobBundle = {
    job: {
      id: scanId,
      userId: null,
      urlFingerprint: hashUrlFingerprint(exactUrl),
      redactedUrl,
      normalizedUrl: redactedUrl,
      domain: registrableDomain,
      status: finalStatus,
      createdAt,
      updatedAt: nowIso,
      startedAt: createdAt,
      completedAt: nowIso,
      errorCode: null,
      errorMessage: null,
      consentToSubmitUrlToThirdParties: safeThirdPartyConsent,
    },
    events,
    result: {
      id: `res-${scanId}`,
      scanJobId: scanId,
      verdict: mapRiskLevelToVerdict(report.verdict.riskLevel),
      riskScore: report.verdict.riskScore,
      confidence: report.verdict.confidence,
      coverage: report.verdict.dataCoverage,
      summary: report.verdict.summary,
      generatedAt: nowIso,
      scoringVersion: '2.0.0-deep-gemini35',
    },
    evidences,
    providerResults: providerResultEntities,
    browserFindings,
    aiFindings,
    artifacts,
    report,
  };

  await Promise.all([
    saveProviderResults(scanId, providerResultEntities),
    saveEvidence(scanId, evidences),
    completeScan(bundle),
  ]);

  return { ok: true, bundle, deduplicated: false };
}
