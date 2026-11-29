import type { Metadata } from 'next';
import {
  AlertTriangle,
  Bot,
  Database,
  Lock,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { AppealForm } from '@/components/reports/appeal-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RISK_LEVEL_CONFIG } from '@/lib/constants/risk-levels';

export const metadata: Metadata = {
  title: 'Phương pháp đánh giá & Minh bạch dữ liệu',
  description:
    'Giải thích cách tính Risk Score, giới hạn của AI, nguồn dữ liệu bên thứ ba, quy trình xác minh và chính sách bảo vệ quyền riêng tư.',
};

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Phương pháp đánh giá &amp; Nguyên tắc minh bạch
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
          An ninh mạng đòi hỏi sự chính xác và trung thực với dữ liệu. Trang này giải thích rõ cách hệ thống xử lý bằng chứng, ý nghĩa các chỉ số và giới hạn kỹ thuật của nền tảng.
        </p>
      </div>

      {/* 1. Risk Score vs Confidence & Coverage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            1. Risk Score (0–100) là gì và khác gì với Độ tin cậy?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
          <p>
            <strong>Điểm rủi ro (0–100)</strong> là chỉ số tổng hợp từ các tín hiệu quan sát được tại thời điểm kiểm tra (cảnh báo từ Threat Intelligence, chứng chỉ TLS, tuổi tên miền RDAP, chuỗi chuyển hướng, cấu trúc biểu mẫu HTML và báo cáo cộng đồng). Điểm số này <strong>không phải là xác suất lừa đảo thực tế 100%</strong>.
          </p>
          <p>
            Để tránh hiểu nhầm, hệ thống tách riêng 3 chỉ số: <strong>Risk Score</strong> (mức dấu hiệu rủi ro), <strong>Evidence Confidence</strong> (độ tin cậy của bằng chứng thu được) và <strong>Data Coverage</strong> (số nhóm kiểm chứng đã phản hồi dữ liệu trên tổng số 10 nhóm). Khi thu thập được ít hơn 3 nhóm dữ liệu và không có cảnh báo trực tiếp, hệ thống ẩn điểm số và hiển thị trạng thái <strong>&ldquo;Chưa đủ dữ liệu để đánh giá&rdquo;</strong>.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
            {Object.values(RISK_LEVEL_CONFIG).map((item) => (
              <div
                key={item.level}
                className="rounded-xl border border-[var(--border-subtle)] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-bold text-xs ${item.textClass}`}>
                    {item.label}
                  </span>
                  <span className="font-mono text-xs font-semibold">
                    {item.rangeLabel}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {item.shortNote}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 2. Third-party sources & 4. Clean != Safe */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-5 w-5 text-emerald-500" aria-hidden="true" />
              2. Cách sử dụng nguồn dữ liệu bên thứ ba
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Hệ thống truy vấn trực tiếp các nguồn công khai như OpenPhish, Cloudflare Security DNS, Quad9 Threat-Blocking DNS, urlscan.io, crt.sh, ICANN RDAP và ipwho.is.
            </p>
            <p>
              Với các nguồn yêu cầu khóa API riêng (VirusTotal, Google Web Risk, URLhaus), nếu chưa cấu hình khóa trong biến môi trường, trạng thái hiển thị minh bạch là <strong>&ldquo;Chưa cấp quyền / Chưa cấu hình API Key&rdquo;</strong> — tuyệt đối không ngụy tạo kết quả &ldquo;An toàn&rdquo;.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" />
              3. Vì sao &ldquo;Không phát hiện cảnh báo&rdquo; không đồng nghĩa &ldquo;An toàn 100%&rdquo;?
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Các chiến dịch lừa đảo thường xuyên tạo tên miền mới hoặc đổi đường dẫn trước khi các tổ chức bảo mật kịp đưa vào danh sách đen.
            </p>
            <p>
              Một số website hợp pháp cũng có thể bị kẻ xấu chèn mã độc tạm thời hoặc bị lạm dụng dịch vụ rút gọn link. Vì vậy, người dùng luôn cần kiểm tra kỹ bối cảnh giao dịch và không bao giờ chia sẻ mã OTP.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. AI Limitations & Moderation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-5 w-5 text-violet-500" aria-hidden="true" />
              4. AI có thể sai như thế nào?
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              <strong>Dương tính giả (False Positive):</strong> Trang web khởi nghiệp mới tạo có thể có biểu mẫu đăng nhập hoặc lời kêu gọi khuyến mãi giống mẫu cảnh báo dù hoạt động hợp pháp.
            </p>
            <p>
              <strong>Âm tính giả (False Negative):</strong> Trang lừa đảo sử dụng kỹ thuật che nội dung (cloaking) đối với bot quét tự động hoặc hiển thị hoàn toàn bằng hình ảnh khiến bộ phân tích văn bản không đọc được hết ngữ cảnh.
            </p>
          </CardContent>
        </Card>

        <Card id="privacy">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-5 w-5 text-emerald-500" aria-hidden="true" />
              5. Quy trình xác minh &amp; Bảo vệ thông tin cá nhân
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Mọi phản ánh mới gửi từ cộng đồng đều gắn trạng thái <strong>Đang chờ duyệt</strong> trước khi được kiểm chứng chéo với bằng chứng kỹ thuật để phòng chống vu khống.
            </p>
            <p>
              Số điện thoại và số tài khoản ngân hàng khi hiển thị công khai luôn bị che một phần ký tự (ví dụ <code className="font-mono">098***4521</code>, <code className="font-mono">1903***8899</code>) nhằm bảo vệ dữ liệu cá nhân.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 6. Moderation Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            6. Quy trình tiếp nhận &amp; xác minh phản ánh 4 bước
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs sm:text-sm">
          {[
            {
              step: 'Bước 1',
              title: 'Tiếp nhận & Che PII',
              desc: 'Ghi nhận phản ánh kèm mô tả, tự động che một phần số điện thoại/tài khoản.',
            },
            {
              step: 'Bước 2',
              title: 'Đối chiếu kỹ thuật',
              desc: 'Kiểm tra chéo tên miền hoặc URL liên quan trên DNS, RDAP và Threat Intel.',
            },
            {
              step: 'Bước 3',
              title: 'Kiểm duyệt trùng khớp',
              desc: 'Loại bỏ spam/vu khống trước khi nâng trạng thái lên Đã xác minh.',
            },
            {
              step: 'Bước 4',
              title: 'Hỗ trợ đính chính',
              desc: 'Tiếp nhận khiếu nại từ chủ sở hữu hợp pháp qua biểu mẫu bên dưới.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3.5 space-y-1"
            >
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {item.step}
              </span>
              <h3 className="font-bold text-[var(--text-primary)]">{item.title}</h3>
              <p className="text-xs text-[var(--text-secondary)]">{item.desc}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 7. Real Appeal Form */}
      <AppealForm />
    </div>
  );
}
