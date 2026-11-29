import type { Metadata } from 'next';
import { SubmitReportForm } from '@/components/reports/submit-report-form';

export const metadata: Metadata = {
  title: 'Gửi báo cáo lừa đảo',
  description:
    'Đóng góp thông tin website giả mạo, số điện thoại hoặc tài khoản ngân hàng có dấu hiệu lừa đảo để cảnh báo cộng đồng.',
};

interface SubmitReportPageProps {
  searchParams: Promise<{ url?: string }>;
}

export default async function SubmitReportPage({
  searchParams,
}: SubmitReportPageProps) {
  const params = await searchParams;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Gửi phản ánh lừa đảo mới
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)]">
          Mỗi báo cáo chính xác kèm mô tả rõ ràng sẽ giúp cộng đồng nhận diện sớm các chiến dịch giả mạo mới. Phản ánh mới sẽ ở trạng thái chờ kiểm duyệt trước khi xác minh chính thức.
        </p>
      </div>

      <SubmitReportForm initialUrl={params.url ?? ''} />
    </div>
  );
}
