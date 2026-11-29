import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, SearchCheck, ShieldBan, ShieldQuestion } from 'lucide-react';
import { ScanResultView } from '@/components/risk/scan-result-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getScanJobBundleById } from '@/lib/services/scan-repository';
import { getRealScanReportById } from '@/lib/services/storage-service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Phân tích website thống nhất',
  description:
    'Báo cáo thống nhất kết hợp Threat Intelligence, Domain Forensics, Browser Analysis và AI đánh giá dựa trên bằng chứng.',
};

interface ResultPageProps {
  params: Promise<{ id: string }>;
}

export default async function ScanResultPage({ params }: ResultPageProps) {
  const { id } = await params;
  const bundle = await getScanJobBundleById(id);
  const report = bundle?.report ?? (await getRealScanReportById(id));

  if (!report && bundle && (bundle.job.status === 'BLOCKED' || bundle.job.status === 'FAILED')) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <Card className="border-rose-500/40">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <ShieldBan className="h-5 w-5" aria-hidden="true" />
                Yêu cầu quét bị từ chối hoặc thất bại ({bundle.job.status})
              </CardTitle>
              <Badge variant="rose">{bundle.job.errorCode ?? bundle.job.status}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--text-primary)]">
              {bundle.job.errorMessage ?? 'Không thể thực hiện quét URL này do vi phạm chính sách bảo mật.'}
            </p>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 space-y-2 text-xs">
              <p className="font-bold text-[var(--text-secondary)]">
                Nhật ký xử lý Scan Job ({bundle.job.id}):
              </p>
              {bundle.events.map((ev) => (
                <p key={ev.seq} className="font-mono text-[var(--text-primary)]">
                  [{ev.status}] {ev.message}
                </p>
              ))}
            </div>
            <div className="flex gap-3 pt-2">
              <Link href="/scan">
                <Button>
                  <SearchCheck className="h-4 w-4" aria-hidden="true" />
                  Kiểm tra URL khác
                </Button>
              </Link>
              <Link href="/">
                <Button variant="outline">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Về trang chủ
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <ShieldQuestion className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          Không tìm thấy mã báo cáo: <span className="font-mono">{id}</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Báo cáo có thể chưa được tạo hoặc đã hết hạn lưu trữ. Hãy nhập URL để hệ thống thực hiện kiểm tra trực tiếp.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Về trang chủ
            </Button>
          </Link>
          <Link href="/scan">
            <Button>
              <SearchCheck className="h-4 w-4" aria-hidden="true" />
              Kiểm tra URL mới
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ScanResultView
      initialReport={report}
      initialJobStatus={bundle?.job.status ?? 'COMPLETED'}
    />
  );
}
