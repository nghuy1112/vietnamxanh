import type { Metadata } from 'next';
import { ReportsExplorer } from '@/components/reports/reports-explorer';
import { LiveBanner } from '@/components/ui/demo-banner';

export const metadata: Metadata = {
  title: 'Báo cáo cộng đồng & Dữ liệu cảnh báo',
  description:
    'Tra cứu phản ánh lừa đảo từ cộng đồng và dữ liệu Threat Intelligence công khai OpenPhish.',
};

export default function ReportsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Cơ sở dữ liệu cảnh báo &amp; Phản ánh cộng đồng
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-3xl">
          Tổng hợp nguồn dữ liệu giả mạo công khai từ OpenPhish theo thời gian thực cùng các phản ánh do người dùng đóng góp. Số điện thoại và số tài khoản cá nhân luôn được che một phần để tuân thủ quyền riêng tư.
        </p>
      </div>

      <LiveBanner
        title="Bảo vệ dữ liệu cá nhân"
        description="Hệ thống tự động ẩn ký tự giữa của số điện thoại và số tài khoản ngân hàng khi hiển thị công khai, đồng thời tách biệt phản ánh đang chờ duyệt với dữ liệu đã xác minh."
      />

      <ReportsExplorer />
    </div>
  );
}
