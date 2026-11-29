# TÀI LIỆU TÍCH HỢP NGUỒN THREAT INTELLIGENCE & DỊCH VỤ BÊN THỨ BA

Tất cả các connector chạy hoàn toàn ở tầng Server (`src/lib/services/`), tuyệt đối không gọi từ Frontend và không lộ khóa API ra trình duyệt.

---

## 1. Danh mục Connector & Chế độ Hoạt động Hiện tại

| Provider ID | Tên nhà cung cấp | Chế độ hoạt động | Credential / Biến môi trường | Xử lý lỗi & Giới hạn |
| :--- | :--- | :--- | :--- | :--- |
| `google-safe-browsing` | **Google Safe Browsing (v4)** | Keyed Lookup API (`threatMatches:find`) | `GOOGLE_SAFE_BROWSING_API_KEY` | Trả `DETECTED` / `NOT_DETECTED` / `NOT_CONFIGURED` / `RATE_LIMITED` / `ERROR`. |
| `phishtank` | **PhishTank** | Ưu tiên: Keyed API -> Verified Online Public Feed (`.json.gz`, cache cục bộ TTL 4h) -> Keyless CheckURL API có cooldown -> `NOT_AVAILABLE` | Tùy chọn `PHISHTANK_APP_KEY` | Hoạt động không cần key; không nạp hàng chục nghìn bản ghi lên Firestore; không làm ngưng luồng quét nếu lỗi. |
| `urlhaus` | **URLhaus (abuse.ch)** | Keyed API (`/v1/host/`) | `URLHAUS_AUTH_KEY` | Phân biệt `DETECTED` / `NOT_DETECTED` / `NOT_CONFIGURED` / `RATE_LIMITED`. |
| `virustotal` | **VirusTotal** | Keyed API v3 (`/api/v3/urls/{id}`) | `VIRUSTOTAL_API_KEY` | Giới hạn 4 req/phút với Public API; không đánh giá an toàn khi thiếu báo cáo (`NO_DATA`). |
| `urlscan` | **urlscan.io (Archive Search)** | Anonymous Search API (`/api/v1/search/`) hoặc có `URLSCAN_API_KEY` | Tùy chọn `URLSCAN_API_KEY` | Chỉ đọc báo cáo công khai đã tồn tại; trả `NO_DATA` nếu `total=0`; đọc `Retry-After` khi HTTP 429; không gửi URL có token nhạy cảm. |
| `openphish` | **OpenPhish Community Feed** | Public Feed (`https://openphish.com/feed.txt`) | `OPENPHISH_LICENSE_TIER` | Phù hợp nghiên cứu/phi thương mại; lưu bộ nhớ tạm 15 phút. |
| `cloudflare-security-dns` | **Cloudflare Security DNS (1.1.1.2)** | Live DNS over HTTPS (`application/dns-json`) | Không yêu cầu khóa | Kiểm tra chặn malware/phishing ở tầng DNS (`0.0.0.0`). |
| `quad9-dns` | **Quad9 Threat-Blocking DNS** | Live DNS over HTTPS (`:5053/dns-query`) | Không yêu cầu khóa | Đối chiếu phản hồi `NXDOMAIN` khi DNS chuẩn phân giải thành công. |
| `crtsh` | **crt.sh Certificate Transparency** | Nhật ký chứng chỉ TLS công khai | Không yêu cầu khóa | Trả `NO_DATA` nếu tên miền chưa từng cấp chứng chỉ TLS công khai. |
| `google-webrisk` | **Google Web Risk** | Dự phòng chỉ gọi khi Safe Browsing không khả dụng | `GOOGLE_WEBRISK_API_KEY` | Không gọi trùng lặp khi Google Safe Browsing v4 đã phản hồi thành công. |

---

## 2. Quy chuẩn Nhãn Trạng thái Provider (6 Trạng thái Rạch ròi)

1. `detected` (`DETECTED`): Đã phát hiện cảnh báo.
2. `clean` (`NOT_DETECTED`): Truy vấn thành công và không khớp danh sách cảnh báo của nguồn đó.
3. `unchecked` (`NO_DATA`): Đã truy vấn nhưng chưa có dữ liệu lịch sử (ví dụ HTTP 404 / `total = 0` trên urlscan.io hoặc VirusTotal). **Không hiển thị tick xanh và không đồng nghĩa an toàn.**
4. `unauthorized` (`NOT_CONFIGURED`): Chưa cấu hình khóa API hợp lệ hoặc từ chối quyền (`401`/`403`).
5. `unavailable` (`RATE_LIMITED` / `ERROR`): Vượt giới hạn truy vấn (`429`/`509`) hoặc dịch vụ tạm ngưng.
6. `connection_error` (`ERROR`): Lỗi mạng hoặc hết thời gian chờ.

---

## 3. Dịch vụ AI Đa phương thức & Cache

- **Google Gemini AI (`src/lib/services/gemini-analyzer.ts`)**:
  - Sử dụng `GEMINI_API_KEY` phía server; hỗ trợ chuỗi model ưu tiên `gemini-3.5-flash-lite` -> `gemini-3.5-flash` -> `gemini-3.1-flash-lite` -> `gemini-3-flash-preview` -> `gemini-3.8-flash` -> `gemini-4-hydrogen`.
  - Nhận đồng thời JSON bằng chứng thu thập được và ảnh chụp màn hình JPEG từ Playwright Browser Sandbox.
  - Áp dụng `thinkingConfig: { thinkingLevel: 'minimal' }` trên dòng `3.5`/`3.1-flash-lite` để rút ngắn thời gian phản hồi xuống ~4–8 giây, cache kết quả 10 phút, và trả về `AI_UNAVAILABLE` minh bạch nếu toàn bộ model lỗi/timeout.
