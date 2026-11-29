import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const TEST_PORT = 3018;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

async function runBrowserE2E() {
  console.log('=== PLAYWRIGHT UI END-TO-END TEST ON VIET NAM XANH ===');
  const exe = findBrowserExecutable();
  assert.ok(exe, 'Local Chrome/Edge executable must exist for UI E2E verification');

  const srv = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-p', String(TEST_PORT)],
    { stdio: 'pipe', env: { ...process.env } }
  );

  srv.stdout.on('data', (chunk) => process.stdout.write(`[next] ${chunk}`));
  srv.stderr.on('data', (chunk) => process.stderr.write(`[next-err] ${chunk}`));

  let browser = null;
  try {
    let ready = false;
    for (let i = 0; i < 45; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      try {
        const res = await fetch(`${BASE_URL}/api/v1/providers/status`);
        if (res.ok) {
          ready = true;
          break;
        }
      } catch {}
    }
    assert.ok(ready, `Next.js production server did not start on ${BASE_URL}`);

    // 1. Run API & Live Connector integration tests against running server
    await new Promise((resolve, reject) => {
      const apiTest = spawn(process.execPath, ['scripts/verify-phase-a.mjs'], {
        stdio: 'inherit',
        env: { ...process.env, TEST_BASE_URL: BASE_URL },
      });
      apiTest.on('exit', (code) =>
        code === 0 ? resolve() : reject(new Error(`verify-phase-a exited with ${code}`))
      );
    });

    // 2. Launch Playwright Desktop Browser Context to test UI flow end-to-end
    browser = await chromium.launch({
      executablePath: exe,
      headless: true,
      timeout: 15000,
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // Open Homepage
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 20000 });
    const h1Text = await page.locator('h1').first().innerText();
    assert.ok(h1Text.trim().length > 0, 'Homepage Hero H1 missing');

    // Verify zero tacky float-slow classes and check Three.js Hero Canvas presence (when WebGL is supported)
    const floatCount = await page.locator('.animate-float-slow').count();
    assert.equal(floatCount, 0, 'Legacy animate-float-slow class must not remain on Homepage');
    const heroCanvasCount = await page.locator('[data-testid="hero-three-canvas"]').count();
    console.log(`[INFO] Homepage Hero Three.js WebGL canvas count: ${heroCanvasCount}`);
    await page.mouse.move(420, 260);
    await page.mouse.move(680, 320);

    // Enter public URL into Hero SearchBar and submit
    const searchInput = page.locator('input[placeholder*="Nhập link"]').first();
    await searchInput.fill('https://vtv.vn/');
    await Promise.all([
      page.waitForURL(/\/scan\/results\/scan-/, { timeout: 45000 }),
      (async () => {
        await page.locator('button[aria-label="Thực hiện kiểm tra"]').first().click();
        await page.waitForSelector('[data-testid="three-scan-loader"]', { timeout: 6000 }).catch(() => null);
      })(),
    ]);

    const resultUrl = page.url();
    console.log(`[PASS] Browser navigated from Homepage Search to Report UI: ${resultUrl}`);

    // Verify Report UI content
    await page.waitForLoadState('networkidle', { timeout: 15000 });
    const bodyText = await page.locator('body').innerText();
    assert.ok(bodyText.includes('PHÂN TÍCH WEBSITE THỐNG NHẤT'), 'Unified report header missing');
    assert.ok(!bodyText.includes('Phân tích tiêu chuẩn'), 'Legacy split tab text must not appear');
    assert.ok(!bodyText.includes('Độ tin cậy bằng chứng (Evidence Confidence)'), 'Confusing legacy Evidence Confidence label must not appear');
    assert.ok(bodyText.includes('Đánh giá Tổng hợp (Tiêu chuẩn + AI)'), 'Unified summary badge label missing');
    assert.ok(bodyText.includes('vtv.vn'), 'Target domain missing in report');
    assert.ok(bodyText.includes('Google Safe Browsing'), 'Safe Browsing provider missing');
    assert.ok(bodyText.includes('PhishTank'), 'PhishTank provider missing');

    // Verify Playwright Browser Sandbox screenshot rendered cleanly in browser
    const screenshotImgs = page.locator('img[alt*="Ảnh chụp"]');
    const imgCount = await screenshotImgs.count();
    assert.ok(imgCount >= 1, 'Expected real screenshot <img> element on results page');
    const naturalWidth = await screenshotImgs.first().evaluate((el) => el.naturalWidth);
    assert.ok(naturalWidth > 100, `Expected loaded screenshot naturalWidth > 100, got ${naturalWidth}`);
    console.log(`[PASS] Real Browser Sandbox screenshot rendered cleanly in UI (width=${naturalWidth}px).`);

    // Verify In-UI Live Website Preview tab switch
    await page.getByRole('button', { name: 'Trải nghiệm Trực tiếp' }).click();
    const iframeVisible = await page.locator('iframe[title*="Khung tương tác cô lập"]').isVisible();
    assert.ok(iframeVisible, 'Expected sandboxed live preview iframe for safe site');
    console.log('[PASS] In-UI Live Website Preview sandbox iframe verified.');

    // Verify User Feedback Submission Flow (Email + Reason Dropdown + Detail Text)
    await page.locator('#feedback-email').fill('kiemthu.congchung@example.com');
    await page.locator('#feedback-reason').selectOption('other_reason');
    await page.locator('#feedback-detail').fill('Xác nhận tên miền báo chí chính thống hoạt động ổn định và hiển thị đúng kết quả.');
    await page.getByRole('button', { name: /Gửi đánh giá/i }).click();
    await page.waitForSelector('text=Đã ghi nhận đánh giá', { timeout: 10000 });
    const maskedEmailVisible = await page.locator('#section-user-feedback').innerText();
    assert.ok(maskedEmailVisible.includes('ki***g@example.com'), 'Public user feedback must display masked email only');
    assert.ok(!maskedEmailVisible.includes('kiemthu.congchung@example.com'), 'Raw email must never be exposed in UI');
    console.log('[PASS] User Feedback form saved and masked email verified in UI.');

    // Verify no secret leakage in rendered HTML
    const html = await page.content();
    assert.ok(!html.includes('AIzaSy'), 'Must NEVER expose Google API key prefix in frontend HTML');
    assert.ok(!html.includes('BEGIN PRIVATE KEY'), 'Must NEVER expose Firebase private key in frontend HTML');

    // Verify Mobile Viewport Responsiveness (no horizontal overflow)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 4;
    });
    assert.equal(hasOverflow, false, 'Mobile report page has horizontal overflow');
    console.log('[PASS] Desktop (1280x800) & Mobile (390x844) layout responsiveness verified.');

    assert.equal(pageErrors.length, 0, `Page JS errors observed: ${pageErrors.join('; ')}`);
    assert.equal(consoleErrors.length, 0, `Console errors observed: ${consoleErrors.join('; ')}`);
    console.log('[PASS] Zero console errors and zero uncaught page errors!');
    console.log('ALL PLAYWRIGHT UI END-TO-END TESTS PASSED!');
  } finally {
    if (browser) {
      await Promise.race([
        browser.close().catch(() => undefined),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    }
    srv.kill('SIGTERM');
  }
}

runBrowserE2E()
  .then(() => setTimeout(() => process.exit(0), 200))
  .catch((err) => {
    console.error('BROWSER E2E TEST FAILED:', err);
    setTimeout(() => process.exit(1), 200);
  });
