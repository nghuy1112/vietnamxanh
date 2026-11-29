'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { useSearchContext } from '@/context/search-context';
import { BRAND_CONFIG, MAIN_NAV_ITEMS } from '@/lib/constants/brand';
import { cn } from '@/lib/utils/cn';
import { BrandLogo } from './brand-logo';
import { MobileNavigation } from './mobile-navigation';
import { StickySearchBar } from './sticky-search-bar';
import { useTheme } from './theme-provider';

function VietnamFlagSvg() {
  return (
    <svg
      viewBox="0 0 24 16"
      className="h-3.5 w-5 rounded-[2px] shadow-xs"
      aria-hidden="true"
    >
      <rect width="24" height="16" fill="#DA251D" />
      <polygon
        points="12,3.2 13.1,6.6 16.7,6.6 13.8,8.7 14.9,12.1 12,10 9.1,12.1 10.2,8.7 7.3,6.6 10.9,6.6"
        fill="#FFFF00"
      />
    </svg>
  );
}

export function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const { isMobileMenuOpen, setMobileMenuOpen } = useSearchContext();
  const [lang, setLang] = React.useState<'vi' | 'en'>('vi');

  React.useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname, setMobileMenuOpen]);

  React.useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen, setMobileMenuOpen]);

  const handleLanguageToggle = () => {
    const next = lang === 'vi' ? 'en' : 'vi';
    setLang(next);
    pushToast({
      tone: 'info',
      title: next === 'en' ? 'Ngôn ngữ Tiếng Anh đang phát triển' : 'Đã chọn Tiếng Việt',
      message:
        'Giao diện hiện tại hiển thị Tiếng Việt chuẩn. Phiên bản đa ngôn ngữ đang được hoàn thiện.',
    });
  };

  return (
    <div className="sticky top-0 z-[100] w-full">
      <header className="relative z-50 border-b border-white/10 bg-gradient-to-b from-[#134248] to-[#10363b] text-white shadow-sm">
        <div className="mx-auto flex h-[68px] max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo */}
          <Link
            href="/"
            className="rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] shrink-0"
            aria-label={`${BRAND_CONFIG.displayName} - Trang chủ`}
          >
            <BrandLogo lightText size="sm" />
          </Link>

          {/* Center: Navigation Links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1.5"
          >
            {MAIN_NAV_ITEMS.map((item) => {
              const baseHref = item.href.split('#')[0].split('?')[0];
              const isActive =
                baseHref === '/'
                  ? pathname === '/'
                  : pathname === baseHref ||
                    (baseHref !== '' && pathname.startsWith(baseHref));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'whitespace-nowrap rounded-md px-2 xl:px-2.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]',
                    isActive && !item.href.includes('#')
                      ? 'bg-white/10 text-[#4ae293]'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}

            <Link
              href="/reports"
              className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-white/10 bg-[#0b282d]/80 px-2.5 py-1 text-[12px] font-semibold text-white/95 hover:bg-[#0b282d] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b]"
              title="Dữ liệu cảnh báo cập nhật trực tiếp"
            >
              <span
                className="h-2 w-2 rounded-full bg-[#f04f45] animate-pulse"
                aria-hidden="true"
              />
              Trực tiếp
            </Link>
          </nav>

          {/* Right: Language Flag, Theme Switch & 3 CTA Buttons */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLanguageToggle}
              aria-label="Chuyển đổi ngôn ngữ"
              title="Ngôn ngữ: Tiếng Việt"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-xs hover:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] cursor-pointer"
            >
              <VietnamFlagSvg />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Chuyển sang giao diện sáng'
                  : 'Chuyển sang giao diện tối'
              }
              title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/90 hover:bg-white/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/scan?tab=message"
              className="inline-flex h-9 items-center justify-center rounded-md bg-[#1db66b] px-3 text-center text-[12px] font-bold leading-tight text-white shadow-xs hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              AI Tư vấn
            </Link>

            <Link
              href="/scan"
              className="inline-flex h-9 items-center justify-center rounded-md bg-[#1db66b] px-3 text-center text-[12px] font-bold leading-tight text-white shadow-xs hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              Bảo vệ ngay
            </Link>

            <Link
              href="/reports/submit"
              className="inline-flex h-9 items-center justify-center rounded-md bg-[#1db66b] px-3 text-center text-[12px] font-bold leading-tight text-white shadow-xs hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              Báo cáo
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={handleLanguageToggle}
              aria-label="Ngôn ngữ Tiếng Việt"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-xs cursor-pointer"
            >
              <VietnamFlagSvg />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!isMobileMenuOpen)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              aria-label={isMobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1db66b] cursor-pointer"
            >
              {isMobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <MobileNavigation
          open={isMobileMenuOpen}
          pathname={pathname}
          onClose={() => setMobileMenuOpen(false)}
        />
      </header>

      {/* Sticky SearchBar that slides down cleanly when primary SearchBar leaves viewport */}
      <StickySearchBar />
    </div>
  );
}
