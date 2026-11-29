import { lookup } from 'node:dns/promises';
import { existsSync } from 'node:fs';
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright-core';
import {
  BrowserFormObservation,
  BrowserObservationData,
  RedirectHop,
} from '@/types/scan';
import {
  SECURITY_SCAN_LIMITS,
  isPrivateOrReservedIp,
  validateAndSecureUrl,
} from './url-security-gateway';

const ARTIFACTS_DIR = path.join(process.cwd(), '.data', 'artifacts');
const MAX_CONCURRENT_BROWSERS = 2;
const MAX_REQUESTS_PER_SCAN = 70;
const ARTIFACT_MAX_AGE_MS = 2 * 60 * 60 * 1000; // 2 gio

type LaunchedBrowser = Awaited<ReturnType<typeof chromium.launch>>;

let activeBrowserScans = 0;
let publicBrowserPromise: Promise<LaunchedBrowser> | null = null;
let fixtureBrowserPromise: Promise<LaunchedBrowser> | null = null;

async function getOrLaunchSandboxBrowser(
  executablePath: string,
  isFixtureMode: boolean
): Promise<LaunchedBrowser> {
  const existingPromise = isFixtureMode ? fixtureBrowserPromise : publicBrowserPromise;
  if (existingPromise) {
    try {
      const existing = await existingPromise;
      if (existing.isConnected()) {
        return existing;
      }
    } catch {
      // Relaunch cleanly below
    }
  }

  const launchArgs = [
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--disable-default-apps',
    '--mute-audio',
    '--no-first-run',
  ];
  if (!isFixtureMode) {
    launchArgs.push(
      '--host-resolver-rules=MAP metadata.google.internal 0.0.0.0, MAP *.internal 0.0.0.0, MAP *.local 0.0.0.0'
    );
  }

  const launching = chromium
    .launch({
      executablePath,
      headless: true,
      timeout: 15000,
      args: launchArgs,
    })
    .then((b) => {
      b.on('disconnected', () => {
        if (isFixtureMode) fixtureBrowserPromise = null;
        else publicBrowserPromise = null;
      });
      return b;
    });

  if (isFixtureMode) {
    fixtureBrowserPromise = launching;
  } else {
    publicBrowserPromise = launching;
  }
  return launching;
}

export async function closeSandboxBrowserPool(): Promise<void> {
  const promises = [publicBrowserPromise, fixtureBrowserPromise];
  publicBrowserPromise = null;
  fixtureBrowserPromise = null;
  await Promise.all(
    promises.map(async (p) => {
      if (!p) return;
      try {
        const b = await p;
        await Promise.race([
          b.close().catch(() => undefined),
          new Promise<void>((r) => setTimeout(r, 1500)),
        ]);
      } catch {
        // Ignore teardown error
      }
    })
  );
}

function resolveLocalBrowserExecutable(): {
  executablePath: string;
  label: string;
} | null {
  const custom = process.env.CHROME_EXECUTABLE_PATH?.trim();
  if (custom && existsSync(custom)) {
    return { executablePath: custom, label: 'Custom Chromium' };
  }

  const candidates = [
    {
      path: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      label: 'Google Chrome (Playwright Isolated)',
    },
    {
      path: 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      label: 'Google Chrome x86 (Playwright Isolated)',
    },
    {
      path: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      label: 'Microsoft Edge (Playwright Isolated)',
    },
    {
      path: 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      label: 'Microsoft Edge x64 (Playwright Isolated)',
    },
    { path: '/usr/bin/chromium', label: 'Linux Chromium (Playwright Isolated)' },
    { path: '/usr/bin/chromium-browser', label: 'Linux Chromium (Playwright Isolated)' },
    { path: '/usr/bin/google-chrome', label: 'Linux Chrome (Playwright Isolated)' },
  ];

  for (const c of candidates) {
    if (existsSync(c.path)) {
      return { executablePath: c.path, label: c.label };
    }
  }
  return null;
}

export function isBrowserScannerAvailable(): {
  enabled: boolean;
  executableFound: boolean;
  engineLabel: string;
} {
  const enabled = process.env.BROWSER_SCAN_ENABLED?.trim().toLowerCase() === 'true';
  const exe = resolveLocalBrowserExecutable();
  return {
    enabled,
    executableFound: Boolean(exe),
    engineLabel: exe?.label ?? 'Không tìm thấy Chromium/Chrome cục bộ',
  };
}

async function cleanupOldArtifacts(): Promise<void> {
  try {
    await mkdir(ARTIFACTS_DIR, { recursive: true });
    const files = await readdir(ARTIFACTS_DIR);
    const now = Date.now();
    await Promise.all(
      files.map(async (f) => {
        if (!f.endsWith('.jpg')) return;
        const full = path.join(ARTIFACTS_DIR, f);
        const st = await stat(full);
        if (now - st.mtimeMs > ARTIFACT_MAX_AGE_MS) {
          await unlink(full).catch(() => undefined);
        }
      })
    );
  } catch {
    // Khong lam ngung quy trinh neu don dep artifact that bai
  }
}

function classifyForm(textAndAttrs: string): BrowserFormObservation['classification'] {
  const lower = textAndAttrs.toLowerCase();
  if (/(otp|mã xác thực|ma xac thuc|verification code|2fa|pin code)/i.test(lower)) {
    return 'otp_form';
  }
  if (/(cvv|cvc|card.?number|số thẻ|so the|expir|visa|mastercard)/i.test(lower)) {
    return 'card_collection_form';
  }
  if (/(chuyển khoản|chuyen khoan|transfer|thanh toán|thanh toan|bank|stk|số tài khoản)/i.test(lower)) {
    return 'payment_transfer_form';
  }
  if (/(password|matkhau|mật khẩu|đăng nhập|dang nhap|login|signin)/i.test(lower)) {
    return 'login_form';
  }
  if (/(cccd|cmnd|họ tên|ho ten|địa chỉ|dia chi|phone|số điện thoại|email|ssn)/i.test(lower)) {
    return 'personal_info_form';
  }
  return 'search_or_other';
}

function redactPotentialSecretsInUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.username || parsed.password) {
      parsed.username = '';
      parsed.password = '';
    }
    const sensitive = ['token', 'secret', 'password', 'pwd', 'otp', 'pin', 'session', 'jwt', 'key', 'code'];
    for (const [k] of parsed.searchParams.entries()) {
      const lk = k.toLowerCase();
      if (sensitive.some((s) => lk.includes(s))) {
        parsed.searchParams.set(k, '[REDACTED]');
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl.slice(0, 200);
  }
}

export interface BrowserSandboxScanOptions {
  scanId: string;
  targetUrl: string;
  registrableDomain: string;
  hasConfirmedMalwareSignal?: boolean;
  /**
   * Chi su dung trong moi truong kiem thu noi bo de quet fixture HTTP do du an so huu.
   * API cong khai KHONG BAO GIO duoc truyen tham so nay.
   */
  allowedFixtureOrigin?: string;
}

export interface BrowserSandboxScanOutput {
  observation: BrowserObservationData;
  screenshotBuffer: Buffer | null;
}

function makeSkippedOrDisabledResult(
  status: BrowserObservationData['sandboxStatus'],
  note: string,
  engineLabel: string
): BrowserSandboxScanOutput {
  return {
    observation: {
      executed: false,
      sandboxStatus: status,
      statusNote: note,
      engineLabel,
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
  };
}

export async function runBrowserSandboxScan(
  options: BrowserSandboxScanOptions
): Promise<BrowserSandboxScanOutput> {
  const {
    scanId,
    targetUrl,
    registrableDomain,
    hasConfirmedMalwareSignal = false,
    allowedFixtureOrigin,
  } = options;

  const availability = isBrowserScannerAvailable();
  if (!availability.enabled) {
    return makeSkippedOrDisabledResult(
      'DISABLED',
      'BROWSER_SCAN_UNAVAILABLE: BROWSER_SCAN_ENABLED chưa được bật trong cấu hình môi trường.',
      availability.engineLabel
    );
  }

  const exe = resolveLocalBrowserExecutable();
  if (!exe) {
    return makeSkippedOrDisabledResult(
      'DISABLED',
      'BROWSER_SCAN_UNAVAILABLE: Không tìm thấy trình duyệt Chromium/Chrome/Edge cục bộ cho Playwright.',
      availability.engineLabel
    );
  }

  if (hasConfirmedMalwareSignal) {
    return makeSkippedOrDisabledResult(
      'SKIPPED_MALICIOUS',
      'Website bị nguồn Threat Intelligence xác nhận chứa mã độc; hệ thống bỏ qua mở trình duyệt tương tác để đảm bảo an toàn.',
      exe.label
    );
  }

  // Kiem tra lai URL voi Security Gateway truoc khi mo trinh duyet (tru fixture noi bo da chi dinh ro)
  let isAllowedFixtureTarget = false;
  if (allowedFixtureOrigin) {
    try {
      const targetParsed = new URL(targetUrl);
      const fixtureParsed = new URL(allowedFixtureOrigin);
      isAllowedFixtureTarget =
        targetParsed.origin === fixtureParsed.origin &&
        (fixtureParsed.hostname === '127.0.0.1' || fixtureParsed.hostname === 'localhost');
    } catch {
      isAllowedFixtureTarget = false;
    }
  }

  if (!isAllowedFixtureTarget) {
    const precheck = await validateAndSecureUrl(targetUrl);
    if (!precheck.ok) {
      return makeSkippedOrDisabledResult(
        'ERROR',
        `Từ chối mở trình duyệt: ${precheck.error}`,
        exe.label
      );
    }
  }

  if (activeBrowserScans >= MAX_CONCURRENT_BROWSERS) {
    return makeSkippedOrDisabledResult(
      'ERROR',
      'BROWSER_SCAN_UNAVAILABLE: Máy chủ đang đạt giới hạn phiên trình duyệt đồng thời.',
      exe.label
    );
  }

  activeBrowserScans++;
  let context: Awaited<ReturnType<LaunchedBrowser['newContext']>> | null = null;
  const hostResolutionCache = new Map<string, boolean>(); // hostname -> true if safe public

  const isHostnameAllowedForNetwork = async (urlStr: string): Promise<boolean> => {
    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch {
      return false;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    if (allowedFixtureOrigin && parsed.origin === new URL(allowedFixtureOrigin).origin) {
      return true;
    }

    if (!SECURITY_SCAN_LIMITS.allowedPorts.has(parsed.port)) {
      return false;
    }

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return false;

    if (
      host === 'localhost' ||
      host === 'metadata' ||
      host.includes('metadata.google') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return false;
    }

    if (net.isIP(host) !== 0) {
      return !isPrivateOrReservedIp(host);
    }

    if (hostResolutionCache.has(host)) {
      return hostResolutionCache.get(host) ?? false;
    }

    try {
      const records = await Promise.race([
        lookup(host, { all: true }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), 2500)),
      ]);
      const allSafe =
        records.length > 0 && records.every((r) => !isPrivateOrReservedIp(r.address));
      hostResolutionCache.set(host, allSafe);
      return allSafe;
    } catch {
      hostResolutionCache.set(host, false);
      return false;
    }
  };

  try {
    const browser = await getOrLaunchSandboxBrowser(
      exe.executablePath,
      Boolean(allowedFixtureOrigin)
    );

    context = await browser.newContext({
      acceptDownloads: false,
      serviceWorkers: 'block',
      permissions: [],
      ignoreHTTPSErrors: true,
      viewport: { width: 960, height: 600 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) VietNamXanh-SafeScanner/1.0 Chrome/126.0.0.0 Safari/537.36',
    });

    const connectedDomains = new Set<string>();
    const externalScriptDomains = new Set<string>();
    const redirectChain: RedirectHop[] = [];
    let totalRequests = 0;
    let thirdPartyRequestCount = 0;
    let downloadAttemptsBlocked = 0;
    let networkErrorsCount = 0;
    let blockedInternalRequests = 0;

    await context.route('**/*', async (route) => {
      const req = route.request();
      const reqUrl = req.url();
      totalRequests++;

      if (totalRequests > MAX_REQUESTS_PER_SCAN) {
        await route.abort('blockedbyclient');
        return;
      }

      const safe = await isHostnameAllowedForNetwork(reqUrl);
      if (!safe) {
        blockedInternalRequests++;
        await route.abort('blockedbyclient');
        return;
      }

      try {
        const u = new URL(reqUrl);
        const host = u.hostname.replace(/^www\./, '').toLowerCase();
        connectedDomains.add(host);
        if (
          host !== registrableDomain &&
          !host.endsWith(`.${registrableDomain}`)
        ) {
          thirdPartyRequestCount++;
          if (req.resourceType() === 'script') {
            externalScriptDomains.add(host);
          }
        }
      } catch {
        // Bo qua URL khong phan tich duoc
      }

      await route.continue();
    });

    const page = await context.newPage();
    page.setDefaultTimeout(9000);

    page.on('download', async (download) => {
      downloadAttemptsBlocked++;
      await download.cancel().catch(() => undefined);
    });

    page.on('requestfailed', () => {
      networkErrorsCount++;
    });

    page.on('response', (res) => {
      try {
        if (res.request().isNavigationRequest()) {
          const status = res.status();
          redirectChain.push({
            step: redirectChain.length + 1,
            url: redactPotentialSecretsInUrl(res.url()),
            statusCode: status,
          });
        }
      } catch {
        // Bo qua loi ghi redirect
      }
    });

    await page.goto(targetUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 11000,
    });
    await page.waitForTimeout(700);

    const safeInteractions: BrowserObservationData['safeInteractions'] = [];

    // Safe read-only interaction 1: Scroll to observe lazy content & overlays
    const preScrollTextLen = await page.evaluate(
      () => (document.body?.innerText || '').trim().length
    );
    await page.evaluate(() => window.scrollBy(0, 650));
    await page.waitForTimeout(350);
    const postScrollTextLen = await page.evaluate(
      () => (document.body?.innerText || '').trim().length
    );
    safeInteractions.push({
      action: 'Cuộn trang chỉ đọc (Read-only Scroll)',
      outcome:
        postScrollTextLen > preScrollTextLen
          ? `Trang nạp thêm ${postScrollTextLen - preScrollTextLen} ký tự nội dung khi cuộn.`
          : 'Không có thay đổi văn bản bất thường sau khi cuộn.',
      safeNote: 'Không điền biểu mẫu, không cấp quyền vị trí/camera.',
    });

    // Safe read-only interaction 2: Open safe <details> / [aria-expanded="false"] / [role="tab"] controls
    const interactedOutcomes = await page.evaluate(() => {
      const dangerousRe =
        /(submit|pay|thanh\s*toán|chuyển|transfer|confirm|xác\s*nhận|download|tải\s*về|tải\s*app|buy|mua|register|đăng\s*ký|login|đăng\s*nhập|send|gửi)/i;
      const beforeTextLen = (document.body?.innerText || '').trim().length;
      const beforeForms = document.querySelectorAll('form').length;
      const logs: string[] = [];

      const candidates = Array.from(
        document.querySelectorAll(
          'details > summary, [aria-expanded="false"], [role="tab"]'
        )
      );

      let clicked = 0;
      for (const el of candidates) {
        if (clicked >= 2) break;
        if (!(el instanceof HTMLElement)) continue;
        if (el.closest('form')) continue;
        const label = (el.innerText || el.getAttribute('aria-label') || '').trim();
        if (!label || dangerousRe.test(label)) continue;
        if (el.tagName === 'A') {
          const href = el.getAttribute('href') || '';
          if (href && !href.startsWith('#')) continue;
        }
        el.click();
        clicked++;
        logs.push(label.slice(0, 48));
      }

      const afterTextLen = (document.body?.innerText || '').trim().length;
      const afterForms = document.querySelectorAll('form').length;
      return {
        clickedLabels: logs,
        deltaChars: afterTextLen - beforeTextLen,
        newFormsAppeared: Math.max(0, afterForms - beforeForms),
      };
    });

    if (interactedOutcomes.clickedLabels.length > 0) {
      await page.waitForTimeout(300);
      safeInteractions.push({
        action: `Mở thành phần điều hướng an toàn (${interactedOutcomes.clickedLabels.join(', ')})`,
        outcome:
          interactedOutcomes.newFormsAppeared > 0
            ? `Xuất hiện thêm ${interactedOutcomes.newFormsAppeared} biểu mẫu mới và ${Math.max(0, interactedOutcomes.deltaChars)} ký tự sau tương tác.`
            : `Hiển thị thêm ${Math.max(0, interactedOutcomes.deltaChars)} ký tự nội dung động.`,
        safeNote: 'Chỉ kích hoạt menu/tab/accordion không thuộc form và không chuyển trang.',
      });
    }

    // Read DOM, forms, headings, navigation & links cleanly after safe interaction
    const domSnapshot = await page.evaluate((baseDomain: string) => {
      const title = (document.title || '').trim().slice(0, 200) || null;
      const metaDesc =
        document
          .querySelector('meta[name="description"]')
          ?.getAttribute('content')
          ?.trim()
          .slice(0, 300) || null;

      const headings = Array.from(document.querySelectorAll('h1, h2'))
        .map((h) => (h.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .slice(0, 10);

      const navigationLabels = Array.from(
        document.querySelectorAll('nav a, header a, nav button')
      )
        .map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim())
        .filter((t) => t.length > 1 && t.length <= 45)
        .slice(0, 12);

      const visibleTextPreview = (document.body?.innerText || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 2500);

      const pageHostname = window.location.hostname.replace(/^www\./, '').toLowerCase();

      const forms = Array.from(document.querySelectorAll('form')).map((form, idx) => {
        const actionAttr = form.getAttribute('action')?.trim() || null;
        let resolvedAction: string | null = null;
        let actionDomain: string | null = null;
        let isExternalAction = false;
        if (actionAttr) {
          try {
            const abs = new URL(actionAttr, window.location.href);
            resolvedAction = abs.origin + abs.pathname;
            actionDomain = abs.hostname.replace(/^www\./, '').toLowerCase();
            const sameAsPageHost = actionDomain === pageHostname;
            const sameAsBaseDomain =
              actionDomain === baseDomain || actionDomain.endsWith(`.${baseDomain}`);
            isExternalAction = Boolean(actionDomain) && !sameAsPageHost && !sameAsBaseDomain;
          } catch {
            resolvedAction = actionAttr.slice(0, 100);
          }
        }

        const inputs = Array.from(form.querySelectorAll('input, select, textarea'));
        const inputTypes = inputs.map((inp) =>
          (inp.getAttribute('type') || inp.tagName.toLowerCase()).toLowerCase()
        );
        const rawDescriptor = inputs
          .map(
            (inp) =>
              `${inp.getAttribute('name') || ''} ${inp.getAttribute('id') || ''} ${inp.getAttribute('placeholder') || ''} ${inp.getAttribute('type') || ''}`
          )
          .join(' ')
          .concat(' ', (form.textContent || '').slice(0, 250));

        return {
          formIndex: idx + 1,
          actionUrl: resolvedAction,
          actionDomain,
          isExternalAction,
          method: (form.getAttribute('method') || 'GET').toUpperCase(),
          rawDescriptor,
          inputTypes: Array.from(new Set(inputTypes)).slice(0, 8),
          hasPasswordField: inputTypes.includes('password'),
          hasOtpField: /\b(otp|2fa|verification|pin|mã xác thực|ma xac thuc)\b/i.test(
            rawDescriptor
          ),
        };
      });

      const anchors = Array.from(document.querySelectorAll('a[href]'));
      let externalLinksCount = 0;
      for (const a of anchors) {
        const href = a.getAttribute('href') || '';
        if (/^https?:\/\//i.test(href)) {
          try {
            const h = new URL(href).hostname.replace(/^www\./, '').toLowerCase();
            if (h && h !== baseDomain && !h.endsWith(`.${baseDomain}`)) {
              externalLinksCount++;
            }
          } catch {
            // ignore
          }
        }
      }

      return {
        title,
        metaDescription: metaDesc,
        headings,
        navigationLabels: Array.from(new Set(navigationLabels)),
        visibleTextPreview,
        forms,
        externalLinksCount,
      };
    }, registrableDomain);

    const classifiedForms: BrowserFormObservation[] = domSnapshot.forms.map((f) => ({
      formIndex: f.formIndex,
      actionUrl: f.actionUrl,
      actionDomain: f.actionDomain,
      isExternalAction: f.isExternalAction,
      method: f.method,
      classification: classifyForm(f.rawDescriptor),
      inputTypes: f.inputTypes,
      hasPasswordField: f.hasPasswordField,
      hasOtpField: f.hasOtpField,
    }));

    const finalUrl = redactPotentialSecretsInUrl(page.url());

    // Capture viewport screenshot cleanly (never persisted as base64 in Firestore)
    const screenshotBuffer = await page.screenshot({
      type: 'jpeg',
      quality: 55,
      fullPage: false,
    });

    await cleanupOldArtifacts();
    const safeScanId = scanId.replace(/[^a-zA-Z0-9_-]/g, '');
    const artifactRelPath = `.data/artifacts/${safeScanId}.jpg`;
    const artifactFullPath = path.join(ARTIFACTS_DIR, `${safeScanId}.jpg`);
    await writeFile(artifactFullPath, screenshotBuffer);

    const statusNoteParts = [
      `Đã mở trang thực tế trong Browser Sandbox cô lập (${exe.label}).`,
    ];
    if (blockedInternalRequests > 0) {
      statusNoteParts.push(
        `Đã chặn ${blockedInternalRequests} yêu cầu tới dải mạng không hợp lệ/nội bộ.`
      );
    }
    if (downloadAttemptsBlocked > 0) {
      statusNoteParts.push(
        `Đã vô hiệu hóa và chặn ${downloadAttemptsBlocked} yêu cầu tải xuống tệp tin tự động.`
      );
    }

    return {
      observation: {
        executed: true,
        sandboxStatus: 'COMPLETED',
        statusNote: statusNoteParts.join(' '),
        engineLabel: exe.label,
        finalUrl,
        redirectChain,
        title: domSnapshot.title,
        metaDescription: domSnapshot.metaDescription,
        headings: domSnapshot.headings,
        navigationLabels: domSnapshot.navigationLabels,
        visibleTextPreview: domSnapshot.visibleTextPreview,
        forms: classifiedForms,
        externalLinksCount: domSnapshot.externalLinksCount,
        externalScriptDomains: Array.from(externalScriptDomains).slice(0, 12),
        connectedDomains: Array.from(connectedDomains).slice(0, 20),
        thirdPartyRequestCount,
        downloadAttemptsBlocked,
        networkErrorsCount,
        safeInteractions,
        screenshotArtifactPath: artifactRelPath,
        screenshotPublicUrl: `/api/v1/scans/${encodeURIComponent(safeScanId)}/screenshot`,
      },
      screenshotBuffer,
    };
  } catch (err) {
    return makeSkippedOrDisabledResult(
      'ERROR',
      `BROWSER_SCAN_UNAVAILABLE: Không thể hoàn tất mở trang trong Playwright Sandbox (${err instanceof Error ? err.message : 'Lỗi kết nối'}).`,
      exe.label
    );
  } finally {
    if (context) {
      await Promise.race([
        context.close().catch(() => undefined),
        new Promise<void>((r) => setTimeout(r, 2000)),
      ]);
    }
    activeBrowserScans = Math.max(0, activeBrowserScans - 1);
  }
}
