# DANH SÁCH CÔNG VIỆC VÀ TIẾN ĐỘ (TASKS) — VIỆT NAM XANH (DEEP SCANNER + GEMINI 3.5 AI)

Quy ước trạng thái: `TODO` | `IN PROGRESS` | `DONE` | `BLOCKED`
Nguyên tắc: Chỉ đánh dấu `DONE` sau khi đã viết code thực tế và kiểm tra nghiệm thu.

---

## GIAI ĐOẠN NÂNG CẤP DEEP WEBSITE SCANNER & GEMINI 3.5 AI (TASK 01 — TASK 18)

### TASK 01 — Audit
- **Mục tiêu**: Rà soát `package.json`, toàn bộ `src/`, kiến trúc Firestore, và kiểm tra sự tồn tại + khả năng hoạt động thực tế của các khóa API trong `.env.local` (tuyệt đối không lộ khóa).
- **Trạng thái**: `DONE` (Đã kiểm chứng Cloud Firestore, Google Safe Browsing v4, VirusTotal v3, URLhaus, Gemini 3.5 Flash-Lite, Chrome/Edge cục bộ; xác nhận thiếu `PHISHTANK_APP_KEY` và `URLSCAN_API_KEY`).

### TASK 02 — PhishTank Without Key
- **Mục tiêu**: Triển khai PhishTank hoạt động khi chưa có `PHISHTANK_APP_KEY` thông qua Verified Online Public Feed (`online-valid.json.gz` giải nén `.json` lưu chỉ mục cục bộ TTL 4 giờ, không đẩy hàng chục nghìn doc vào Firestore) + fallback Keyless CheckURL API có cooldown và cache.
- **File liên quan**: [phishtank-service.ts](src/lib/services/phishtank-service.ts)
- **Trạng thái**: `DONE` (Đã kiểm thử thực tế đạt `public_feed_verified -> clean`).

### TASK 03 — urlscan.io Without Key
- **Mục tiêu**: Triển khai Anonymous Search API của urlscan.io không cần `URLSCAN_API_KEY`, phân biệt rạch ròi `NO_DATA` với `NOT_DETECTED`, cache 5 phút, xử lý HTTP 401/403/404/429 (`Retry-After`)/5xx và bảo vệ quyền riêng tư khi URL có token.
- **File liên quan**: [threat-intel-service.ts](src/lib/services/threat-intel-service.ts)
- **Trạng thái**: `DONE`

### TASK 04 — Verify Existing Providers
- **Mục tiêu**: Kiểm chứng live API cho Google Safe Browsing v4, URLhaus, VirusTotal, OpenPhish, Cloudflare Security DNS (1.1.1.2), Quad9, crt.sh, RDAP, DNS, TLS và loại bỏ trùng lặp Google Safe Browsing + Web Risk trong cùng một lượt quét.
- **File liên quan**: [threat-intel-service.ts](src/lib/services/threat-intel-service.ts), [provider.ts](src/types/provider.ts)
- **Trạng thái**: `DONE`

### TASK 05 — Gemini Integration
- **Mục tiêu**: Tích hợp Google Gemini 3.5 (`gemini-3.5-flash-lite` với fallback tự động `gemini-3.5-flash` -> `gemini-3.1-flash-lite` -> `gemini-3-flash-preview` -> `gemini-3.8-flash` -> `gemini-4-hydrogen`), hỗ trợ đa phương thức Text + JPEG Screenshot, đầu ra JSON có cấu trúc, chống Prompt Injection (`<UNTRUSTED_WEBSITE_CONTENT>`) và kiểm tra hợp lệ `evidenceIds`.
- **File liên quan**: [gemini-analyzer.ts](src/lib/services/gemini-analyzer.ts), [route.ts](src/app/api/message/route.ts)
- **Trạng thái**: `DONE`

### TASK 06 — Browser Sandbox
- **Mục tiêu**: Xây dựng trình duyệt cô lập Playwright + Chromium (`acceptDownloads: false`, `serviceWorkers: 'block'`, `permissions: []`, `--host-resolver-rules` chặn metadata/internal DNS, kiểm tra DNS + IP riêng tư cho từng request trong `context.route`, đóng `BrowserContext` sau mỗi lượt quét). Không dùng `--no-sandbox` làm mặc định; tự động bỏ qua mở trang nếu có chỉ báo phát tán mã độc nghiêm trọng (`SKIPPED_MALICIOUS`).
- **File liên quan**: [browser-sandbox-scanner.ts](src/lib/services/browser-sandbox-scanner.ts)
- **Lưu ý môi trường**: Trên Windows local, tầng chặn mạng nội bộ sử dụng Pre-flight Gateway + Hop Validator + Playwright DNS/IP interceptor + Chromium `--host-resolver-rules`; khi triển khai container Linux cần kết hợp thêm firewall/NetworkPolicy egress ở tầng hạ tầng.
- **Trạng thái**: `DONE`

### TASK 07 — Website Reader
- **Mục tiêu**: Thu thập `title`, `metaDescription`, `h1`/`h2`, `navigationLabels`, `visibleText` đã che thông tin nhạy cảm, liên kết ngoài, script ngoài miền, phân loại biểu mẫu (`login_form`, `otp_form`, `payment_transfer_form`, `card_collection_form`, `personal_info_form`) ở chế độ chỉ đọc và chụp screenshot viewport.
- **File liên quan**: [browser-sandbox-scanner.ts](src/lib/services/browser-sandbox-scanner.ts), [route.ts](src/app/api/v1/scans/[id]/screenshot/route.ts)
- **Trạng thái**: `DONE`

### TASK 08 — Safe Interaction Analyzer
- **Mục tiêu**: Cuộn trang chỉ đọc và kích hoạt tối đa 2 thành phần không phá hoại ngoài `<form>` (`details > summary`, `[aria-expanded="false"]`, `[role="tab"]` đã lọc bỏ từ khóa thanh toán/tải xuống/gửi biểu mẫu) để phát hiện popup hoặc biểu mẫu ẩn xuất hiện sau tương tác. Tuyệt đối không gửi form, không điền OTP/mật khẩu.
- **File liên quan**: [browser-sandbox-scanner.ts](src/lib/services/browser-sandbox-scanner.ts)
- **Trạng thái**: `DONE`

### TASK 09 — Network & Redirect Analyzer
- **Mục tiêu**: Ghi nhận chuỗi chuyển hướng (`redirectChain`), chuyển hướng sang tên miền khác, các tên miền kết nối, script bên thứ ba, đếm và chặn download tự động (`downloadAttemptsBlocked`) và lỗi mạng.
- **File liên quan**: [browser-sandbox-scanner.ts](src/lib/services/browser-sandbox-scanner.ts), [forensics-service.ts](src/lib/services/forensics-service.ts)
- **Trạng thái**: `DONE`

### TASK 10 — AI Evidence Analysis
- **Mục tiêu**: Truyền đồng thời bằng chứng đã thu thập (Threat Intel, Forensics, Browser Forms, Redirects, Visible Text, Screenshot JPEG) cùng danh sách `AVAILABLE_EVIDENCE_IDS` sang Gemini để trả nhận định gắn chặt với bằng chứng có thật.
- **File liên quan**: [gemini-analyzer.ts](src/lib/services/gemini-analyzer.ts), [risk-engine.ts](src/lib/services/risk-engine.ts)
- **Trạng thái**: `DONE`

### TASK 11 — Unified Risk Engine
- **Mục tiêu**: Hợp nhất Threat Intelligence, Domain Forensics, Browser Findings và AI Findings vào một `RiskVerdict` duy nhất; tách `Risk Score`, `Risk Level`, `Evidence Confidence`, `Data Coverage`; trả `insufficient_data` và `riskScore: null` khi không thể kết nối và thiếu nguồn Threat Intel; ưu tiên tránh cảnh báo nhầm trên form đăng nhập hợp pháp.
- **File liên quan**: [risk-engine.ts](src/lib/services/risk-engine.ts)
- **Trạng thái**: `DONE`

### TASK 12 — Firestore Persistence
- **Mục tiêu**: Lưu toàn bộ `scans/{scanId}`, `scans/{scanId}/providers/{providerId}`, `scans/{scanId}/evidence/{evidenceId}`, `browserFindings`, `aiFindings`, `artifacts` (chỉ lưu đường dẫn URL `/api/v1/scans/[id]/screenshot`, không lưu chuỗi base64 vào Firestore) lên Cloud Firestore thật.
- **File liên quan**: [scan-repository.ts](src/lib/services/scan-repository.ts), [admin.ts](src/lib/firebase/admin.ts), [firestore.rules](firestore.rules)
- **Trạng thái**: `DONE`

### TASK 13 — Unified Results UI
- **Mục tiêu**: Cập nhật giao diện báo cáo thống nhất hiển thị ảnh chụp màn hình thật (Playwright Sandbox hoặc urlscan.io), `Evidence IDs` liên kết trên verdict/findings/AI findings, dữ liệu Browser Sandbox, và 6 nhãn trạng thái provider trung thực (`Detected`, `Not detected`, `No data`, `Not configured`, `Rate limited`, `Error`), không emoji.
- **File liên quan**: [scan-result-view.tsx](src/components/risk/scan-result-view.tsx), [threat-intel-list.tsx](src/components/risk/threat-intel-list.tsx), [ai-analysis-panel.tsx](src/components/risk/ai-analysis-panel.tsx), [risk-score-panel.tsx](src/components/risk/risk-score-panel.tsx)
- **Trạng thái**: `DONE`

### TASK 14 — Test Fixtures
- **Mục tiêu**: Xây dựng HTTP Fixture Server cục bộ cô lập gồm 8 kịch bản (Website hợp pháp thông tin, Form đăng nhập chuẩn, Phishing ngân hàng + OTP, Lừa đảo APK + đóng phí, Redirect nhiều bước, Prompt Injection, Tương tác động mở form OTP ẩn, và API Failure / Unreachable).
- **File liên quan**: [verify-deep-scanner.mjs](scripts/verify-deep-scanner.mjs)
- **Trạng thái**: `DONE`

### TASK 15 — End-to-End Testing
- **Mục tiêu**: Chạy `npm run typecheck`, `npm run lint`, `npm run build` và dùng Playwright trực tiếp mở website Việt Nam Xanh, nhập URL, kiểm tra trang báo cáo `/scan/results/[id]`, ảnh chụp màn hình, responsive Desktop/Mobile, 0 lỗi JS/Console, cùng kiểm thử API thật & SSRF (`scripts/verify-phase-a.mjs`).
- **File liên quan**: [verify-browser-ui.mjs](scripts/verify-browser-ui.mjs), [verify-phase-a.mjs](scripts/verify-phase-a.mjs)
- **Trạng thái**: `DONE`

### TASK 16 — Accuracy Evaluation
- **Mục tiêu**: Tính toán TP, FP, TN, FN, Accuracy, Precision, Recall trên bộ fixture cô lập và đánh giá riêng trường hợp thiếu dữ liệu (`INSUFFICIENT_DATA`).
- **File liên quan**: [verify-deep-scanner.mjs](scripts/verify-deep-scanner.mjs)
- **Trạng thái**: `DONE` (Trên bộ 8 fixture cô lập: `TP=5, FP=0, TN=2, FN=0, Insufficient=1`, `Precision=100%, Recall=100%, Accuracy=100%`; không ngoại suy thành tỷ lệ chính xác toàn Internet).

### TASK 17 — Optimization
- **Mục tiêu**: Tái sử dụng Chromium sandbox browser process với `BrowserContext` đóng nhanh (~150ms), giảm viewport JPEG (`960x600`, quality `55`), dùng `thinkingLevel: 'minimal'` trên `gemini-3.5-flash-lite` (giảm từ ~22s xuống ~4.3s), cache kết quả Threat Intel (5 phút), PhishTank Feed (4 giờ) và Gemini (10 phút).
- **Trạng thái**: `DONE`

### TASK 18 — Documentation
- **Mục tiêu**: Cập nhật `TASKS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `API_INTEGRATIONS.md`, `SECURITY.md`, `TEST_PLAN.md`, `README.md`.
- **Trạng thái**: `DONE`
