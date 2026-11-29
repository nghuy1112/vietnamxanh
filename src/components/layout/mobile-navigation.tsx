'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bot, Flag, Moon, ShieldCheck, Sun } from 'lucide-react';
import { MAIN_NAV_ITEMS } from '@/lib/constants/brand';
import { cn } from '@/lib/utils/cn';
import { useTheme } from './theme-provider';

interface MobileNavigationProps {
  open: boolean;
  pathname: string;
  onClose: () => void;
}

export function MobileNavigation({
  open,
  pathname,
  onClose,
}: MobileNavigationProps) {
  const { theme, toggleTheme } = useTheme();

  if (!open) return null;

  return (
    <div
      id="mobile-navigation-drawer"
      className="lg:hidden border-t border-white/10 bg-[#0b282d] px-4 py-4 space-y-4 shadow-2xl"
    >
      <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
        {MAIN_NAV_ITEMS.map((item) => {
          const baseHref = item.href.split('#')[0].split('?')[0];
          const isActive =
            !item.href.includes('#') &&
            (baseHref === ''
              ? pathname === '/'
              : pathname.startsWith(baseHref));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                'rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-[#1db66b]/20 text-[#4ae293]'
                  : 'text-white/90 hover:bg-white/10'
              )}
            >
              {item.label}
            </Link>
          );
        })}
        <Link
          href="/reports"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium text-white/90 hover:bg-white/10"
        >
          <span className="h-2 w-2 rounded-full bg-[#f04f45] animate-pulse" aria-hidden="true" />
          Trực tiếp
        </Link>
      </nav>

      <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3.5 py-2">
        <span className="text-xs text-white/80">Chế độ hiển thị</span>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Sáng
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              Tối
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/10">
        <Link
          href="/scan?tab=message"
          onClick={onClose}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1db66b] px-3 text-xs font-semibold text-white hover:bg-[#159458]"
        >
          <Bot className="h-4 w-4" aria-hidden="true" />
          AI Tư vấn
        </Link>
        <Link
          href="/scan"
          onClick={onClose}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1db66b] px-3 text-xs font-semibold text-white hover:bg-[#159458]"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Bảo vệ ngay
        </Link>
        <Link
          href="/reports/submit"
          onClick={onClose}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1db66b] px-3 text-xs font-semibold text-white hover:bg-[#159458]"
        >
          <Flag className="h-4 w-4" aria-hidden="true" />
          Báo cáo
        </Link>
      </div>
    </div>
  );
}
