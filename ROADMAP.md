# LỘ TRÌNH PHÁT TRIỂN HỆ THỐNG PHÁT HIỆN LỪA ĐẢO — VIỆT NAM XANH

## NỀN TẢNG GIAO DIỆN & KIẾN TRÚC FIREBASE ĐÃ HOÀN THIỆN
- Giao diện Next.js App Router, TypeScript, Tailwind CSS đồng bộ nhận diện Việt Nam Xanh (`public/` 21 tài nguyên thực tế).
- Sticky Header & SearchBar đồng bộ 2 chiều qua `IntersectionObserver`.
- Quy trình thống nhất **"Một lần quét — Một kết luận"** (đã bỏ 2 tab tách rời Phân tích tiêu chuẩn / Phân tích AI).
- **Chuyển đổi sang Firebase Cloud Firestore**: Loại bỏ PostgreSQL, Prisma, Redis và NestJS riêng; lưu trữ chính qua Firebase Admin SDK (`scans`, `providers`, `evidence`, `reports`, `appeals`) kèm `firestore.rules` bảo vệ ghi từ client và chế độ fallback cục bộ minh bạch khi chưa điền khóa.

---

## GIAI ĐOẠN ĐƠN GIẢN HÓA VỚI FIREBASE (TASK 01 – TASK 10)
- **TASK 01 — Cài đặt & Cấu hình Firebase**: Cài đặt `firebase`, `firebase-admin`, tạo `src/lib/firebase/client.ts`, `src/lib/firebase/admin.ts`, `firebase.json`, `firestore.indexes.json`, `.env.example`.
- **TASK 02 — Chuyển Database sang Firestore & Bảo mật**: Xóa `prisma/`, chuyển `ScanRepository` & `StorageService` sang Cloud Firestore (`createScan`, `getScan`, `updateScan`, `saveProviderResults`, `saveEvidence`, `completeScan`, `getReport`), thay `inputUrlEncrypted` bằng `urlFingerprint` + `redactedUrl`, và tạo `firestore.rules` qua `firestore-rules-author`.
- **TASK 03 — Đơn giản hóa Scan Job**: Quy trình đồng bộ trong giới hạn `SCAN_TIMEOUT_MS` (`20000ms`), cập nhật trạng thái vào Firestore và chống trùng lặp theo `redactedUrl`.
- **TASK 04 — Kết nối Nguồn Dữ liệu Chống Lừa đảo Miễn phí**: Bổ sung **Google Safe Browsing API v4** (`GOOGLE_SAFE_BROWSING_API_KEY`) và **PhishTank** (`PHISHTANK_APP_KEY`) bên cạnh OpenPhish, URLhaus, Cloudflare 1.1.1.2, Quad9, crt.sh, urlscan.io, VirusTotal.
- **TASK 05 — Hợp nhất Kết quả & Báo cáo**: Tổng hợp bằng chứng, khử trùng lặp theo fingerprint, tính Risk Score tách biệt Confidence/Coverage và hiển thị báo cáo thống nhất.
- **TASK 06–07 — Kiểm tra Tên miền, Hạ tầng & AI Tùy chọn**: DNS/TLS/RDAP/IP/HTTP/HTML chỉ đọc; Gemini AI chỉ chạy khi `AI_ENABLED=true`.
- **TASK 08–10 — Giới hạn Chi phí, Kiểm thử & Tài liệu**: Áp dụng `MAX_SCANS_PER_HOUR=10`, `SCAN_TIMEOUT_MS=20000`, `AI_ENABLED=false`, `BROWSER_SCAN_ENABLED=false`, chạy kiểm thử tự động `scripts/verify-phase-a.mjs` và cập nhật bộ tài liệu.

---

## GIAI ĐOẠN MỞ RỘNG TƯƠNG LAI (TÙY CHỌN KHI CÓ NGÂN SÁCH & NHU CẦU)
- Kích hoạt Cloud Functions / Worker bất đồng bộ khi lưu lượng vượt giới hạn HTTP request.
- Tích hợp Browser Sandbox Playwright cô lập (`BROWSER_SCAN_ENABLED=true`) và chụp màn hình qua Firebase Storage nếu cần phân tích trang render phức tạp bằng JavaScript.
- Mở rộng đánh giá Precision/Recall/FPR trên tập dữ liệu gắn nhãn và kết nối thêm nguồn đối tác an ninh mạng trong nước.
