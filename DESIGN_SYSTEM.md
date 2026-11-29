# QUY CHUẨN GIAO DIỆN (DESIGN SYSTEM) — VIỆT NAM XANH

## 1. Triết lý Thiết kế

Giao diện được xây dựng theo phong cách **Cybersecurity SaaS Dashboard** hiện đại kết hợp bản sắc thị giác an toàn số màu xanh rừng sâu và xanh ngọc lục bảo:
- Chuyên nghiệp, tin cậy, phân cấp thông tin rõ ràng cho cả người dùng phổ thông và chuyên viên an ninh mạng.
- **Tuyệt đối không dùng emoji**, thay thế bằng hệ thống biểu tượng vector nhất quán (`lucide-react` và SVG tùy chỉnh).
- Hạn chế gradient lòe loẹt hoặc hiệu ứng phát sáng quá mức gây rối mắt.
- Hỗ trợ hoàn chỉnh **Light Mode** và **Dark Mode**, tôn trọng thiết lập `prefers-reduced-motion`.

---

## 2. Bảng Màu (Color Tokens)

### Bảng màu Thương hiệu & Nền
| Token | Light Mode | Dark Mode | Mục đích sử dụng |
|---|---|---|---|
| `--bg-canvas` | `#f2f8f6` | `#051614` | Nền trang tổng thể |
| `--bg-surface` | `#ffffff` | `#0a2320` | Nền thẻ (Card), bảng, panel báo cáo |
| `--bg-surface-muted` | `#e7f2ee` | `#0f2e2a` | Nền phụ, khu vực nhấn nhẹ, hover |
| `--bg-header` | `#072522` | `#041210` | Nền Header, Hero section, khối thống kê tối |
| `--border-subtle` | `#d2e3dd` | `#18423d` | Đường viền card, input, bảng |
| `--text-primary` | `#0b2421` | `#ecfdf5` | Văn bản chính |
| `--text-secondary` | `#40625d` | `#94b8b1` | Văn bản mô tả, nhãn phụ |
| `--brand-primary` | `#059669` | `#10b981` | Nút hành động chính, liên kết nhấn |
| `--brand-primary-hover` | `#047857` | `#34d399` | Trạng thái hover của nút chính |

### Bảng màu Ngữ nghĩa Rủi ro (Risk Semantics)
| Mức độ | Khoảng điểm | Màu chữ / Nhấn | Màu nền Badge (Light / Dark) |
|---|---|---|---|
| Rủi ro thấp | `0 – 20` | `#059669` / `#34d399` | `#d1fae5` / `rgba(16, 185, 129, 0.16)` |
| Có tín hiệu cần lưu ý | `21 – 40` | `#0284c7` / `#38bdf8` | `#e0f2fe` / `rgba(56, 189, 248, 0.16)` |
| Rủi ro trung bình | `41 – 60` | `#d97706` / `#fbbf24` | `#fef3c7` / `rgba(245, 158, 11, 0.16)` |
| Rủi ro cao | `61 – 80` | `#ea580c` / `#fb923c` | `#ffedd5` / `rgba(249, 115, 22, 0.16)` |
| Rủi ro rất cao | `81 – 100` | `#dc2626` / `#f87171` | `#fee2e2` / `rgba(239, 68, 68, 0.16)` |
| Chưa đủ dữ liệu | `N/A (ẩn điểm)` | `#475569` / `#94a3b8` | `#f1f5f9` / `rgba(148, 163, 184, 0.16)` |

---

## 3. Typography (Hệ thống Chữ)

- **Font chính (UI & Tiếng Việt)**: `Be Vietnam Pro` (Google Fonts, hỗ trợ đầy đủ dấu tiếng Việt với các weight `400`, `500`, `600`, `700`).
- **Font kỹ thuật (IP, Hash, Domain, ID báo cáo)**: `JetBrains Mono` (hoặc `font-mono` hệ thống).
- **Phân cấp kích thước**:
  - Hero Display: `text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight`
  - Section Heading (H2): `text-2xl sm:text-3xl font-bold tracking-tight`
  - Card Title (H3): `text-base sm:text-lg font-semibold`
  - Body Text: `text-sm sm:text-base leading-relaxed`
  - Technical Meta / Label: `text-xs font-medium tracking-wide`

---

## 4. Khoảng cách, Bo góc & Độ sâu

- **Container chuẩn**: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`
- **Bo góc (Border Radius)**:
  - Nút & Input: `rounded-xl` (`12px`)
  - Card thông thường: `rounded-2xl` (`16px`)
  - Khung tra cứu chính & Panel lớn: `rounded-2xl` / `rounded-3xl`
  - Badge trạng thái: `rounded-full` hoặc `rounded-lg`
- **Shadow**: Sử dụng đổ bóng mềm (`shadow-sm`, `shadow-lg`) kết hợp viền `1px` rõ ràng thay cho bóng đổ nặng.

---

## 5. Thành phần UI Cốt lõi (`src/components/ui/`)

- `Button`: Hỗ trợ 5 biến thể (`primary`, `secondary`, `outline`, `ghost`, `danger`), 3 kích thước (`sm`, `md`, `lg`), trạng thái `loading` và `disabled`.
- `Badge`: Hiển thị trạng thái nhà cung cấp, mức rủi ro, nhãn `DEMO`, trạng thái xác minh cộng đồng.
- `Card`: Khối nội dung chuẩn có header, body, footer và hiệu ứng hover có kiểm soát.
- `Tabs`: Chuyển đổi tab hỗ trợ điều hướng bàn phím (`ArrowLeft`, `ArrowRight`).
- `Input` / `Textarea` / `Select`: Có nhãn, trạng thái lỗi rõ ràng (`aria-invalid`), mô tả trợ giúp.
- `Skeleton`: Khung giữ chỗ khi đang mô phỏng quét hoặc chuyển đổi kịch bản.
- `EmptyState`: Trạng thái rỗng có hướng dẫn hành động tiếp theo cho người dùng.
- `DemoBanner`: Dải thông báo minh bạch gắn nhãn dữ liệu mô phỏng Phase 1.
- `Modal`: Hộp thoại xem ảnh phóng to hoặc chi tiết báo cáo, hỗ trợ đóng bằng phím `Escape`.
- `Toast`: Thông báo phản hồi tức thì khi sao chép URL, gửi báo cáo mô phỏng hoặc gặp lỗi nhập liệu.

---

## 6. Quy chuẩn Responsive & Accessibility

- **Mobile-first Grid**: Tự động xếp 1 cột trên thiết bị di động (`< 768px`), 2 cột trên Tablet (`768px - 1024px`), và 3 cột trên Desktop (`>= 1024px`).
- **Không tràn ngang**: Toàn bộ tên miền dài, chuỗi DNS, đường dẫn chuyển hướng dùng `break-all` hoặc `overflow-x-auto`.
- **Keyboard & Focus**: Mọi nút, tab và liên kết có vòng focus rõ ràng (`focus-visible:ring-2 focus-visible:ring-emerald-500`).
