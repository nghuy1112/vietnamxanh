import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';
import { TiltCard3D } from '@/components/common/tilt-card-3d';
import { BRAND_CONFIG } from '@/lib/constants/brand';

export function HowItWorksSection() {
  return (
    <section className="bg-[#e6f5f6] dark:bg-[#07191c] py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Column: Real Việt Nam Xanh 3-Warning-Levels Asset (public/banner.png) */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <TiltCard3D maxTiltDeg={4} className="w-full max-w-[460px] p-2">
                <div className="relative flex w-full items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/banner.png"
                    alt="Sơ đồ 3 mức cảnh báo của Việt Nam Xanh: An toàn (xanh lá), Cẩn thận (vàng), Nguy hiểm (đỏ)"
                    className="h-auto max-h-[480px] w-full object-contain drop-shadow-md"
                  />
                </div>
              </TiltCard3D>
            </div>

            {/* Right Column: Content & CTA */}
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-4">
                <span className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[#102f35] dark:text-emerald-200 whitespace-nowrap">
                  CÁCH HOẠT ĐỘNG
                </span>
                <span
                  className="h-px flex-1 bg-[#9fc6ca] dark:bg-white/20"
                  aria-hidden="true"
                />
              </div>

              <h2 className="text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#10363b] dark:text-white leading-[1.15]">
                AN TÂM TRÊN{' '}
                <span className="block text-[#1db66b]">MỌI NGÕ NGÁCH</span>
              </h2>

              <p className="text-sm sm:text-base text-[#4a6b71] dark:text-emerald-100/80 leading-relaxed max-w-xl">
                {BRAND_CONFIG.displayName} đối chiếu dữ liệu tên miền, bản ghi DNS, chứng chỉ SSL/TLS, nguồn cảnh báo quốc tế và phản ánh cộng đồng để đưa ra 3 mức cảnh báo trực quan: <strong>An toàn</strong>, <strong>Cẩn thận</strong> &amp; <strong>Nguy hiểm</strong> — luôn minh bạch khi chưa đủ dữ liệu.
              </p>

              {/* Compact 3 Status Legend Pills */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1fb66b]/30 bg-white dark:bg-[#0d272c] px-3 py-1.5 text-xs font-semibold text-[#102f35] dark:text-white shadow-2xs">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1fb66b]" aria-hidden="true" />
                  An toàn (Rủi ro thấp)
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#f4c45e]/40 bg-white dark:bg-[#0d272c] px-3 py-1.5 text-xs font-semibold text-[#102f35] dark:text-white shadow-2xs">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#f4c45e]" aria-hidden="true" />
                  Cẩn thận (Có lưu ý)
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#f04f45]/40 bg-white dark:bg-[#0d272c] px-3 py-1.5 text-xs font-semibold text-[#102f35] dark:text-white shadow-2xs">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#f04f45]" aria-hidden="true" />
                  Nguy hiểm (Phát hiện đe dọa)
                </span>
              </div>

              <div className="pt-2">
                <Link
                  href="/methodology"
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
      </div>
    </section>
  );
}
