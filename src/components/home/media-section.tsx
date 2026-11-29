'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  Database,
  FileText,
  Handshake,
  Lock,
  Scale,
} from 'lucide-react';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { HOME_FAQS } from '@/lib/constants/static-content';
import { cn } from '@/lib/utils/cn';

const QUICK_RESOURCE_LINKS = [
  {
    label: 'Thống kê dữ liệu',
    href: '/reports',
    icon: Database,
  },
  {
    label: 'Điều khoản sử dụng',
    href: '/methodology#terms',
    icon: FileText,
  },
  {
    label: 'Chính sách bảo mật',
    href: '/methodology#privacy',
    icon: Lock,
  },
  {
    label: 'Phương pháp đánh giá',
    href: '/methodology',
    icon: Scale,
  },
];

export function MediaSection() {
  const [openFaqId, setOpenFaqId] = React.useState<string | null>(
    HOME_FAQS[0].id
  );

  return (
    <div className="bg-[#e6f5f6] dark:bg-[#07191c]">
      {/* SECTION 09 — Truyền thông & Độ tin cậy */}
      <section
        id="truyen-thong"
        className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20 pb-12"
      >
        <RevealOnScroll>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column: Heading + Full Brand Text Logo */}
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[#102f35] dark:text-emerald-200">
                  MINH BẠCH &amp; ĐỘ TIN CẬY
                </p>
                <h2 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#10363b] dark:text-white leading-tight">
                  NGUỒN DỮ LIỆU ĐỘC LẬP
                  <span className="block text-[#1db66b]">
                    CHỐNG LỪA ĐẢO TRỰC TUYẾN
                  </span>
                </h2>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#c5e1e4] dark:border-white/15 bg-white p-4 shadow-sm max-w-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo_text.png"
                  alt={`${BRAND_CONFIG.displayName} — Nền tảng cảnh báo và ngăn chặn lừa đảo trực tuyến`}
                  className="h-24 sm:h-28 w-full object-contain"
                />
              </div>
            </div>

            {/* Right Column: Description & CTA */}
            <div className="lg:col-span-6 space-y-5">
              <p className="text-sm sm:text-base text-[#4a6b71] dark:text-emerald-100/80 leading-relaxed">
                {BRAND_CONFIG.displayName} xây dựng quy trình đánh giá dựa hoàn toàn trên bằng chứng kỹ thuật thu thập trực tiếp (DNS, TLS, RDAP, HTTP chỉ đọc), kết hợp cùng dữ liệu cảnh báo mở và phản ánh cộng đồng có kiểm chứng — nói không với dữ liệu giả lập hay suy đoán thiếu căn cứ.
              </p>

              <div
                id="doi-tac"
                className="rounded-xl border border-[#c5e1e4] dark:border-white/10 bg-white/80 dark:bg-[#0d272c] p-4 flex items-start gap-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e6f5f6] dark:bg-[#10363b] text-[#1db66b]">
                  <Handshake className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#102f35] dark:text-white">
                    Khu vực kết nối đối tác &amp; Cộng đồng nghiên cứu
                  </h3>
                  <p className="text-xs text-[#56747a] dark:text-emerald-100/75 leading-relaxed">
                    Chúng tôi không sử dụng biểu trưng của bên thứ ba khi chưa có hợp tác chính thức. Các nhóm nghiên cứu bảo mật và cộng đồng có thể liên hệ đóng góp nguồn dữ liệu qua{' '}
                    <a
                      href={`mailto:${BRAND_CONFIG.contactEmail}`}
                      className="font-semibold text-[#1db66b] hover:underline"
                    >
                      {BRAND_CONFIG.contactEmail}
                    </a>
                    .
                  </p>
                </div>
              </div>

              <div>
                <Link
                  href="/about"
                  className="inline-flex items-center overflow-hidden rounded-md bg-[#1db66b] text-sm font-bold text-white shadow-sm hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]"
                >
                  <span className="px-5 py-3">Tìm hiểu thêm</span>
                  <span className="border-l border-white/25 px-3.5 py-3">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* "Xem Thêm" Quick Links Strip (4 Dark Teal Buttons matching Screenshot #2) */}
      <section className="bg-white dark:bg-[#0b2327] py-12 border-y border-[#d8eff1] dark:border-white/10">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center gap-4 mb-7">
            <span className="h-px w-16 bg-[#c5e1e4] dark:bg-white/15" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-extrabold text-[#10363b] dark:text-white">
              Xem Thêm
            </h2>
            <span className="h-px w-16 bg-[#c5e1e4] dark:bg-white/15" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {QUICK_RESOURCE_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center justify-between gap-3 rounded-md bg-[#10363b] px-4 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#174a51] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]"
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white/10 text-[#4ae293]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-white/75 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact FAQ Accordion */}
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="text-center mb-8 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[#1db66b]">
              Giải đáp minh bạch
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10363b] dark:text-white">
              Câu hỏi thường gặp
            </h2>
          </div>

          <div className="space-y-3">
            {HOME_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-xl border border-[#c5e1e4] dark:border-white/10 bg-white dark:bg-[#0d272c] overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm sm:text-base font-bold text-[#102f35] dark:text-white hover:bg-[#e6f5f6]/50 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-[#56747a] transition-transform duration-200',
                        isOpen && 'rotate-180 text-[#1db66b]'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#d8eff1] dark:border-white/10 px-5 py-4 text-xs sm:text-sm text-[#4a6b71] dark:text-emerald-100/80 leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
}
