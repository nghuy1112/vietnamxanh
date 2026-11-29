'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';
import { LAPTOP_FEATURE_SLIDES } from '@/lib/constants/static-content';
import { cn } from '@/lib/utils/cn';

export function FeaturesSection() {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const touchStartX = React.useRef<number | null>(null);

  const total = LAPTOP_FEATURE_SLIDES.length;
  const activeSlide = LAPTOP_FEATURE_SLIDES[activeIndex];
  const nextSlide = LAPTOP_FEATURE_SLIDES[(activeIndex + 1) % total];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  return (
    <section className="bg-[#e6f5f6] dark:bg-[#07191c] py-16 sm:py-24 overflow-hidden">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          {/* Centered Heading */}
          <div className="text-center space-y-1 mb-12">
            <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[#102f35] dark:text-emerald-200">
              CHỨC NĂNG
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#10363b] dark:text-white leading-tight">
              MỘT NỀN TẢNG
              <span className="block text-[#1db66b]">NHIỀU CHỨC NĂNG</span>
            </h2>
          </div>

          {/* Laptop Frame Container */}
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Các chức năng chính của Việt Nam Xanh"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative mx-auto max-w-[820px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] rounded-2xl"
          >
            {/* Laptop Lid & Screen */}
            <div className="relative rounded-t-2xl border-[10px] sm:border-[14px] border-[#263238] bg-[#f4fbfb] dark:bg-[#0d272c] px-4 pt-8 pb-10 sm:px-10 sm:pt-10 sm:pb-12 shadow-2xl">
              {/* Webcam Dot */}
              <span
                className="absolute top-1.5 left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-slate-500/70"
                aria-hidden="true"
              />

              {/* Feature Slider Content Row */}
              <div className="relative flex items-center justify-center gap-4">
                {/* Left Button */}
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Chức năng trước"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c5e1e4] dark:border-white/15 bg-white dark:bg-[#10363b] text-[#10363b] dark:text-white shadow-sm hover:bg-[#1db66b] hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                {/* Active Feature Card */}
                <div className="w-full max-w-[420px] rounded-xl border border-[#d8eff1] dark:border-white/10 bg-white dark:bg-[#10363b] p-6 sm:p-8 text-center shadow-lg transition-all duration-300">
                  <div className="mx-auto mb-5 flex h-36 w-full items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeSlide.svgPath}
                      alt={activeSlide.title}
                      className="h-32 sm:h-36 w-auto max-w-full object-contain"
                    />
                  </div>

                  <span className="inline-block rounded-full bg-[#e6f5f6] dark:bg-[#0b282d] px-3 py-1 text-[11px] font-semibold text-[#1db66b] mb-3">
                    {activeSlide.statusNote}
                  </span>

                  <h3 className="text-lg sm:text-xl font-bold text-[#102f35] dark:text-white">
                    {activeSlide.title}
                  </h3>

                  <p className="mt-2.5 text-xs sm:text-sm text-[#4a6b71] dark:text-emerald-100/80 leading-relaxed min-h-[60px]">
                    {activeSlide.description}
                  </p>

                  <div className="mt-5">
                    <Link
                      href={activeSlide.href}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1db66b] hover:text-[#159458] hover:underline"
                    >
                      Trải nghiệm ngay
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* Next Card Peeking Preview on Desktop (subtle, matching screenshot) */}
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label={`Chuyển sang chức năng ${nextSlide.title}`}
                  className="hidden md:flex w-44 shrink-0 flex-col items-center justify-center rounded-xl border border-[#d8eff1]/80 dark:border-white/10 bg-white/75 dark:bg-[#10363b]/60 p-4 text-center opacity-70 hover:opacity-100 shadow-sm transition-all cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={nextSlide.svgPath}
                    alt={nextSlide.title}
                    className="h-16 w-auto object-contain mb-3"
                  />
                  <span className="text-xs font-bold text-[#102f35] dark:text-white line-clamp-2">
                    {nextSlide.title}
                  </span>
                </button>

                {/* Right Button */}
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Chức năng tiếp theo"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c5e1e4] dark:border-white/15 bg-white dark:bg-[#10363b] text-[#10363b] dark:text-white shadow-sm hover:bg-[#1db66b] hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Quick Feature Pills inside Laptop */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {LAPTOP_FEATURE_SLIDES.map((slide, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-current={isActive ? 'true' : undefined}
                      className={cn(
                        'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                        isActive
                          ? 'bg-[#1db66b] text-white'
                          : 'bg-[#e6f5f6] dark:bg-[#081d21] text-[#4a6b71] dark:text-emerald-200/80 hover:bg-[#d2ecee]'
                      )}
                    >
                      {slide.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Laptop Base Lip */}
            <div className="mx-auto h-4 sm:h-5 w-[106%] -ml-[3%] rounded-b-xl bg-gradient-to-b from-[#cfd8dc] to-[#90a4ae] dark:from-[#37474f] dark:to-[#263238] shadow-md flex items-center justify-center">
              <div className="h-1 w-20 rounded-full bg-black/20" />
            </div>

            {/* Dots */}
            <div className="mt-6 flex items-center justify-center gap-2">
              {LAPTOP_FEATURE_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Chọn slide ${idx + 1}: ${slide.title}`}
                  className={cn(
                    'h-2.5 rounded-full transition-all duration-200 cursor-pointer',
                    idx === activeIndex
                      ? 'w-7 bg-[#1db66b]'
                      : 'w-2.5 bg-[#9ec5c8] dark:bg-white/25'
                  )}
                />
              ))}
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
