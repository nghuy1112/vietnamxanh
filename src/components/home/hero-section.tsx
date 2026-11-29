'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { SearchBar } from '@/components/search/search-bar';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { HeroThreeBackground } from './hero-three-background';
import { ProtectionSection } from './protection-section';

export function HeroSection() {
  const [eyeVideoFailed, setEyeVideoFailed] = React.useState(false);

  const handleScrollToFeatures = () => {
    const el = document.getElementById('tien-ich-mien-phi');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#0b282d] via-[#0d2e34] to-[#10363b] text-white">
      {/* Interactive 3D Hydro Molecular Particle Field reacting to mouse cursor (Three.js) */}
      <HeroThreeBackground />

      {/* Subtle Concentric Circles & Geometric Technology Decor (Vector Only, Non-Emoji) */}
      <svg
        viewBox="0 0 1440 720"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="160" cy="260" r="240" stroke="#1db66b" strokeOpacity="0.14" strokeWidth="1" />
        <circle cx="160" cy="260" r="340" stroke="#1db66b" strokeOpacity="0.08" strokeWidth="1" />
        <circle cx="1080" cy="220" r="210" stroke="#1db66b" strokeOpacity="0.16" strokeWidth="1.2" />
        <circle cx="1080" cy="220" r="310" stroke="#1db66b" strokeOpacity="0.09" strokeWidth="1" strokeDasharray="6 8" />

        {/* Small geometric squares and X accents */}
        <rect x="330" y="62" width="22" height="22" stroke="#1db66b" strokeOpacity="0.45" strokeWidth="1.5" />
        <rect x="200" y="420" width="16" height="16" fill="#1db66b" fillOpacity="0.7" />
        <rect x="255" y="135" width="12" height="12" fill="#f5c151ff" fillOpacity="0.7" />
        <rect x="1180" y="110" width="14" height="14" fill="#1db66b" fillOpacity="0.65" />
        <rect x="1290" y="430" width="16" height="16" fill="#f4c45e" fillOpacity="0.7" />
        <rect x="970" y="510" width="38" height="38" stroke="#1db66b" strokeOpacity="0.25" strokeWidth="1.5" />

        {/* Red X accents */}
        <path d="M120 75L142 97M142 75L120 97" stroke="#f04f45" strokeWidth="4" strokeLinecap="round" />
        <path d="M1220 75L1238 93M1238 75L1220 93" stroke="#f04f45" strokeWidth="3.5" strokeLinecap="round" />
      </svg>

      {/* Top Hero Area */}
      <div className="relative z-10 mx-auto max-w-[1200px] px-4 pt-8 pb-10 sm:px-6 lg:px-8 lg:pt-12 lg:pb-12">
        {/* Top Right Trust Pill */}
        <div className="mb-6 flex justify-end">
          <Link
            href="/methodology"
            className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1 text-[11px] font-bold text-[#10363b] shadow-sm hover:bg-emerald-50 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#1db66b]" aria-hidden="true" />
            Kiểm chứng minh bạch
          </Link>
        </div>

        {/* Main Center + Eye Row */}
        <div className="mx-auto grid max-w-5xl grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left / Center Headline & Primary SearchBar */}
          <div className="lg:col-span-8 text-center lg:text-left space-y-5">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#1db66b]/30 bg-[#1db66b]/10 px-3 py-1 text-xs font-semibold text-[#4ae293]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1db66b]" aria-hidden="true" />
              {BRAND_CONFIG.displayName} · {BRAND_CONFIG.tagline}
            </p>

            <h1 className="text-3xl sm:text-5xl lg:text-[48px] font-extrabold tracking-tight leading-[1.15] uppercase">
              BẠN CÓ ĐANG
              <span className="block mt-1">
                LƯỚT MẠNG{' '}
                <span className="text-[#1db66b]">AN TOÀN?</span>
              </span>
            </h1>

            <p className="mx-auto lg:mx-0 max-w-xl text-sm text-white/75 leading-relaxed">
              Kiểm tra nhanh liên kết website, số điện thoại, tài khoản ngân hàng và nội dung tin nhắn đáng ngờ trước khi bạn nhấp chuột hoặc giao dịch.
            </p>

            <div className="mx-auto lg:mx-0 max-w-xl pt-1">
              <SearchBar observeForSticky />
            </div>
          </div>

          {/* Right Animated Cyber Eye Video (public/vietnamxanh_eye.mp4) */}
          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="relative flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center rounded-full">
              {!eyeVideoFailed ? (
                <video
                  src="/vietnamxanh_eye.mp4"
                  poster="/logo.png"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onError={() => setEyeVideoFailed(true)}
                  className="h-full w-full rounded-full object-contain mix-blend-screen pointer-events-none select-none"
                  aria-label="Hoạt ảnh biểu tượng giám sát an toàn mạng Việt Nam Xanh"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/logo.png"
                  alt="Biểu tượng Việt Nam Xanh"
                  className="h-36 w-36 object-contain"
                />
              )}
            </div>
          </div>
        </div>

        {/* Scroll Indicator & Browser Preview Strip */}
        <div className="mt-10 flex flex-col items-center gap-6">
          <button
            type="button"
            onClick={handleScrollToFeatures}
            className="group flex flex-col items-center gap-2 text-white/75 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] rounded-lg px-3 py-1"
            aria-label="Cuộn xuống xem thêm tính năng"
          >
            {/* Mouse SVG Icon */}
            <svg
              viewBox="0 0 28 42"
              className="h-9 w-6"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="1.5"
                y="1.5"
                width="25"
                height="39"
                rx="12.5"
                stroke="currentColor"
                strokeOpacity="0.65"
                strokeWidth="2"
              />
              <rect
                x="12.5"
                y="9"
                width="3"
                height="7"
                rx="1.5"
                fill="#1db66b"
                className="animate-scroll-wheel"
              />
            </svg>
            <span className="text-[11px] font-medium tracking-wide">
              Tìm hiểu thêm
            </span>
          </button>

          <div className="flex flex-col items-center gap-2.5">
            <span className="text-[11px] font-medium text-white/75">
              Định hướng tích hợp trên
            </span>
            <div className="inline-flex items-center gap-4 rounded-lg border border-white/10 bg-[#081d21]/90 px-4 py-2">
              {[
                { name: 'Chrome', path: '/Chrome.webp' },
                { name: 'Firefox', path: '/Firefox.webp' },
                { name: 'Edge', path: '/edge.webp' },
              ].map((b) => (
                <Link
                  key={b.name}
                  href="/about#extension"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/80 hover:text-white transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={b.path}
                    alt={b.name}
                    className="h-4 w-4 object-contain grayscale brightness-125"
                  />
                  <span>{b.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 02 — Bảo vệ bản thân ngay hôm nay */}
      <ProtectionSection />
    </section>
  );
}
