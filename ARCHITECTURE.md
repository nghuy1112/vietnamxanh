# KIẾN TRÚC HỆ THỐNG VIỆT NAM XANH — DEEP WEBSITE SCANNER & GEMINI 3.5 AI

## 1. Tổng quan Luồng Xử lý Thống nhất (Một lần quét — Một kết luận)

```
[Người dùng nhập URL tại SearchBar / MultiScannerBox]
         │
         ▼ POST /api/v1/scans
[1. URL Security Gateway (url-security-gateway.ts)]
  ├── Chuẩn hóa HTTP/HTTPS, IDN Punycode, phát hiện Homograph & user:pass@
  ├── Che tham số nhạy cảm -> `redactedUrl`, tính SHA-256 -> `urlFingerprint`
  └── Chặn SSRF đa dải IPv4/IPv6 + giới hạn tần suất (phút/giờ)
         │
         ▼ Song song (với Cache TTL & Timeout)
[2. Threat Intelligence]                [3. Domain Forensics]
  ├── Google Safe Browsing v4             ├── DNS (A, AAAA, NS, MX, TXT)
  ├── PhishTank (Feed + Keyless fallback) ├── TLS Socket X.509 (:443)
  ├── URLhaus & VirusTotal                ├── ICANN RDAP & ipwho.is ASN/Geo
  ├── urlscan.io Anonymous Search         └── HTTP Redirect Hop Validator
  └── OpenPhish, Cloudflare, Quad9, crt.sh
         │
         ▼ (Bỏ qua mở trình duyệt nếu nguồn xác nhận phát tán mã độc)
[4. Playwright Isolated Browser Sandbox (browser-sandbox-scanner.ts)]
  ├── Context cô lập (acceptDownloads: false, serviceWorkers: 'block', permissions: [])
  ├── Chặn request nội bộ/metadata từng bước (DNS + IP check trong context.route)
  ├── Đọc Title, Headings, Visible Text, phân loại Form (Login/OTP/Card/Transfer)
  ├── Safe Interaction (cuộn trang, mở accordion/tab ngoài form)
  └── Chụp JPEG viewport lưu tạm .data/artifacts/{scanId}.jpg (không lưu base64 lên Firestore)
         │
         ▼ Gắn kết Evidence IDs (`evidence-001`, `evidence-002`, ...)
[5. Gemini 3.5 Multimodal AI Analyzer (gemini-analyzer.ts)]
  ├── Gửi bằng chứng kỹ thuật + Ảnh chụp JPEG + <UNTRUSTED_WEBSITE_CONTENT>
  ├── Chống Prompt Injection & chuẩn hóa Structured JSON Output
  └── Kiểm chứng hậu xử lý: lọc bỏ mọi Evidence ID không tồn tại
         │
         ▼
[6. Unified Risk Engine & Cloud Firestore]
  ├── Hợp nhất thành 1 RiskVerdict (Risk Score, Confidence, Data Coverage, Evidence IDs)
  └── Lưu vào Cloud Firestore: scans/{scanId}, providers/{id}, evidence/{id}
```

---

## 2. Cấu trúc Dữ liệu Cloud Firestore

- `scans/{scanId}`: Lưu trạng thái `ScanJob`, 8–9 bước `events`, điểm rủi ro, độ tin cậy, mức bao phủ, tóm tắt, `browserFindings`, `aiFindings`, `artifacts` (lưu URL `/api/v1/scans/[id]/screenshot`, không lưu chuỗi base64 lớn) và `report`.
- `scans/{scanId}/providers/{providerId}`: Lưu chi tiết kết quả từng nguồn Threat Intel kèm `providerMode` và `detailLabel`.
- `scans/{scanId}/evidence/{evidenceId}`: Lưu các bằng chứng chuẩn hóa (`evidence-001`, ...) khớp 1-1 với trích dẫn trong kết luận của Risk Engine và Gemini AI.
- `reports/{reportId}` & `appeals/{appealId}`: Phản ánh cộng đồng (đã che SĐT/STK) và yêu cầu xem xét lại.
- Security Rules tại [firestore.rules](firestore.rules): Cấm tuyệt đối mọi ghi/sửa/xóa từ phía trình duyệt (`allow write: if false;`); toàn bộ thao tác ghi chỉ thực hiện từ server Next.js qua Firebase Admin SDK.

---

## 3. Lưu ý Vận hành & Hạn chế Môi trường Hiện tại

- **PhishTank Local Feed Index**: Lưu tệp `.data/phishtank-feed-index.json` giúp tra cứu nhanh không cần API key; trên môi trường serverless read-only hoặc ephemeral, tệp chỉ tồn tại trong vòng đời instance và tự tải lại theo TTL 4 giờ hoặc dùng Keyless API fallback.
- **Screenshot Artifacts**: Ảnh chụp JPEG lưu tạm thời tại `.data/artifacts/{scanId}.jpg` với TTL dọn dẹp tự động 2 giờ để giữ Cloud Firestore miễn phí và gọn nhẹ; khi nâng cấp quy mô lớn có thể chuyển sang Cloud Storage.
- **Playwright Sandbox Network Isolation**: Kết hợp Pre-flight Security Gateway, Redirect Hop Validator, Playwright `context.route` DNS/IP blocking và Chromium `--host-resolver-rules`; khi triển khai trên Kubernetes/Docker Linux sản xuất cần bổ sung tường lửa egress ở tầng OS/Container.
