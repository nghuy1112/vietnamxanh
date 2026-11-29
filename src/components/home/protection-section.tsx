import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  BookOpen,
  Flag,
  Newspaper,
  ShieldCheck,
} from 'lucide-react';
import { HERO_QUICK_ACTIONS } from '@/lib/constants/brand';
import { cn } from '@/lib/utils/cn';

const ACTION_STYLE_MAP = {
  emerald: 'bg-[#1db66b] hover:bg-[#159458] text-white',
  amber: 'bg-[#e3b142] hover:bg-[#d19e30] text-white',
  violet: 'bg-[#8f54e8] hover:bg-[#7b42d6] text-white',
  rose: 'bg-[#f05134] hover:bg-[#da4125] text-white',
  sky: 'bg-[#2b95d6] hover:bg-[#1f80bd] text-white',
} as const;

const ACTION_ICON_MAP = {
  'action-scan-web': ShieldCheck,
  'action-report': Newspaper,
  'action-methodology': BookOpen,
  'action-ai': Bot,
  'action-community': Flag,
} as const;

export function ProtectionSection() {
  return (
    <div className="relative z-10 mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8 pb-12">
      <div className="rounded-xl border border-white/10 bg-[#1a4d55] px-6 py-8 sm:px-10 sm:py-10 shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Heading & Description */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-white leading-tight uppercase">
              BẢO VỆ BẢN THÂN{' '}
              <span className="block text-[#1db66b]">NGAY HÔM NAY</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              Việt Nam Xanh hỗ trợ kiểm tra nhanh liên kết web, số điện thoại, tài khoản ngân hàng và nội dung tin nhắn đáng ngờ hoàn toàn miễn phí trước khi bạn giao dịch trực tuyến.
            </p>
          </div>

          {/* Right Column: 5 Color-coded CTA Buttons */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {HERO_QUICK_ACTIONS.map((action) => {
              const Icon = ACTION_ICON_MAP[action.id];
              return (
                <Link
                  key={action.id}
                  href={action.href}
                  className={cn(
                    'group flex h-11 items-center justify-between gap-3 rounded-md px-4 text-xs sm:text-sm font-bold shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                    ACTION_STYLE_MAP[action.tone]
                  )}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{action.label}</span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
