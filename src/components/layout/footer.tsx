import Link from 'next/link';
import {
  Database,
  Flag,
  Globe,
  GlobeLock,
  Mail,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { BrandLogo } from './brand-logo';

const ECOSYSTEM_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Kiểm chứng hạ tầng thời gian thực',
    subtitle: 'Truy vấn trực tiếp DNS, TLS 443 và RDAP',
  },
  {
    icon: GlobeLock,
    title: 'Đối chiếu Threat Intelligence mở',
    subtitle: 'OpenPhish, Cloudflare 1.1.1.2, Quad9 & urlscan.io',
  },
  {
    icon: Scale,
    title: 'Minh bạch phương pháp đánh giá',
    subtitle: 'Công khai công thức rủi ro & tiếp nhận đính chính',
  },
];

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#10363b] text-white">
      <div className="mx-auto max-w-[1380px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand & Quick Ecosystem Links */}
          <div className="lg:col-span-4 space-y-5">
            <BrandLogo lightText size="lg" />

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/scan"
                aria-label="Kiểm tra liên kết ngay"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#1db66b] transition-colors"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/reports"
                aria-label="Cơ sở dữ liệu cảnh báo"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#1db66b] transition-colors"
              >
                <Database className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/reports/submit"
                aria-label="Gửi báo cáo lừa đảo"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#1db66b] transition-colors"
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/methodology"
                aria-label="Phương pháp đánh giá"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#1db66b] transition-colors"
              >
                <Scale className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href={`mailto:${BRAND_CONFIG.contactEmail}`}
                aria-label="Gửi email liên hệ"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#1db66b] transition-colors"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-sm">
              {BRAND_CONFIG.organizationLegalNote}
            </p>
          </div>

          {/* Column 2: Structured Info Rows */}
          <div className="lg:col-span-4 space-y-3.5 text-xs sm:text-sm">
            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                LIÊN HỆ
              </span>
              <a
                href={`mailto:${BRAND_CONFIG.contactEmail}`}
                className="col-span-8 text-[#4ae293] hover:underline break-all"
              >
                {BRAND_CONFIG.contactEmail}
              </a>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                DỰ ÁN
              </span>
              <span className="col-span-8 text-white/85">
                Nền tảng {BRAND_CONFIG.displayName} — Kiểm tra lừa đảo trực tuyến
              </span>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                PHẢN ÁNH
              </span>
              <Link
                href="/reports/submit"
                className="col-span-8 text-[#4ae293] hover:underline"
              >
                Tiếp nhận báo cáo nghi vấn cộng đồng
              </Link>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                KHIẾU NẠI
              </span>
              <Link
                href="/methodology#appeal"
                className="col-span-8 text-white/85 hover:text-[#4ae293] transition-colors"
              >
                Gửi yêu cầu xem xét lại kết quả
              </Link>
            </div>
          </div>

          {/* Column 3: Standard Verification Cards */}
          <div className="lg:col-span-4 space-y-3">
            {ECOSYSTEM_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 rounded-lg border border-white/10 bg-[#0b282d]/70 p-2.5"
                >
                  <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-md bg-white text-[#10363b] shadow-xs">
                    <Icon className="h-5 w-5 text-[#1db66b]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-white/70 truncate">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Copyright & Legal Links Bar */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/65">
          <p>
            Bản quyền &copy; {new Date().getFullYear()} {BRAND_CONFIG.displayName}. Hệ thống phân tích dữ liệu bảo mật công khai.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/methodology#privacy" className="hover:text-[#4ae293] transition-colors">
              Chính sách bảo mật
            </Link>
            <Link href="/methodology#terms" className="hover:text-[#4ae293] transition-colors">
              Điều khoản sử dụng
            </Link>
            <Link href="/methodology" className="hover:text-[#4ae293] transition-colors">
              Phương pháp đánh giá
            </Link>
            <Link href="/about" className="hover:text-[#4ae293] transition-colors">
              Giới thiệu
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
