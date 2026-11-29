# VIỆT NAM XANH (SCAMGUARD) — NỀN TẢNG CHỐNG LỪA ĐẢO TRỰC TUYẾN

Nền tảng hỗ trợ kiểm tra website theo thời gian thực, phân tích dấu hiệu rủi ro bằng dữ liệu Threat Intelligence và Domain Forensics thực tế, lưu trữ trên **Google Cloud Firestore**, sử dụng quy trình thống nhất **"Một lần quét — Một kết luận"**.

---

## Kiến trúc Đơn giản Hóa với Firebase

Dự án sử dụng trực tiếp **Next.js App Router (Frontend + Route Handlers) + Cloud Firestore**, đã loại bỏ hoàn toàn PostgreSQL, Prisma, Redis và NestJS riêng để triển khai nhanh, dễ bảo trì và tối ưu chi phí cho cộng đồng phi lợi nhuận:

- **Cloud Firestore (`src/lib/firebase/admin.ts`)**: Lưu trữ chính cho `scans/{scanId}`, `scans/{scanId}/providers/{providerId}`, `scans/{scanId}/evidence/{evidenceId}`, `reports/{reportId}` và `appeals/{appealId}` (chỉ Admin SDK từ backend mới có quyền ghi).
- **Firebase Web SDK (`src/lib/firebase/client.ts`)**: Sẵn sàng cho các tính năng client công khai cần đọc theo Security Rules (`firestore.rules`).
- **Chế độ Local Fallback Minh bạch**: Khi chạy thử nghiệm mà chưa cấu hình Service Account hoặc chưa bật Firestore Emulator, backend tự động lưu theo cấu trúc Firestore vào `.data/firestore-local.json` và hiển thị rõ trạng thái `local_json_fallback` tại `/api/v1/providers/status`.

---

## Tính năng Chính & Nguồn Dữ liệu Thật

1. **Website Scanner (`/scan`, `/scan/results/[id]`, `/api/v1/scans`)**:
   - **URL Security Gateway**: Chuẩn hóa URL, IDN/Punycode, che token/mật khẩu nhạy cảm thành `redactedUrl`, dùng SHA-256 chỉ cho `urlFingerprint`, chặn SSRF (localhost, IP nội bộ RFC1918, metadata cloud, cổng cấm, chuyển hướng nội bộ).
   - **Domain Forensics**: Phân giải DNS (`A`, `AAAA`, `NS`, `MX`, `TXT`), kiểm tra chứng chỉ SSL/TLS X.509 (`node:tls`), tra cứu ICANN RDAP, vị trí ASN/IP (`ipwho.is`), đọc HTML/header ở chế độ chỉ đọc an toàn.
   - **Threat Intelligence đa nguồn**:
     - Nguồn công khai chạy ngay không cần khóa: **OpenPhish Community Feed**, **Cloudflare Security DNS (1.1.1.2)**, **Quad9 Threat-Blocking DNS**, **urlscan.io (Public Archive)**, **crt.sh Certificate Transparency**.
     - Nguồn miễn phí/phi lợi nhuận cần API Key (hiển thị rõ `NOT_CONFIGURED` / `Không khả dụng` khi thiếu khóa): **Google Safe Browsing API v4** (`GOOGLE_SAFE_BROWSING_API_KEY`), **PhishTank** (`PHISHTANK_APP_KEY`), **URLhaus (abuse.ch)** (`URLHAUS_AUTH_KEY`), **VirusTotal** (`VIRUSTOTAL_API_KEY`).
   - **AI & Bảo vệ Chi phí**: Hỗ trợ tùy chọn `AI_ENABLED=true` + `GEMINI_API_KEY` (mặc định `AI_ENABLED=false`, `BROWSER_SCAN_ENABLED=false`, giới hạn `MAX_SCANS_PER_HOUR=10`, `SCAN_TIMEOUT_MS=20000`).
2. **Tra cứu SĐT, Tài khoản Ngân hàng & Tin nhắn (`/api/phone`, `/api/bank`, `/api/message`)**:
   - Đối chiếu phản ánh cộng đồng và luôn che ký tự nhạy cảm.
3. **Cộng đồng & Khiếu nại (`/reports`, `/reports/submit`, `/methodology`)**:
   - Lưu báo cáo vào Firestore collection `reports` và kết hợp OpenPhish live feed.

---

## Hướng dẫn Cài đặt & Cấu hình Firebase

### 1. Cài đặt phụ thuộc

```bash
npm install
cp .env.example .env.local
```

### 2. Tạo Firebase Project & Bật Cloud Firestore

1. Truy cập Firebase Console (`https://console.firebase.google.com/`), tạo Project mới (chọn gói **Spark Free** cho giai đoạn cộng đồng/thử nghiệm).
2. Vào mục **Build -> Firestore Database -> Create database**, chọn khu vực gần Việt Nam (ví dụ `asia-southeast1`) và Production mode.
3. Lấy khóa **Service Account** để server Next.js ghi dữ liệu:
   - Vào **Project Settings -> Service accounts -> Generate new private key**.
   - Điền vào `.env.local`:
     - `FIREBASE_PROJECT_ID`
     - `FIREBASE_CLIENT_EMAIL`
     - `FIREBASE_PRIVATE_KEY` (giữ nguyên ký tự `\n` trong chuỗi)
4. (Tùy chọn cho Client SDK) Vào **Project Settings -> General -> Your apps (Web)** để lấy các biến `NEXT_PUBLIC_FIREBASE_*`.
5. Triển khai Security Rules & Indexes:

```bash
npx firebase deploy --only firestore:rules,firestore:indexes
```

### 3. Hoặc chạy Firebase Firestore Emulator cục bộ (Miễn phí 100%, không cần thẻ tín dụng)

```bash
npx firebase emulators:start --only firestore
```

Sau đó bật dòng sau trong `.env.local`:

```env
FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
FIREBASE_PROJECT_ID="vietnamxanh-local"
```

### 4. Cảnh báo Ngân sách & Kiểm soát Chi phí

- Thiết lập **Budget Alert** trên Google Cloud Billing (ví dụ 1 USD, 5 USD) khi chuyển sang gói Blaze.
- Luôn giữ `AI_ENABLED="false"` và `BROWSER_SCAN_ENABLED="false"` ở giai đoạn cơ bản để hạn chế chi phí Gemini API / compute.
- Giới hạn `MAX_SCANS_PER_HOUR="10"` và `SCAN_TIMEOUT_MS="20000"` đã được áp dụng mặc định ở tầng backend.

---

## Chạy Ứng dụng & Kiểm thử

```bash
npm run typecheck
npm run lint
npm run build
npm run dev
```

Kiểm thử tự động end-to-end (khi server đang chạy tại `http://localhost:3000`):

```bash
node scripts/verify-phase-a.mjs
```
"# vietnamxanh" 
