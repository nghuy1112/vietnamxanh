import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { MultiScannerBox } from '@/components/scanner/multi-scanner-box';
import { SearchBar } from '@/components/search/search-bar';
import { LiveBanner } from '@/components/ui/demo-banner';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { ScanTabType } from '@/types/scan';

export const metadata: Metadata = {
  title: 'Kiểm tra lừa đảo trực tuyến',
  description:
    'Tra cứu thời gian thực website, tên miền, số điện thoại, tài khoản ngân hàng và nội dung tin nhắn đáng ngờ.',
};

interface ScanPageProps {
  searchParams: Promise<{ tab?: string; url?: string; q?: string; bank?: string }>;
}

export default async function ScanPage({ searchParams }: ScanPageProps) {
  const params = await searchParams;
  const tabParam = params.tab;
  const validTabs: ScanTabType[] = ['website', 'phone', 'bank', 'message'];
  const initialTab: ScanTabType = validTabs.includes(tabParam as ScanTabType)
    ? (tabParam as ScanTabType)
    : 'website';
  const initialQuery = params.url ?? params.q ?? '';

  return (
    <div className="bg-[#e6f5f6] dark:bg-[#07191c] space-y-8 pb-16">
      {/* Dark Header Strip matching /scan/results/[id] & Reference Screenshot */}
      <section className="bg-[#10363b] text-white py-10 border-b border-white/10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#1db66b]/35 bg-[#0b282d]/80 px-3 py-1 text-xs font-medium text-[#4ae293]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {BRAND_CONFIG.displayName} · Công cụ kiểm tra đa đối tượng
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Kiểm tra lừa đảo, lộ lọt dữ liệu
            </h1>
            <p className="text-xs sm:text-sm text-white/75 max-w-2xl mx-auto">
              Truy vấn trực tiếp dữ liệu DNS, TLS, RDAP, IP/ASN và các nguồn Threat Intelligence công khai mà không thực hiện thao tác xâm nhập hay nhập thông tin nhạy cảm lên trang đích.
            </p>
          </div>

          <div className="mx-auto max-w-2xl">
            <SearchBar
              observeForSticky
              initialType={initialTab}
              initialValue={initialQuery}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-6">
        <MultiScannerBox
          initialTab={initialTab}
          initialUrl={params.url ?? ''}
          initialQuery={params.q ?? ''}
          initialBankCode={params.bank ?? 'VCB'}
        />

        <LiveBanner
          description="Khi bạn kiểm tra URL, hệ thống thực hiện phân giải DNS công khai, kiểm tra chứng chỉ SSL/TLS thực tế, truy vấn ICANN RDAP, ipwho.is, OpenPhish, Cloudflare Security DNS, Quad9 DNS, urlscan.io và crt.sh."
        />
      </div>
    </div>
  );
}
