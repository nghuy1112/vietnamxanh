import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

async function postJson(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function getJson(path) {
  const res = await fetch(`${BASE_URL}${path}`);
  const data = await res.json();
  return { status: res.status, data };
}

async function runTests() {
  console.log('=== VERIFY LIVE APIs, SSRF SECURITY, FIRESTORE, BROWSER SANDBOX & GEMINI AI ===');

  // 1. Check providers status & runtime flags
  const providersRes = await getJson('/api/v1/providers/status');
  assert.equal(providersRes.status, 200, 'GET /api/v1/providers/status should return 200');
  assert.ok(providersRes.data.firebase, 'firebase status metadata must be returned');
  assert.equal(providersRes.data.firebase.mode, 'connected_cloud', 'Cloud Firestore must be active');
  assert.equal(providersRes.data.runtimeLimits.aiEnabled, true, 'AI_ENABLED should be true');
  assert.equal(providersRes.data.runtimeLimits.browserScanEnabled, true, 'BROWSER_SCAN_ENABLED should be true');

  const providerIds = new Set(providersRes.data.providers.map((p) => p.providerId));
  assert.ok(providerIds.has('google-safe-browsing'), 'Must include google-safe-browsing');
  assert.ok(providerIds.has('phishtank'), 'Must include phishtank');
  assert.ok(providerIds.has('urlhaus'), 'Must include urlhaus');
  assert.ok(providerIds.has('virustotal'), 'Must include virustotal');
  assert.ok(providerIds.has('urlscan'), 'Must include urlscan');
  console.log(
    `[PASS] Providers (${providersRes.data.providers.length}) & Live Cloud Firestore verified.`
  );

  // 2. Check SSRF & Forbidden protocol/port rejections (MUST BE BLOCKED)
  const blockedTargets = [
    { url: 'http://127.0.0.1/admin', expectedCode: 'BLOCKED_PRIVATE_TARGET' },
    { url: 'http://localhost:3000/test', expectedCode: 'BLOCKED_PRIVATE_TARGET' },
    { url: 'http://10.0.0.5/internal', expectedCode: 'BLOCKED_PRIVATE_TARGET' },
    { url: 'http://192.168.1.1/', expectedCode: 'BLOCKED_PRIVATE_TARGET' },
    { url: 'http://169.254.169.254/latest/meta-data/', expectedCode: 'BLOCKED_PRIVATE_TARGET' },
    { url: 'http://[::1]/', expectedCode: 'BLOCKED_PRIVATE_TARGET' },
    { url: 'ftp://example.com/file', expectedCode: 'FORBIDDEN_PROTOCOL' },
    { url: 'javascript:alert(1)', expectedCode: 'FORBIDDEN_PROTOCOL' },
    { url: 'https://example.com:22/', expectedCode: 'FORBIDDEN_PORT' },
  ];

  for (const item of blockedTargets) {
    const res = await postJson('/api/v1/scans', { url: item.url });
    assert.equal(res.status, 403, `Expected 403 for ${item.url}, got ${res.status}`);
    assert.equal(res.data.status, 'BLOCKED', `Expected status BLOCKED for ${item.url}`);
    assert.equal(res.data.errorCode, item.expectedCode);
    assert.ok(res.data.scanId);
  }
  console.log(`[PASS] URL Security Gateway blocked all ${blockedTargets.length} unsafe/SSRF targets.`);

  // 3. Real live public scan (Example.com with token redaction) -> Tests Real APIs + Browser Sandbox + Gemini AI + Firestore
  const targetUrl = 'https://example.com/?token=supersecret123&otp=999999';
  const scanRes = await postJson('/api/v1/scans', {
    url: targetUrl,
    forceRescan: true,
    consentToSubmitUrlToThirdParties: false,
  });
  assert.equal(scanRes.status, 201, `Expected 201 for valid URL, got ${scanRes.status}: ${scanRes.data.error}`);
  const scanId = scanRes.data.scanId;
  const report = scanRes.data.report;
  assert.ok(scanId && report, 'scanId and report must be returned');
  assert.equal(scanRes.data.job.inputUrlEncrypted, undefined);
  assert.match(scanRes.data.job.urlFingerprint, /^[a-f0-9]{64}$/);
  assert.ok(!scanRes.data.job.redactedUrl.includes('supersecret123'));

  // Verify real configured providers succeeded
  const byId = new Map(report.providerResults.map((p) => [p.id, p]));
  assert.equal(byId.get('google-safe-browsing')?.status, 'clean', 'Safe Browsing should succeed cleanly on example.com');
  assert.equal(byId.get('urlhaus')?.status, 'clean', 'URLhaus should succeed cleanly on example.com');
  assert.ok(['clean', 'unchecked'].includes(byId.get('virustotal')?.status), 'VirusTotal should return clean or unchecked');
  assert.ok(
    ['clean', 'detected'].includes(byId.get('phishtank')?.status),
    `PhishTank keyless/feed expected clean/detected, got ${byId.get('phishtank')?.status}`
  );

  // Verify Playwright Browser Sandbox & Screenshot Artifact
  assert.equal(report.aiAnalysis.browserObservation?.executed, true, 'Browser Sandbox should execute on https://example.com/');
  const shotUrl = report.aiAnalysis.screenshotPreview.realScreenshotUrl;
  assert.ok(shotUrl && shotUrl.includes('/screenshot'), `Expected Browser screenshot route, got ${shotUrl}`);
  const shotRes = await fetch(`${BASE_URL}${shotUrl}`);
  assert.equal(shotRes.status, 200, 'Screenshot artifact endpoint must return HTTP 200');
  assert.ok(shotRes.headers.get('content-type')?.includes('image/jpeg'), 'Screenshot must be JPEG');

  // Verify Gemini 3.5 AI analyzed real page + screenshot
  assert.equal(report.aiAnalysis.mode, 'gemini_ai', 'Expected live Gemini AI mode');
  assert.ok(report.verdict.riskLevel === 'low' || report.verdict.riskLevel === 'caution', `Expected low/caution for example.com, got ${report.verdict.riskLevel}`);

  console.log(`[PASS] Live deep scan succeeded (${scanId} -> ${scanRes.data.status}, model=${report.aiAnalysis.modelUsed}, score=${report.verdict.riskScore}).`);

  // 4. Verify Firestore persistence endpoints: job, status, evidence, report, SSE events
  const [jobRes, statusRes, evRes, repRes, sseRes] = await Promise.all([
    getJson(`/api/v1/scans/${scanId}`),
    getJson(`/api/v1/scans/${scanId}/status`),
    getJson(`/api/v1/scans/${scanId}/evidence`),
    getJson(`/api/v1/scans/${scanId}/report`),
    fetch(`${BASE_URL}/api/v1/scans/${scanId}/events`),
  ]);
  assert.equal(jobRes.status, 200);
  assert.equal(statusRes.status, 200);
  assert.ok(statusRes.data.steps.length >= 6);
  assert.equal(evRes.status, 200);
  assert.ok(evRes.data.evidences.length > 0);
  assert.equal(repRes.status, 200);
  assert.equal(sseRes.status, 200);
  const sseText = await sseRes.text();
  assert.ok(sseText.includes('event: scan_step') && sseText.includes('event: complete'));
  console.log('[PASS] All Firestore-backed /api/v1/scans/:id/* endpoints passed.');

  // 5. Verify Unified UI Page & Stats
  const uiRes = await fetch(`${BASE_URL}/scan/results/${scanId}`);
  assert.equal(uiRes.status, 200);
  const html = await uiRes.text();
  assert.ok(html.includes('PHÂN TÍCH WEBSITE THỐNG NHẤT'));
  assert.ok(html.includes('Gemini AI Live'));
  console.log('[PASS] Unified Frontend Report UI verified.');

  console.log('ALL LIVE E2E API TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
