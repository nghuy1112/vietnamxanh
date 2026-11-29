# CHÍNH SÁCH & KIẾN TRÚC BẢO MẬT — VIỆT NAM XANH

Hệ thống tiếp nhận và kiểm tra các URL không đáng tin cậy từ Internet, do đó bảo mật được thiết kế đa tầng ngay từ bước nhập liệu, phân giải DNS, trình duyệt cô lập đến lưu trữ và AI.

---

## 1. Các Nguyên tắc Bảo mật Đang Áp dụng

1. **Chống SSRF đa lớp (URL Security Gateway + Redirect Hop + Route Network Guard)**:
   - Chặn mọi địa chỉ IP nội bộ RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), CGNAT (`100.64.0.0/10`), Loopback (`127.0.0.0/8`, `::1`, `localhost`), Link-local & Cloud Metadata (`169.254.0.0/16`, `169.254.169.254`, `fd00:ec2::254`, `metadata.google.internal`).
   - API HTTP công khai (`/api/v1/scans`, `/api/scan`) không bao giờ cho phép ngoại lệ tới `127.0.0.1` hay mạng nội bộ.
   - Tắt chuyển hướng tự động trong HTTP probe (`redirect: 'manual'`) và kiểm tra lại DNS/IP từng bước nhảy.
2. **Cô lập Playwright Browser Sandbox (`src/lib/services/browser-sandbox-scanner.ts`)**:
   - Tạo `BrowserContext` tạm thời riêng cho mỗi lượt quét (`acceptDownloads: false`, `serviceWorkers: 'block'`, `permissions: []`), đóng ngay `context.close()` sau khi chụp màn hình.
   - Không mang theo cookie cá nhân, phiên đăng nhập hay API keys.
   - Không dùng `--no-sandbox` làm cấu hình mặc định.
   - Chặn tất cả yêu cầu con tới dải IP/domain nội bộ bằng DNS Lookup + IP check trong `context.route` kết hợp `--host-resolver-rules` ở tầng Chromium.
   - Tự động vô hiệu hóa và hủy mọi yêu cầu tải tệp (`download` event); tự động bỏ qua mở trình duyệt nếu nguồn bảo mật xác nhận trang đang phát tán mã độc (`SKIPPED_MALICIOUS`).
   - *Lưu ý triển khai*: Trong môi trường production Linux/Container, cần cấu hình thêm tường lửa egress OS/NetworkPolicy độc lập làm lớp phòng vệ hạ tầng bổ sung ngoài ứng dụng.
3. **Bảo vệ Bí mật & Quyền ghi Cloud Firestore**:
   - Toàn bộ API keys (`GEMINI_API_KEY`, `GOOGLE_SAFE_BROWSING_API_KEY`, `URLHAUS_AUTH_KEY`, `VIRUSTOTAL_API_KEY`, `FIREBASE_PRIVATE_KEY`) chỉ đọc tại Server; tuyệt đối không có tiền tố `NEXT_PUBLIC_` và không xuất hiện trong mã HTML/JS client.
   - `firestore.rules` áp dụng mô hình **Server-Admin-SDK-Only Write**: mọi thao tác ghi từ trình duyệt đều bị từ chối (`allow write: if false;`), ngăn chặn giả mạo `riskScore`, `providerResults`, `evidence` hay trạng thái kiểm duyệt báo cáo.
4. **Che Dữ liệu Nhạy cảm (`redactedUrl` & `urlFingerprint`)**:
   - Thông tin xác thực nhúng (`user:pass@`) và tham số nhạy cảm (`token`, `otp`, `password`, `secret`, `session`, `jwt`, `pin`, `code`) được che thành `[REDACTED]` trước khi ghi log, lưu Firestore hoặc gửi tới AI.
   - Không bao giờ tự động gửi URL chứa dữ liệu nhạy cảm lên urlscan.io Public Scan.
5. **Chống Prompt Injection & Đảm bảo Trung thực AI (`src/lib/services/gemini-analyzer.ts`)**:
   - Mọi nội dung trích xuất từ trang đích đều được bao trong thẻ cô lập `<UNTRUSTED_WEBSITE_CONTENT>` kèm System Instruction từ chối mọi chỉ thị nhúng trong trang web hoặc ảnh chụp.
   - AI chỉ trả về JSON có cấu trúc; hệ thống kiểm tra và loại bỏ mọi `evidenceId` không tồn tại trong tập bằng chứng thực tế.
6. **Chống Stored XSS & Hạn chế Chi phí**:
   - Không bao giờ render HTML/Script thô từ trang mục tiêu lên giao diện người dùng; mọi hiển thị nội dung đều qua React text escaping và ảnh JPEG (`X-Content-Type-Options: nosniff`).
   - Giới hạn lượt quét theo phút (`SCAN_RATE_LIMIT_PER_MIN`), theo giờ (`MAX_SCANS_PER_HOUR`), giới hạn dung lượng trang, giới hạn số trình duyệt đồng thời (`2`) và thời gian chờ (`SCAN_TIMEOUT_MS`).
