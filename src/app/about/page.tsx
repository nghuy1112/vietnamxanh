import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Bot,
  Compass,
  Globe,
  Landmark,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BRAND_CONFIG } from '@/lib/constants/brand';

export const metadata: Metadata = {
  title: 'Giới thiệu hệ sinh thái',
  description:
    'Tìm hiểu về sứ mệnh, kiến trúc 5 hệ thống cốt lõi và nguyên tắc an toàn của nền tảng Việt Nam Xanh.',
};

const CORE_SYSTEMS = [
  {
    title: '1. Website Scanner',
    desc: 'Kiểm tra URL, chuẩn hóa tên miền, phân giải DNS, kiểm tra chứng chỉ SSL/TLS, ICANN RDAP, ASN và đối chiếu Threat Intelligence thời gian thực.',
    icon: Globe,
  },
  {
    title: '2. Phone Reputation',
    desc: 'Chuẩn hóa số điện thoại Việt Nam, nhận diện nhà mạng và đối chiếu các phản ánh cộng đồng có kiểm duyệt với cơ chế ẩn dữ liệu định danh.',
    icon: Phone,
  },
  {
    title: '3. Bank Account Verification',
    desc: 'Hỗ trợ chọn ngân hàng Việt Nam, kiểm tra định dạng số tài khoản và phân tách rõ xác minh tên chủ tài khoản hợp pháp với đối chiếu gian lận.',
    icon: Landmark,
  },
  {
    title: '4. AI Message & Image Analyzer',
    desc: 'Trích xuất URL/SĐT trong tin nhắn đáng ngờ, quét chéo liên kết tự động và hỗ trợ phân tích đa phương thức khi cấu hình khóa AI.',
    icon: Bot,
  },
  {
    title: '5. Browser Extension (Phase 8)',
    desc: 'Tiện ích trình duyệt Manifest V3 gọn nhẹ giúp cảnh báo trực tiếp 3 mức độ khi truy cập website có dấu hiệu rủi ro.',
    icon: Compass,
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <section className="rounded-3xl bg-[var(--bg-header)] text-white p-8 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/80 px-3 py-1 text-xs font-medium text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Về {BRAND_CONFIG.displayName} ({BRAND_CONFIG.projectCode})
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
          Xây dựng không gian mạng Việt Nam minh bạch và an toàn hơn
        </h1>
        <p className="text-sm sm:text-base text-emerald-100/85 max-w-3xl leading-relaxed">
          {BRAND_CONFIG.displayName} được phát triển với mục tiêu giúp người dùng phổ thông dễ dàng kiểm chứng độ tin cậy của đường dẫn, tin nhắn và thông tin giao dịch trước khi đưa ra quyết định, dựa trên dữ liệu kỹ thuật có thể giải thích được.
        </p>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link href="/scan">
            <Button>Kiểm tra website ngay</Button>
          </Link>
          <Link href="/methodology">
            <Button variant="secondary">Xem phương pháp đánh giá</Button>
          </Link>
        </div>
      </section>

      <section id="extension" className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
          5 Hệ thống cốt lõi của nền tảng
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CORE_SYSTEMS.map((sys) => {
            const Icon = sys.icon;
            return (
              <Card key={sys.title}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2.5 text-base">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {sys.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {sys.desc}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
