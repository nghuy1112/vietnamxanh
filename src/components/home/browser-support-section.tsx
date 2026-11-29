import Link from 'next/link';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';
import { SUPPORTED_BROWSERS } from '@/lib/constants/static-content';

export function BrowserSupportSection() {
  return (
    <section className="bg-white dark:bg-[#0b2327] py-12 sm:py-14 border-y border-[#d8eff1] dark:border-white/10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="text-center space-y-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#10363b] dark:text-white tracking-tight">
              Có mặt trên mọi trình duyệt
            </h2>
            <p className="text-xs sm:text-sm text-[#56747a] dark:text-emerald-200/75">
              Lộ trình tiện ích mở rộng Phase 8 — Hiện tại hỗ trợ tra cứu trực tiếp ngay trên mọi trình duyệt web
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 sm:gap-10 lg:gap-14">
            {SUPPORTED_BROWSERS.map((browser) => (
              <Link
                key={browser.id}
                href="/about#extension"
                title={browser.statusNote}
                className="group flex items-center gap-2.5 rounded-lg px-3 py-2 transition-all hover:bg-[#e6f5f6]/60 dark:hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={browser.iconPath}
                  alt={`Biểu tượng trình duyệt ${browser.name}`}
                  className="h-8 w-8 sm:h-9 sm:w-9 object-contain grayscale opacity-75 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-200"
                />
                <div className="text-left">
                  <span className="block text-sm sm:text-base font-bold text-[#56747a] dark:text-emerald-100/80 group-hover:text-[#10363b] dark:group-hover:text-white transition-colors">
                    {browser.name}
                  </span>
                  <span className="block text-[10px] text-[#718b91] dark:text-emerald-200/60">
                    Dự kiến hỗ trợ
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
