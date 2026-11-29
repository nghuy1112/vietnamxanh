'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';

export function DownloadCTASection() {
  const [catFailed, setCatFailed] = React.useState(false);

  return (
    <div className="relative z-10 mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-6 pb-20">
      <RevealOnScroll>
        <div className="relative flex flex-col items-center text-center">
          {/* Concentric Subtle Halo behind Mascot Video */}
          <div className="relative flex h-64 w-64 sm:h-72 sm:w-72 items-center justify-center">
            <div
              className="pointer-events-none absolute inset-0 rounded-full border border-white/[0.05] bg-white/[0.015]"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-6 rounded-full border border-white/[0.07] bg-white/[0.02]"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-12 rounded-full border border-[#1db66b]/20 bg-[#0b282d]/80"
              aria-hidden="true"
            />

            {!catFailed ? (
              <video
                src="/cat.webm"
                poster="/logo.png"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                onError={() => setCatFailed(true)}
                className="relative z-10 h-44 w-44 sm:h-52 sm:w-52 rounded-full object-contain mix-blend-screen pointer-events-none select-none"
                aria-label="Linh vật an ninh mạng Việt Nam Xanh"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/logo.png"
                alt="Biểu tượng Việt Nam Xanh"
                className="relative z-10 h-32 w-32 object-contain"
              />
            )}
          </div>

          {/* 3-line Heading */}
          <div className="mt-4 space-y-1">
            <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-white/90">
              HOÀN TOÀN MIỄN PHÍ
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-white leading-tight">
              BẢO VỆ BẢN THÂN
              <span className="block text-[#1db66b]">NGAY HÔM NAY</span>
            </h2>
          </div>

          <p className="mt-3 max-w-md text-xs sm:text-sm text-white/70">
            Sử dụng công cụ kiểm tra web miễn phí ngay trên trình duyệt hoặc tìm hiểu lộ trình phát hành tiện ích mở rộng Phase 8.
          </p>

          {/* CTA Buttons */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/about#extension"
              className="inline-flex items-center overflow-hidden rounded-md bg-[#1db66b] text-sm font-bold text-white shadow-sm hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="px-5 py-3">Cài đặt tiện ích</span>
              <span className="border-l border-white/25 px-3.5 py-3">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>

            <Link
              href="/scan"
              className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]"
            >
              Kiểm tra trên web ngay
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  );
}
