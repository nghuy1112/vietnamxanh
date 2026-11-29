'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  Filter,
  Flag,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { RISK_LEVEL_CONFIG } from '@/lib/constants/risk-levels';
import { formatDateTimeVi } from '@/lib/utils/cn';
import { CommunityReportItem } from '@/types/report';

interface ReportsApiResponse {
  reports: CommunityReportItem[];
  openPhishActiveCount: number;
  storedReportsCount: number;
  storedScansCount: number;
}

const ITEMS_PER_PAGE = 8;

export function ReportsExplorer() {
  const [data, setData] = React.useState<ReportsApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState('');
  const [targetFilter, setTargetFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [page, setPage] = React.useState(1);
  const [selectedReport, setSelectedReport] = React.useState<CommunityReportItem | null>(
    null
  );

  React.useEffect(() => {
    let active = true;
    fetch('/api/reports')
      .then((res) => {
        if (!res.ok) throw new Error('HTTP error');
        return res.json() as Promise<ReportsApiResponse>;
      })
      .then((payload) => {
        if (active) {
          setData(payload);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Không thể tải dữ liệu cảnh báo từ máy chủ.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.reports.filter((item) => {
      if (targetFilter !== 'all' && item.targetType !== targetFilter) return false;
      if (statusFilter !== 'all' && item.verificationStatus !== statusFilter)
        return false;
      if (!q) return true;
      return (
        item.maskedTargetValue.toLowerCase().includes(q) ||
        item.scamType.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [data, query, targetFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pagedItems = filtered.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Real Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">
                URL Phishing OpenPhish đang hoạt động
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
                {data ? data.openPhishActiveCount.toLocaleString('vi-VN') : '...'}
              </p>
            </div>
            <Database className="h-6 w-6 text-rose-500" aria-hidden="true" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">
                Phản ánh cộng đồng đã tiếp nhận
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {data ? data.storedReportsCount.toLocaleString('vi-VN') : '...'}
              </p>
            </div>
            <Flag className="h-6 w-6 text-emerald-500" aria-hidden="true" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">
                Phiên quét website đã lưu
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
                {data ? data.storedScansCount.toLocaleString('vi-VN') : '...'}
              </p>
            </div>
            <ShieldCheck className="h-6 w-6 text-sky-500" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên miền, mã báo cáo hoặc nội dung..."
              aria-label="Tìm kiếm báo cáo"
              className="pl-10"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              value={targetFilter}
              onChange={(e) => {
                setTargetFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo loại đối tượng"
            >
              <option value="all">Tất cả đối tượng</option>
              <option value="website">Website / Tên miền</option>
              <option value="phone">Số điện thoại</option>
              <option value="bank">Tài khoản ngân hàng</option>
              <option value="message">Tin nhắn / Nội dung</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo trạng thái duyệt"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="verified">Đã xác minh</option>
              <option value="under_review">Đang chờ duyệt</option>
              <option value="insufficient_evidence">Thiếu chứng cứ</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Link href="/reports/submit" className="block">
              <Button className="w-full">
                <Flag className="h-4 w-4" aria-hidden="true" />
                Gửi báo cáo
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : error ? (
        <EmptyState
          title="Không thể tải danh sách cảnh báo"
          description={error}
          icon={<Filter className="h-6 w-6" aria-hidden="true" />}
        />
      ) : pagedItems.length === 0 ? (
        <EmptyState
          title="Chưa có báo cáo nào phù hợp bộ lọc"
          description="Bạn có thể thay đổi từ khóa tìm kiếm hoặc gửi phản ánh mới để đóng góp dữ liệu bảo vệ cộng đồng."
          action={
            <Link href="/reports/submit">
              <Button>Gửi phản ánh đầu tiên</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {pagedItems.map((item) => {
            const riskMeta = RISK_LEVEL_CONFIG[item.riskLevel];
            return (
              <Card key={item.id} className="hover:border-emerald-500/40 transition-colors">
                <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                        {item.id}
                      </span>
                      <Badge variant="neutral">{item.categoryLabel}</Badge>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${riskMeta.badgeClass}`}
                      >
                        {riskMeta.label}
                      </span>
                      <Badge
                        variant={
                          item.verificationStatus === 'verified'
                            ? 'emerald'
                            : item.verificationStatus === 'under_review'
                              ? 'amber'
                              : 'neutral'
                        }
                      >
                        {item.verificationStatus === 'verified'
                          ? 'Đã xác minh'
                          : item.verificationStatus === 'under_review'
                            ? 'Đang chờ duyệt'
                            : 'Chưa đủ chứng cứ'}
                      </Badge>
                    </div>

                    <h3 className="font-mono text-sm sm:text-base font-bold text-[var(--text-primary)] break-all">
                      {item.maskedTargetValue}
                    </h3>

                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] line-clamp-2">
                      {item.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
                      <span>Nhóm hành vi: {item.scamType}</span>
                      <span>Thời gian: {formatDateTimeVi(item.submittedAt)}</span>
                      <span>
                        Nguồn:{' '}
                        {item.source === 'openphish_feed'
                          ? 'OpenPhish Live Feed'
                          : 'Phản ánh cộng đồng'}
                      </span>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedReport(item)}
                    className="shrink-0"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Chi tiết
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-xs sm:text-sm">
          <span className="text-[var(--text-secondary)]">
            Trang {currentPage} / {totalPages} ({filtered.length} bản ghi)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Trước
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Sau
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={selectedReport ? `Chi tiết cảnh báo ${selectedReport.id}` : ''}
        description={selectedReport?.scamType}
      >
        {selectedReport && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-[var(--bg-surface-muted)] p-3.5 space-y-1">
              <span className="text-xs text-[var(--text-secondary)]">
                Đối tượng (đã bảo vệ quyền riêng tư):
              </span>
              <p className="font-mono font-bold break-all">
                {selectedReport.maskedTargetValue}
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-1">Mô tả chi tiết</h4>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {selectedReport.summary}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <span className="text-[var(--text-secondary)] block">Khu vực ghi nhận</span>
                <span className="font-semibold">{selectedReport.affectedRegion}</span>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <span className="text-[var(--text-secondary)] block">Ghi chú kiểm duyệt</span>
                <span className="font-semibold">{selectedReport.moderationNote}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
