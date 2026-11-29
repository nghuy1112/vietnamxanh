'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DonutStatsChart } from '@/components/charts/donut-stats-chart';
import { RevealOnScroll } from '@/components/common/reveal-on-scroll';

interface LiveStatsPayload {
  totalIndicators: number;
  openPhishCount: number;
  storedScansCount: number;
  storedReportsCount: number;
}

export function StatisticsSection() {
  const [stats, setStats] = React.useState<LiveStatsPayload | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveStatsPayload | null) => {
        if (active && data) setStats(data);
      })
      .catch(() => {
        // Leave null to show transparent updating status
      });
    return () => {
      active = false;
    };
  }, []);

  const totalLabel = stats
    ? stats.totalIndicators.toLocaleString('vi-VN')
    : 'Đang cập nhật';

  const segments = stats
    ? [
        {
          label: 'URL Phishing từ OpenPhish Live Feed',
          value: Math.max(1, stats.openPhishCount),
          color: '#f04f45',
        },
        {
          label: 'Phiên quét website trực tiếp',
          value: stats.storedScansCount,
          color: '#1db66b',
        },
        {
          label: 'Phản ánh cộng đồng',
          value: stats.storedReportsCount,
          color: '#f4c45e',
        },
      ]
    : [
        {
          label: 'Đang đồng bộ dữ liệu trực tiếp',
          value: 1,
          color: '#1db66b',
        },
      ];

  return (
    <div className="relative z-10 mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20 pb-12">
      <RevealOnScroll>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-white">
                THỐNG KÊ
              </p>
              <h2 className="text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-white leading-[1.15]">
                NHỮNG CON
                <span className="block text-[#f04f45]">SỐ BIẾT NÓI...</span>
              </h2>
            </div>

            <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-lg">
              Số liệu được truy vấn trực tiếp từ nguồn dữ liệu phishing công khai OpenPhish đang hoạt động, kết hợp cùng lịch sử kiểm tra website và báo cáo cộng đồng do người dùng đóng góp tại thời điểm hiện tại.
            </p>

            {/* Transparent Real-Time Breakdown */}
            <div className="grid grid-cols-3 gap-3 max-w-lg pt-1">
              <div className="rounded-lg border border-white/10 bg-[#0d2b30] p-3">
                <span className="block text-[11px] text-white/65">OpenPhish Feed</span>
                <span className="mt-0.5 block font-mono text-lg sm:text-xl font-bold text-[#f04f45]">
                  {stats ? stats.openPhishCount.toLocaleString('vi-VN') : '--'}
                </span>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0d2b30] p-3">
                <span className="block text-[11px] text-white/65">Đã kiểm tra</span>
                <span className="mt-0.5 block font-mono text-lg sm:text-xl font-bold text-[#1db66b]">
                  {stats ? stats.storedScansCount.toLocaleString('vi-VN') : '--'}
                </span>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0d2b30] p-3">
                <span className="block text-[11px] text-white/65">Báo cáo gửi lên</span>
                <span className="mt-0.5 block font-mono text-lg sm:text-xl font-bold text-[#f4c45e]">
                  {stats ? stats.storedReportsCount.toLocaleString('vi-VN') : '--'}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href="/reports"
                className="inline-flex items-center overflow-hidden rounded-md bg-[#1db66b] text-sm font-bold text-white shadow-sm hover:bg-[#159458] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span className="px-5 py-3">Tìm hiểu thêm</span>
                <span className="border-l border-white/25 px-3.5 py-3">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </div>

          {/* Right Column: Live Donut Chart */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center">
            <DonutStatsChart
              totalLabel={totalLabel}
              caption="dữ liệu & chỉ báo thời gian thực"
              segments={segments}
            />
          </div>
        </div>
      </RevealOnScroll>
    </div>
  );
}
