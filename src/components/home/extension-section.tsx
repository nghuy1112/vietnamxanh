'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';
import { TiltCard3D } from '@/components/common/tilt-card-3d';
import { DEVICE_CAROUSEL_SLIDES } from '@/lib/constants/static-content';
import { cn } from '@/lib/utils/cn';

export function ExtensionSection() {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [earthVideoFailed, setEarthVideoFailed] = React.useState(false);
  const touchStartX = React.useRef<number | null>(null);

  const totalSlides = DEVICE_CAROUSEL_SLIDES.length;
  const activeSlide = DEVICE_CAROUSEL_SLIDES[activeIndex];

  const handlePrev = React.useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const handleNext = React.useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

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
    <section
      id="tien-ich-mien-phi"
      className="bg-[#e6f5f6] dark:bg-[#07191c] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Heading, Earth Around Video & CTA */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#102f35] dark:text-emerald-200">
                  TIỆN ÍCH MIỄN PHÍ
                </p>
                <h2 className="text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#10363b] dark:text-white leading-tight">
                  AN TOÀN{' '}
                  <span className="block text-[#1db66b]">TRONG TẦM TAY</span>
                </h2>
              </div>

              {/* Earth Around Video inside framed circular dark sphere */}
              <div className="flex justify-center lg:justify-start py-1">
                <div className="relative flex h-48 w-48 sm:h-56 sm:w-56 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#0f393f] to-[#071e22] shadow-xl ring-4 ring-[#1db66b]/20">
                  {!earthVideoFailed ? (
                    <video
                      src="/vietnamxanh_earth-around.mp4"
                      poster="/logo.png"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      onError={() => setEarthVideoFailed(true)}
                      className="h-[112%] w-[112%] object-cover mix-blend-screen pointer-events-none select-none"
                      aria-label="Hoạt ảnh quả địa cầu được bảo vệ bởi Việt Nam Xanh"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src="/logo.png"
                      alt="Việt Nam Xanh bảo vệ đa thiết bị"
                      className="h-28 w-28 object-contain"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-base sm:text-lg font-bold text-[#102f35] dark:text-white">
                  {activeSlide.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4a6b71] dark:text-emerald-100/80 leading-relaxed">
                  {activeSlide.description}
                </p>
              </div>

              <div className="space-y-2.5">
                <Link
                  href={activeSlide.ctaHref}
                  className="inline-flex items-center overflow-hidden rounded-md bg-[#1db66b] text-sm font-bold text-white shadow-sm hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]"
                >
                  <span className="px-5 py-3">{activeSlide.ctaLabel}</span>
                  <span className="border-l border-white/25 px-3.5 py-3">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
                <p className="text-[11px] text-[#56747a] dark:text-emerald-200/70">
                  Sử dụng ngay công cụ tra cứu web trực tiếp — Tiện ích trình duyệt dự kiến ra mắt ở Phase 8.
                </p>
              </div>
            </div>

            {/* Right Column: Interactive Device Carousel */}
            <div className="lg:col-span-7">
              <div
                role="region"
                aria-roledescription="carousel"
                aria-label="Thiết bị hỗ trợ Việt Nam Xanh"
                tabIndex={0}
                onKeyDown={handleKeyDown}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] rounded-2xl"
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Previous Button */}
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Thiết bị trước"
                    className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#c5e1e4] dark:border-white/15 bg-white/85 dark:bg-[#10363b] text-[#10363b] dark:text-white shadow-sm hover:bg-white dark:hover:bg-[#164950] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>

                  {/* Slide Track */}
                  <div className="flex-1 overflow-hidden">
                    <div
                      className="flex transition-transform duration-500 ease-out"
                      style={{
                        transform: `translateX(-${activeIndex * 100}%)`,
                      }}
                    >
                      {DEVICE_CAROUSEL_SLIDES.map((slide) => (
                        <div
                          key={slide.id}
                          className="w-full shrink-0 flex flex-col items-center justify-center px-2 py-2"
                        >
                          {/* Note: PNG assets in public/ already contain concentric green rings & badges, so we render clean object-contain without redundant rings */}
                          <TiltCard3D maxTiltDeg={5} className="inline-flex p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={slide.imagePath}
                              alt={`${slide.title} - ${slide.subtitle}`}
                              className="h-72 sm:h-96 w-auto max-w-full object-contain drop-shadow-md"
                            />
                          </TiltCard3D>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Next Button */}
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Thiết bị tiếp theo"
                    className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#c5e1e4] dark:border-white/15 bg-white/85 dark:bg-[#10363b] text-[#10363b] dark:text-white shadow-sm hover:bg-white dark:hover:bg-[#164950] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Pagination Dots */}
                <div className="mt-4 flex items-center justify-center gap-2.5">
                  {DEVICE_CAROUSEL_SLIDES.map((slide, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Chọn thiết bị ${idx + 1}: ${slide.title}`}
                        aria-current={isActive ? 'true' : undefined}
                        className={cn(
                          'h-2.5 rounded-full transition-all duration-200 cursor-pointer',
                          isActive
                            ? 'w-7 bg-[#1db66b]'
                            : 'w-2.5 bg-[#9ec5c8] dark:bg-white/25 hover:bg-[#1db66b]/60'
                        )}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
