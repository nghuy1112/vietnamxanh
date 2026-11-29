'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, FileUp, Flag, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { SCAM_CATEGORIES, VIETNAM_BANKS } from '@/lib/constants/banks';
import {
  validateBankAccount,
  validateUrlInput,
  validateVietnamPhone,
} from '@/lib/validators/scan-validators';
import { CommunityReportItem, ReportTargetType } from '@/types/report';

interface SubmitReportFormProps {
  initialUrl?: string;
}

export function SubmitReportForm({ initialUrl = '' }: SubmitReportFormProps) {
  const { pushToast } = useToast();
  const [targetType, setTargetType] = React.useState<ReportTargetType>('website');
  const [targetValue, setTargetValue] = React.useState(initialUrl);
  const [bankCode, setBankCode] = React.useState('VCB');
  const [scamType, setScamType] = React.useState<string>(SCAM_CATEGORIES[0]);
  const [affectedRegion, setAffectedRegion] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [evidenceFiles, setEvidenceFiles] = React.useState<string[]>([]);
  const [confirmedAccuracy, setConfirmedAccuracy] = React.useState(false);

  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [createdReport, setCreatedReport] = React.useState<CommunityReportItem | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (targetType === 'website') {
      const check = validateUrlInput(targetValue);
      if (!check.valid) {
        setError(check.errorMessage ?? 'URL website chưa hợp lệ.');
        return;
      }
    } else if (targetType === 'phone') {
      const check = validateVietnamPhone(targetValue);
      if (!check.valid) {
        setError(check.errorMessage ?? 'Số điện thoại chưa hợp lệ.');
        return;
      }
    } else if (targetType === 'bank') {
      const check = validateBankAccount(bankCode, targetValue);
      if (!check.valid) {
        setError(check.errorMessage ?? 'Số tài khoản chưa hợp lệ.');
        return;
      }
    } else if (targetValue.trim().length < 5) {
      setError('Vui lòng nhập tóm tắt nội dung tin nhắn đáng ngờ.');
      return;
    }

    if (description.trim().length < 20) {
      setError('Vui lòng mô tả chi tiết sự việc (tối thiểu 20 ký tự).');
      return;
    }

    if (!confirmedAccuracy) {
      setError('Vui lòng xác nhận cam kết thông tin phản ánh là trung thực.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          targetValue,
          bankCode: targetType === 'bank' ? bankCode : undefined,
          scamType,
          description,
          affectedRegion,
          evidenceFileNames: evidenceFiles,
          confirmedAccuracy: true,
        }),
      });
      const data = (await res.json()) as {
        report?: CommunityReportItem;
        error?: string;
      };
      if (!res.ok || !data.report) {
        setError(data.error ?? 'Không thể gửi phản ánh.');
        setSubmitting(false);
        return;
      }

      setCreatedReport(data.report);
      pushToast({
        tone: 'success',
        title: 'Đã ghi nhận phản ánh mới',
        message: `Mã hồ sơ: ${data.report.id}`,
      });
    } catch {
      setError('Lỗi kết nối tới máy chủ khi lưu phản ánh.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdReport) {
    return (
      <Card className="border-emerald-500/40">
        <CardContent className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Đã tiếp nhận phản ánh thành công
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
            Mã hồ sơ của bạn là{' '}
            <strong className="font-mono text-[var(--text-primary)]">
              {createdReport.id}
            </strong>
            . Đối tượng hiển thị công khai đã được bảo vệ quyền riêng tư:{' '}
            <strong className="font-mono">{createdReport.maskedTargetValue}</strong>.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/reports">
              <Button>Xem danh sách báo cáo</Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => {
                setCreatedReport(null);
                setTargetValue('');
                setDescription('');
                setEvidenceFiles([]);
                setConfirmedAccuracy(false);
              }}
            >
              Gửi phản ánh khác
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Flag className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          Biểu mẫu phản ánh dấu hiệu lừa đảo
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="report-target-type"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                Loại đối tượng phản ánh
              </label>
              <Select
                id="report-target-type"
                value={targetType}
                onChange={(e) => {
                  setTargetType(e.target.value as ReportTargetType);
                  setError(null);
                }}
              >
                <option value="website">URL / Website</option>
                <option value="phone">Số điện thoại</option>
                <option value="bank">Tài khoản ngân hàng</option>
                <option value="message">Tin nhắn / Nội dung lừa đảo</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-scam-type"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                Nhóm hành vi nghi ngờ
              </label>
              <Select
                id="report-scam-type"
                value={scamType}
                onChange={(e) => setScamType(e.target.value)}
              >
                {SCAM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {targetType === 'bank' && (
            <div className="space-y-1.5">
              <label
                htmlFor="report-bank-code"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                Ngân hàng
              </label>
              <Select
                id="report-bank-code"
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
              >
                {VIETNAM_BANKS.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.shortName} — {bank.fullName}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="report-target-value"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                {targetType === 'website'
                  ? 'Đường dẫn URL / Tên miền'
                  : targetType === 'phone'
                    ? 'Số điện thoại nghi vấn'
                    : targetType === 'bank'
                      ? 'Số tài khoản ngân hàng'
                      : 'Tiêu đề / Tóm tắt tin nhắn'}
              </label>
              <Input
                id="report-target-value"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder={
                  targetType === 'website'
                    ? 'https://...'
                    : targetType === 'phone'
                      ? '09xxxxxxxx'
                      : targetType === 'bank'
                        ? 'Nhập số tài khoản...'
                        : 'Ví dụ: SMS giả mạo khóa tài khoản...'
                }
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-region"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                Khu vực xảy ra sự việc (không bắt buộc)
              </label>
              <Input
                id="report-region"
                value={affectedRegion}
                onChange={(e) => setAffectedRegion(e.target.value)}
                placeholder="Ví dụ: Hà Nội, TP. Hồ Chí Minh..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-description"
              className="text-xs font-semibold text-[var(--text-primary)]"
            >
              Mô tả chi tiết sự việc (tối thiểu 20 ký tự)
            </label>
            <Textarea
              id="report-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả cách thức tiếp cận, yêu cầu chuyển tiền, hoặc đường dẫn lạ mà đối tượng đã gửi..."
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text-primary)] block">
              Đính kèm tên/tệp bằng chứng minh họa (không tải thông tin CCCD/OTP riêng tư)
            </span>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-4 hover:border-emerald-500 transition-colors">
              <FileUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <span className="font-semibold block">Chọn ảnh chụp màn hình hoặc tệp bằng chứng</span>
                <span className="text-[var(--text-secondary)]">
                  {evidenceFiles.length > 0
                    ? `Đã chọn: ${evidenceFiles.join(', ')}`
                    : 'Hỗ trợ PNG, JPG, PDF'}
                </span>
              </div>
              <input
                type="file"
                multiple
                accept="image/*,.pdf"
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []).map((f) => f.name);
                  setEvidenceFiles(files);
                }}
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedAccuracy}
              onChange={(e) => setConfirmedAccuracy(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-[var(--border-subtle)] accent-emerald-600"
            />
            <span>
              Tôi xác nhận thông tin phản ánh là trung thực, không nhằm mục đích vu khống cạnh tranh không lành mạnh và đồng ý để hệ thống che giấu dữ liệu định danh cá nhân khi công bố.
            </span>
          </label>

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              Mọi số điện thoại và số tài khoản sẽ tự động được ẩn một phần khi hiển thị công khai.
            </span>
            <Button type="submit" size="lg" loading={submitting}>
              Gửi phản ánh ngay
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
