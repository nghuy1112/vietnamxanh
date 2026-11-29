import * as React from 'react';
import { Radio } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { Badge } from './badge';

interface LiveBannerProps {
  title?: string;
  description: string;
  className?: string;
}

export function LiveBanner({
  title = 'Kiểm chứng dữ liệu thời gian thực',
  description,
  className,
}: LiveBannerProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/35 dark:text-emerald-100',
        className
      )}
    >
      <div className="flex items-center gap-2.5 shrink-0">
        <Radio className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
        <Badge variant="emerald">LIVE</Badge>
      </div>
      <div className="min-w-0">
        <span className="font-semibold">{title}: </span>
        <span className="text-emerald-900/90 dark:text-emerald-200/90">
          {description}
        </span>
      </div>
    </div>
  );
}
