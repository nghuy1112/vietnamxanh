import Link from 'next/link';
import { ArrowLeft, SearchCheck, ShieldQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
        <ShieldQuestion className="h-8 w-8" aria-hidden="true" />
      </div>
      <p className="text-xs font-mono font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
        Lỗi 404 — Không tìm thấy tài nguyên
      </p>
      <h1 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
        Đường dẫn bạn tìm không tồn tại
      </h1>
      <p className="mt-3 max-w-lg text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
        Liên kết có thể đã thay đổi hoặc báo cáo kiểm tra bạn yêu cầu không nằm trong danh sách dữ liệu hiện có.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Về trang chủ
          </Button>
        </Link>
        <Link href="/scan">
          <Button variant="primary">
            <SearchCheck className="h-4 w-4" aria-hidden="true" />
            Đi tới trang tra cứu
          </Button>
        </Link>
      </div>
    </div>
  );
}
