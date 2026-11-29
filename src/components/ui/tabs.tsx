'use client';

import * as React from 'react';
import { cn } from '@/lib/utils/cn';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badgeText?: string;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  variant?: 'pills' | 'dark-bar';
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  variant = 'pills',
}: TabsProps<T>) {
  const buttonRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (index + 1) % options.length;
      onChange(options[next].id);
      buttonRefs.current[next]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (index - 1 + options.length) % options.length;
      onChange(options[prev].id);
      buttonRefs.current[prev]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex flex-wrap gap-1.5',
        variant === 'dark-bar'
          ? 'rounded-xl bg-teal-950/80 p-1.5 border border-emerald-500/20'
          : 'rounded-xl bg-[var(--bg-surface-muted)] p-1.5 border border-[var(--border-subtle)]',
        className
      )}
    >
      {options.map((tab, index) => {
        const isActive = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            role="tab"
            type="button"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400',
              variant === 'dark-bar'
                ? isActive
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-emerald-100/80 hover:text-white hover:bg-white/10'
                : isActive
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badgeText && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                  isActive
                    ? 'bg-black/15 text-current'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                )}
              >
                {tab.badgeText}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
