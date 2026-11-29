# PHƯƠNG PHÁP ĐÁNH GIÁ RỦI RO & CHẤM ĐIỂM — VIỆT NAM XANH

## 1. Nguyên tắc Minh bạch và Ba Chỉ số Độc lập

Hệ thống tuyệt đối **không tuyên bố website "An toàn 100%" hay "Lừa đảo 100%"**. Báo cáo tách biệt 3 chỉ số riêng biệt:

1. **Risk Score (`0 – 100` hoặc `null`)**: Điểm tổng hợp dựa trên các quy tắc kỹ thuật có thể giải thích tại thời điểm quét. **Không được mặc định xem là xác suất thống kê lừa đảo** khi chưa hiệu chuẩn trên tập dữ liệu gán nhãn đủ lớn.
2. **Evidence Confidence (`low` | `medium` | `high`)**: Độ tin cậy của đánh giá, phụ thuộc vào chất lượng xác minh, độ mới và tính độc lập giữa các nguồn bằng chứng.
3. **Data Coverage (`availableGroups / totalGroups`)**: Tỷ lệ số nhóm kiểm tra trả về dữ liệu hợp lệ (ví dụ Threat Intel, DNS, IP/ASN, RDAP, TLS, HTTP/DOM, AI Analysis).

Nếu một module quan trọng bị lỗi hoặc thiếu dữ liệu quá nhiều (`availableGroups < 3` và không có cảnh báo Threat Intel xác nhận), hệ thống gán `Risk Score = null` và chuyển kết luận sang trạng thái **`INSUFFICIENT_DATA`**.

---

## 2. Thang Mức Đánh Giá (Verdict Levels)

| Mức nội bộ | Nhãn hiển thị UI | Ngưỡng cấu hình tham chiếu (`Risk Score`) | Ý nghĩa thực tế |
| :--- | :--- | :--- | :--- |
| `LOW` | Rủi ro thấp | `0 – 20` (với điều kiện coverage đủ) | Chưa phát hiện tín hiệu nguy hiểm trên các nguồn đã kiểm tra; không đồng nghĩa bảo chứng tuyệt đối. |
| `GUARDED` | Lưu ý nhẹ | `21 – 40` | Có một vài dấu hiệu bất thường nhẹ hoặc thiếu thông tin hạ tầng cần chú ý. |
| `MODERATE` | Rủi ro trung bình | `41 – 60` | Có tín hiệu kỹ thuật nghi vấn (ví dụ tên miền mới, phản ánh cộng đồng chưa duyệt, form lạ). |
| `HIGH` | Rủi ro cao | `61 – 80` | Có ít nhất một bằng chứng rủi ro rõ ràng từ nguồn bảo mật hoặc hành vi giả mạo/thu thập mật khẩu bất thường. |
| `CRITICAL` | Nguy hiểm nghiêm trọng | `81 – 100` | Được xác nhận độc lập từ nhiều nguồn Threat Intelligence đáng tin cậy hoặc hành vi đánh cắp xác thực rõ ràng. |
| `INSUFFICIENT_DATA` | Chưa đủ dữ liệu | `null` | Không đủ bằng chứng tối thiểu để đánh giá; ẩn điểm số để tránh đánh lừa người dùng. |

---

## 3. Quy tắc Chuẩn hóa Bằng Chứng & Chống Trùng Lặp (Correlation)

Trước khi tính điểm tại Risk Scoring Engine, `EvidenceCorrelationEngine` xử lý:
1. **Phân nhóm bằng chứng**:
   - `verified_evidence` (Threat Intelligence xác nhận / dữ liệu hạ tầng xác thực)
   - `detected_risk` (Rủi ro kỹ thuật trực tiếp: mất HTTPS khi nhập mật khẩu, form action trỏ ra miền lạ, homograph)
   - `suspicious_signal` (Tín hiệu bổ trợ: tên miền mới < 30 ngày, chuỗi redirect dài)
   - `ai_assessment` (Nhận định của AI — **bắt buộc gắn `evidenceIds`**; nếu AI đưa nhận định không kèm bằng chứng hỗ trợ thì không được tăng điểm rủi ro)
   - `unverified_community` (Phản ánh cộng đồng đang chờ kiểm duyệt)
2. **Loại trừ bằng chứng trùng nguồn**: Sử dụng `evidenceFingerprint` và `sourceLineage` để tránh tính điểm hai lần cho hai dịch vụ chia sẻ chung một feed dữ liệu gốc.
3. **Không đánh đồng tên miền mới hoặc hosting miễn phí là lừa đảo**: Độ tuổi tên miền trẻ hay dùng dịch vụ miễn phí chỉ là tín hiệu bổ trợ nhẹ, không tự đẩy website vào nhóm `HIGH` hay `CRITICAL` nếu không có bằng chứng lừa đảo/mã độc đi kèm.
