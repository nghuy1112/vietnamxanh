import * as React from 'react';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { cn } from '@/lib/utils/cn';

interface BrandLogoProps {
  className?: string;
  showText?: boolean;
  lightText?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({
  className,
  showText = true,
  lightText = true,
  size = 'md',
}: BrandLogoProps) {
  const imgHeightClass =
    size === 'sm' ? 'h-8' : size === 'lg' ? 'h-11' : 'h-9 sm:h-10';

  return (
    <div className={cn('inline-flex items-center gap-2.5 shrink-0', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt={`Logo ${BRAND_CONFIG.displayName}`}
        className={cn(imgHeightClass, 'w-auto object-contain select-none')}
      />
      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-bold tracking-tight',
              size === 'lg' ? 'text-xl' : 'text-base sm:text-lg',
              lightText ? 'text-white' : 'text-[#102f35] dark:text-white'
            )}
          >
            Việt Nam{' '}
            <span className="text-[#1db66b]">Xanh</span>
          </span>
        </div>
      )}
    </div>
  );
}
