'use client';

import { ChangeEvent, FormEvent, useState } from 'react';
import {
  CheckCircle2,
  FileWarning,
  ImagePlus,
  Mail,
  MessageSquareWarning,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RiskLevel } from '@/types/risk';
import {
  PublicUserFeedbackItem,
  UserFeedbackReasonCode,
  UserFeedbackSummary,
  UserFeedbackType,
} from '@/types/scan';

const REASON_OPTIONS: { code: UserFeedbackReasonCode; label: string }[] = [
  {
    code: 'phishing_login',
    label: 'Giả mạo trang đăng nhập / đánh cắp tài khoản (Facebook, Ngân hàng, VNeID...)',
  },
  {
    code: 'financial_fraud',
    label: 'Lừa đảo chuyển tiền, đầu tư tài chính, tiền ảo, việc nhẹ lương cao',
  },
  {
    code: 'malware_apk',
    label: 'Phát tán mã độc, tệp .apk / .exe giả mạo ứng dụng',
  },
  {
    code: 'impersonation_brand',
    label: 'Mạo danh thương hiệu, cơ quan nhà nước, tổ chức uy tín',
  },
  {
    code: 'dead_link_takedown',
    label: 'Trang lừa đảo đã sập hoặc trả về HTTP 404 nhưng vẫn nguy hiểm',
  },
  {
    code: 'false_positive_safe',
    label: 'Kết quả quét chưa chính xác — Đây là website chính chủ / an toàn',
  },
  {
    code: 'other_reason',
    label: 'Lý do khác (mô tả chi tiết bên dưới)',
  },
];

interface UserFeedbackPanelProps {
  scanId: string;
  domain: string;
  targetHostname?: string;
  targetUrl: string;
  initialSummary?: UserFeedbackSummary;
  onScoreAdjusted?: (nextScore: number, nextLevel: RiskLevel) => void;
}

export function UserFeedbackPanel({
  scanId,
  domain,
  targetHostname,
  targetUrl,
  initialSummary,
  onScoreAdjusted,
}: UserFeedbackPanelProps) {
  const [summary, setSummary] = useState<UserFeedbackSummary>(
    initialSummary ?? {
      totalCount: 0,
      scamReportCount: 0,
      falsePositiveCount: 0,
      additionalEvidenceCount: 0,
      scoreAdjustment: 0,
      recentItems: [],
    }
  );

  const [feedbackType, setFeedbackType] = useState<UserFeedbackType>('report_scam');
  const [email, setEmail] = useState('');
  const [reasonCode, setReasonCode] =
    useState<UserFeedbackReasonCode>('phishing_login');
  const [detailText, setDetailText] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) {
      setImageDataUrl(null);
      setImageFileName(null);
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMessage('Chỉ hỗ trợ ảnh bằng chứng định dạng PNG, JPG hoặc WebP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('Kích thước ảnh không được vượt quá 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTypeSelect = (nextType: UserFeedbackType) => {
    setFeedbackType(nextType);
    if (nextType === 'false_positive') {
      setReasonCode('false_positive_safe');
    } else if (reasonCode === 'false_positive_safe') {
      setReasonCode('phishing_login');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setErrorMessage('Vui lòng nhập địa chỉ Email hợp lệ trước khi gửi đánh giá.');
      return;
    }

    if (detailText.trim().length < 15) {
      setErrorMessage('Vui lòng mô tả chi tiết ít nhất 15 ký tự để lưu bằng chứng.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/scans/${encodeURIComponent(scanId)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedbackType,
          email: email.trim(),
          reasonCode,
          detailText: detailText.trim(),
          imageDataUrl,
          domain,
          targetHostname,
          targetUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Không thể gửi đánh giá lúc này.');
        return;
      }

      if (data.summary) {
        setSummary(data.summary);
      }
      if (
        typeof data.updatedRiskScore === 'number' &&
        data.updatedRiskLevel &&
        onScoreAdjusted
      ) {
        onScoreAdjusted(data.updatedRiskScore, data.updatedRiskLevel);
      }

      setDetailText('');
      setImageDataUrl(null);
      setImageFileName(null);
      setSuccessMessage(
        'Đã ghi nhận đánh giá của bạn vào Cloud Firestore và cập nhật điểm tham chiếu cộng đồng.'
      );
    } catch {
      setErrorMessage('Lỗi kết nối khi gửi phản hồi. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="section-user-feedback"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-sm"
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-800 border border-teal-100">
            <MessageSquareWarning className="h-3.5 w-3.5 text-[#1db66b]" />
            Đánh giá & Tố cáo từ Người dùng
          </span>
          <h2 className="mt-2.5 text-lg font-extrabold text-[#10363b]">
            Phản hồi kết quả, Tố cáo Lừa đảo hoặc Bổ sung Bằng chứng
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Đánh giá của người dùng được lưu lại làm tín hiệu tham chiếu bổ sung có giới hạn (từ -10 đến +15 điểm) bên cạnh phân tích Tiêu chuẩn và AI. Địa chỉ Email luôn được che một phần khi hiển thị công khai.
          </p>
        </div>

        {/* Summary Counters */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center">
            <div className="text-base font-extrabold text-rose-700">
              {summary.scamReportCount}
            </div>
            <div className="text-[11px] font-semibold text-rose-600">Tố cáo</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-center">
            <div className="text-base font-extrabold text-emerald-700">
              {summary.falsePositiveCount}
            </div>
            <div className="text-[11px] font-semibold text-emerald-600">Báo an toàn</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
            <div className="text-base font-extrabold text-slate-800">
              {summary.scoreAdjustment > 0
                ? `+${summary.scoreAdjustment}`
                : summary.scoreAdjustment}{' '}
              đ
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Trọng số lưu</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Left: Submission Form */}
        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-6">
          {/* Feedback Type */}
          <div>
            <label className="mb-2 block text-xs font-bold text-[#10363b]">
              1. Chọn mục đích đánh giá
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleTypeSelect('report_scam')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  feedbackType === 'report_scam'
                    ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Tố cáo Lừa đảo
              </button>
              <button
                type="button"
                onClick={() => handleTypeSelect('false_positive')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  feedbackType === 'false_positive'
                    ? 'border-[#1db66b] bg-[#1db66b] text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Báo kết quả sai
              </button>
              <button
                type="button"
                onClick={() => handleTypeSelect('additional_evidence')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  feedbackType === 'additional_evidence'
                    ? 'border-[#10363b] bg-[#10363b] text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileWarning className="h-3.5 w-3.5" />
                Thêm bằng chứng
              </button>
            </div>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="feedback-email"
              className="mb-1.5 block text-xs font-bold text-[#10363b]"
            >
              2. Địa chỉ Email của bạn <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="feedback-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vi-du@gmail.com (được che khi hiển thị công khai)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition-colors focus:border-[#1db66b] focus:bg-white"
              />
            </div>
          </div>

          {/* Preset Reason Select */}
          <div>
            <label
              htmlFor="feedback-reason"
              className="mb-1.5 block text-xs font-bold text-[#10363b]"
            >
              3. Lý do đánh giá (Chọn danh sách có sẵn){' '}
              <span className="text-rose-500">*</span>
            </label>
            <select
              id="feedback-reason"
              value={reasonCode}
              onChange={(e) =>
                setReasonCode(e.target.value as UserFeedbackReasonCode)
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-[#1db66b] focus:bg-white"
            >
              {REASON_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Detail Text */}
          <div>
            <label
              htmlFor="feedback-detail"
              className="mb-1.5 block text-xs font-bold text-[#10363b]"
            >
              4. Nội dung chi tiết <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="feedback-detail"
              rows={3}
              required
              value={detailText}
              onChange={(e) => setDetailText(e.target.value)}
              placeholder="Mô tả cụ thể hành vi lừa đảo, số tiền bị chiếm đoạt, cách trang web hoạt động hoặc căn cứ chứng minh website an toàn (tối thiểu 15 ký tự)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800 outline-none transition-colors focus:border-[#1db66b] focus:bg-white"
            />
          </div>

          {/* Optional Image Upload */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#10363b]">
              5. Hình ảnh bằng chứng (Nếu có — PNG, JPG, WebP tối đa 2MB)
            </label>
            {imageDataUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageDataUrl}
                    alt="Xem trước bằng chứng"
                    className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                  />
                  <span className="truncate text-xs font-semibold text-slate-700">
                    {imageFileName || 'anh-bang-chung'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl(null);
                    setImageFileName(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Gỡ ảnh
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:border-[#1db66b] hover:bg-emerald-50/30">
                <ImagePlus className="h-4 w-4 text-[#1db66b]" />
                <span>Chọn ảnh chụp tin nhắn / giao dịch / trang web</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1db66b]" />
              <span>{successMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1db66b] px-5 py-3 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#179959] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {submitting
              ? 'Đang lưu đánh giá lên hệ thống...'
              : 'Gửi đánh giá & Cập nhật hồ sơ'}
          </button>
        </form>

        {/* Right: Stored Community Feedback Feed */}
        <div className="flex flex-col lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Lịch sử đánh giá đã lưu cho {targetHostname || domain} ({summary.totalCount})
            </h3>
          </div>

          {summary.recentItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
              <p className="text-sm font-bold text-slate-700">
                Chưa có đánh giá người dùng nào cho địa chỉ này
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Nếu bạn phát hiện đây là website lừa đảo hoặc kết quả đánh giá chưa sát thực tế, hãy gửi phản hồi kèm bằng chứng ở biểu mẫu bên cạnh.
              </p>
            </div>
          ) : (
            <div className="max-h-[470px] space-y-3 overflow-y-auto pr-1">
              {summary.recentItems.map((item: PublicUserFeedbackItem) => {
                const isScam = item.feedbackType === 'report_scam';
                const isSafe = item.feedbackType === 'false_positive';
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-colors hover:bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          isScam
                            ? 'bg-rose-100 text-rose-800'
                            : isSafe
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isScam
                          ? 'Tố cáo lừa đảo'
                          : isSafe
                            ? 'Báo website an toàn'
                            : 'Bổ sung bằng chứng'}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {item.maskedEmail} ·{' '}
                        {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>

                    <p className="mt-2 text-xs font-bold text-[#10363b]">
                      Lý do: {item.reasonLabel}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                      {item.detailText}
                    </p>

                    {item.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setExpandedImage(item.imageUrl)}
                        className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#1db66b] cursor-pointer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt="Ảnh bằng chứng người dùng đính kèm"
                          className="h-10 w-10 rounded object-cover"
                        />
                        <span>Xem ảnh bằng chứng</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox for Feedback Evidence Image */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={() => setExpandedImage(null)}
        >
          <div
            className="max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs font-bold text-[#10363b]">
              <span>Ảnh bằng chứng do người dùng cung cấp</span>
              <button
                type="button"
                onClick={() => setExpandedImage(null)}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Đóng
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expandedImage}
              alt="Bằng chứng người dùng phóng to"
              className="max-h-[75vh] w-full object-contain bg-slate-900"
            />
          </div>
        </div>
      )}
    </section>
  );
}
