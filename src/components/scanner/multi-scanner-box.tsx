'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Landmark,
  Link2,
  MessageSquareWarning,
  Phone,
  Search,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Tabs, TabOption } from '@/components/ui/tabs';
import { ThreeScanLoader } from './three-scan-loader';
import { VIETNAM_BANKS } from '@/lib/constants/banks';
import {
  validateBankAccount,
  validateUrlInput,
  validateVietnamPhone,
} from '@/lib/validators/scan-validators';
import {
  BankLookupResult,
  MessageAnalysisResult,
  PhoneLookupResult,
  ScanTabType,
} from '@/types/scan';

interface MultiScannerBoxProps {
  initialTab?: ScanTabType;
  initialUrl?: string;
  initialQuery?: string;
  initialBankCode?: string;
  compactDark?: boolean;
}

const SCAN_TABS: TabOption<ScanTabType>[] = [
  {
    id: 'website',
    label: 'Website',
    icon: <Globe className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: 'phone',
    label: 'Số điện thoại',
    icon: <Phone className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: 'bank',
    label: 'Tài khoản ngân hàng',
    icon: <Landmark className="h-4 w-4" aria-hidden="true" />,
  },
  {
    id: 'message',
    label: 'Tin nhắn / Hình ảnh',
    icon: <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />,
  },
];

const REAL_SAMPLE_SITES = [
  { label: 'vtv.vn', url: 'https://vtv.vn/' },
  { label: 'vietcombank.com.vn', url: 'https://vietcombank.com.vn/' },
  { label: 'google.com', url: 'https://google.com/' },
];

export function MultiScannerBox({
  initialTab = 'website',
  initialUrl = '',
  initialQuery = '',
  initialBankCode = 'VCB',
  compactDark = false,
}: MultiScannerBoxProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<ScanTabType>(initialTab);

  // Website tab state
  const [urlInput, setUrlInput] = React.useState(
    initialUrl || (initialTab === 'website' ? initialQuery : '')
  );
  const [urlError, setUrlError] = React.useState<string | null>(null);
  const [scanningUrl, setScanningUrl] = React.useState(false);

  // Phone tab state
  const [phoneInput, setPhoneInput] = React.useState(
    initialTab === 'phone' ? initialQuery : ''
  );
  const [phoneError, setPhoneError] = React.useState<string | null>(null);
  const [phoneLoading, setPhoneLoading] = React.useState(false);
  const [phoneResult, setPhoneResult] = React.useState<PhoneLookupResult | null>(null);

  // Bank tab state
  const [bankCode, setBankCode] = React.useState(initialBankCode || 'VCB');
  const [bankAccountInput, setBankAccountInput] = React.useState(
    initialTab === 'bank' ? initialQuery : ''
  );
  const [bankError, setBankError] = React.useState<string | null>(null);
  const [bankLoading, setBankLoading] = React.useState(false);
  const [bankResult, setBankResult] = React.useState<BankLookupResult | null>(null);

  // Message / Image tab state
  const [messageInput, setMessageInput] = React.useState(
    initialTab === 'message' ? initialQuery : ''
  );
  const [messageError, setMessageError] = React.useState<string | null>(null);
  const [messageLoading, setMessageLoading] = React.useState(false);
  const [messageResult, setMessageResult] = React.useState<MessageAnalysisResult | null>(null);
  const [uploadedImageName, setUploadedImageName] = React.useState<string | null>(null);
  const [imagePayload, setImagePayload] = React.useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);

  const [prevInitialSig, setPrevInitialSig] = React.useState(
    `${initialTab}|${initialUrl}|${initialQuery}|${initialBankCode}`
  );
  const currentSig = `${initialTab}|${initialUrl}|${initialQuery}|${initialBankCode}`;
  if (prevInitialSig !== currentSig) {
    setPrevInitialSig(currentSig);
    setActiveTab(initialTab);
    if (initialUrl || (initialTab === 'website' && initialQuery)) {
      setUrlInput(initialUrl || initialQuery);
    }
    if (initialTab === 'phone' && initialQuery) {
      setPhoneInput(initialQuery);
    }
    if (initialTab === 'bank') {
      if (initialBankCode) setBankCode(initialBankCode);
      if (initialQuery) setBankAccountInput(initialQuery);
    }
    if (initialTab === 'message' && initialQuery) {
      setMessageInput(initialQuery);
    }
  }

  const handleWebsiteScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const check = validateUrlInput(urlInput);
    if (!check.valid || !check.normalizedValue) {
      setUrlError(check.errorMessage ?? 'Đường dẫn chưa hợp lệ.');
      return;
    }

    setScanningUrl(true);
    try {
      const res = await fetch('/api/v1/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: check.normalizedValue,
          consentToSubmitUrlToThirdParties: false,
        }),
      });
      const data = (await res.json()) as {
        scanId?: string;
        report?: { id: string };
        error?: string;
      };
      const targetId = data.report?.id ?? data.scanId;
      if (!res.ok || !targetId) {
        setUrlError(data.error ?? 'Không thể hoàn tất kiểm tra trang web.');
        setScanningUrl(false);
        return;
      }
      router.push(`/scan/results/${encodeURIComponent(targetId)}`);
    } catch {
      setUrlError('Lỗi kết nối tới máy chủ kiểm tra. Vui lòng thử lại.');
      setScanningUrl(false);
    }
  };

  const handlePhoneLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    setPhoneResult(null);
    const check = validateVietnamPhone(phoneInput);
    if (!check.valid) {
      setPhoneError(check.errorMessage ?? 'Số điện thoại không hợp lệ.');
      return;
    }

    setPhoneLoading(true);
    try {
      const res = await fetch('/api/phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneInput }),
      });
      const data = (await res.json()) as { result?: PhoneLookupResult; error?: string };
      if (!res.ok || !data.result) {
        setPhoneError(data.error ?? 'Không thể tra cứu số điện thoại.');
      } else {
        setPhoneResult(data.result);
      }
    } catch {
      setPhoneError('Lỗi kết nối khi tra cứu số điện thoại.');
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleBankLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankError(null);
    setBankResult(null);
    const check = validateBankAccount(bankCode, bankAccountInput);
    if (!check.valid) {
      setBankError(check.errorMessage ?? 'Số tài khoản chưa hợp lệ.');
      return;
    }

    setBankLoading(true);
    try {
      const res = await fetch('/api/bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bankCode, accountNumber: bankAccountInput }),
      });
      const data = (await res.json()) as { result?: BankLookupResult; error?: string };
      if (!res.ok || !data.result) {
        setBankError(data.error ?? 'Không thể tra cứu tài khoản.');
      } else {
        setBankResult(data.result);
      }
    } catch {
      setBankError('Lỗi kết nối khi tra cứu tài khoản ngân hàng.');
    } finally {
      setBankLoading(false);
    }
  };

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessageError('Vui lòng chỉ chọn tệp hình ảnh (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setMessageError('Dung lượng ảnh tối đa là 4 MB.');
      return;
    }
    setMessageError(null);
    setUploadedImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      const base64 = resultStr.split(',')[1] ?? '';
      setImagePayload({
        base64,
        mimeType: file.type,
        previewUrl: resultStr,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleMessageAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessageError(null);
    setMessageResult(null);
    if (!messageInput.trim() && !imagePayload) {
      setMessageError('Vui lòng nhập nội dung tin nhắn hoặc chọn ảnh chụp màn hình.');
      return;
    }

    setMessageLoading(true);
    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: messageInput,
          imageBase64: imagePayload?.base64,
          imageMimeType: imagePayload?.mimeType,
        }),
      });
      const data = (await res.json()) as {
        result?: MessageAnalysisResult;
        error?: string;
      };
      if (!res.ok || !data.result) {
        setMessageError(data.error ?? 'Không thể phân tích nội dung.');
      } else {
        setMessageResult(data.result);
      }
    } catch {
      setMessageError('Lỗi kết nối khi phân tích tin nhắn.');
    } finally {
      setMessageLoading(false);
    }
  };

  return (
    <div
      className={
        compactDark
          ? 'w-full rounded-2xl border border-emerald-400/25 bg-[#0a2d29]/90 p-4 sm:p-6 shadow-2xl text-white'
          : 'w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-lg'
      }
    >
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          options={SCAN_TABS}
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel="Chọn đối tượng cần kiểm tra"
          variant={compactDark ? 'dark-bar' : 'pills'}
        />
      </div>

      {/* TAB 1: WEBSITE SCANNER */}
      {activeTab === 'website' && (
        <form onSubmit={handleWebsiteScan} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder="Nhập đường dẫn hoặc tên miền cần kiểm tra (ví dụ: https://example.vn)"
                aria-label="Nhập URL hoặc tên miền cần kiểm tra"
                hasError={Boolean(urlError)}
                className={
                  compactDark
                    ? 'h-12 pl-10 bg-white text-slate-900 border-transparent placeholder:text-slate-500'
                    : 'h-12 pl-10'
                }
              />
            </div>
            <Button
              type="submit"
              size="lg"
              loading={scanningUrl}
              className="h-12 shrink-0 px-6"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {scanningUrl ? 'Đang quét trực tiếp...' : 'Kiểm tra ngay'}
            </Button>
          </div>

          {urlError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-rose-200 dark:text-rose-200"
            >
              <AlertCircle
                className="h-4 w-4 text-rose-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className={compactDark ? 'text-rose-100' : 'text-rose-700 dark:text-rose-300'}>
                {urlError}
              </span>
            </div>
          )}

          {scanningUrl && (
            <ThreeScanLoader
              targetQuery={urlInput}
              variant={compactDark ? 'dark' : 'light'}
            />
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={compactDark ? 'text-emerald-100/75' : 'text-[var(--text-secondary)]'}>
              Kiểm tra nhanh tên miền thật:
            </span>
            {REAL_SAMPLE_SITES.map((item) => (
              <button
                key={item.url}
                type="button"
                onClick={() => {
                  setUrlInput(item.url);
                  setUrlError(null);
                }}
                className={
                  compactDark
                    ? 'rounded-lg border border-emerald-400/25 bg-white/5 px-2.5 py-1 text-emerald-200 hover:bg-white/15 transition-colors cursor-pointer'
                    : 'rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[var(--text-primary)] hover:border-emerald-500 transition-colors cursor-pointer'
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </form>
      )}

      {/* TAB 2: PHONE REPUTATION */}
      {activeTab === 'phone' && (
        <form onSubmit={handlePhoneLookup} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Input
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                if (phoneError) setPhoneError(null);
              }}
              placeholder="Nhập số điện thoại Việt Nam (ví dụ: 0912345678 hoặc 1900xxxx)"
              aria-label="Nhập số điện thoại cần tra cứu"
              hasError={Boolean(phoneError)}
              className={
                compactDark
                  ? 'h-12 bg-white text-slate-900 border-transparent placeholder:text-slate-500'
                  : 'h-12'
              }
            />
            <Button type="submit" size="lg" loading={phoneLoading} className="h-12 shrink-0 px-6">
              <Search className="h-4 w-4" aria-hidden="true" />
              Tra cứu SĐT
            </Button>
          </div>

          {phoneError && (
            <p role="alert" className="text-xs sm:text-sm text-rose-400">
              {phoneError}
            </p>
          )}

          {phoneResult && (
            <div
              className={
                compactDark
                  ? 'rounded-xl border border-emerald-400/30 bg-emerald-950/75 p-4 space-y-2.5 text-sm'
                  : 'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 space-y-2.5 text-sm'
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono font-bold text-base">{phoneResult.maskedPhone}</div>
                <div className="flex items-center gap-2">
                  <Badge variant="sky">{phoneResult.carrier}</Badge>
                  <Badge variant={phoneResult.communityMatchesCount > 0 ? 'rose' : 'emerald'}>
                    {phoneResult.communityMatchesCount} phản ánh khớp
                  </Badge>
                </div>
              </div>
              <p className="text-xs sm:text-sm opacity-90">{phoneResult.summary}</p>
            </div>
          )}

          <p className={compactDark ? 'text-xs text-emerald-100/75' : 'text-xs text-[var(--text-secondary)]'}>
            Hệ thống xác định đầu số nhà mạng Việt Nam và đối chiếu trực tiếp với kho báo cáo cộng đồng (luôn che số để bảo vệ quyền riêng tư).
          </p>
        </form>
      )}

      {/* TAB 3: BANK ACCOUNT */}
      {activeTab === 'bank' && (
        <form onSubmit={handleBankLookup} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5">
              <Select
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                aria-label="Chọn ngân hàng"
                className={
                  compactDark
                    ? 'h-12 bg-white text-slate-900 border-transparent'
                    : 'h-12'
                }
              >
                {VIETNAM_BANKS.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.shortName} ({bank.code})
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-4">
              <Input
                value={bankAccountInput}
                onChange={(e) => {
                  setBankAccountInput(e.target.value);
                  if (bankError) setBankError(null);
                }}
                placeholder="Nhập số tài khoản cần kiểm tra"
                aria-label="Nhập số tài khoản ngân hàng"
                hasError={Boolean(bankError)}
                className={
                  compactDark
                    ? 'h-12 bg-white text-slate-900 border-transparent placeholder:text-slate-500'
                    : 'h-12'
                }
              />
            </div>
            <div className="sm:col-span-3">
              <Button
                type="submit"
                size="lg"
                loading={bankLoading}
                className="h-12 w-full"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                Đối chiếu STK
              </Button>
            </div>
          </div>

          {bankError && (
            <p role="alert" className="text-xs sm:text-sm text-rose-400">
              {bankError}
            </p>
          )}

          {bankResult && (
            <div
              className={
                compactDark
                  ? 'rounded-xl border border-emerald-400/30 bg-emerald-950/75 p-4 space-y-2 text-sm'
                  : 'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 space-y-2 text-sm'
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {bankResult.bankName} · <span className="font-mono">{bankResult.maskedAccountNumber}</span>
                </span>
                <Badge variant={bankResult.communityMatchesCount > 0 ? 'rose' : 'emerald'}>
                  {bankResult.communityMatchesCount} báo cáo gian lận
                </Badge>
              </div>
              <p className="text-xs sm:text-sm opacity-90">{bankResult.summary}</p>
              <p className="text-xs opacity-75">{bankResult.accountNameVerificationNote}</p>
            </div>
          )}
        </form>
      )}

      {/* TAB 4: MESSAGE & IMAGE ANALYZER */}
      {activeTab === 'message' && (
        <form onSubmit={handleMessageAnalyze} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8">
              <Textarea
                value={messageInput}
                onChange={(e) => {
                  setMessageInput(e.target.value);
                  if (messageError) setMessageError(null);
                }}
                placeholder="Dán nội dung tin nhắn SMS, email hoặc đoạn chat đáng ngờ để hệ thống bóc tách URL, SĐT và kiểm tra chéo..."
                aria-label="Nội dung tin nhắn cần phân tích"
                className={
                  compactDark
                    ? 'min-h-[116px] bg-white text-slate-900 border-transparent placeholder:text-slate-500'
                    : 'min-h-[116px]'
                }
              />
            </div>

            <div className="lg:col-span-4">
              <label
                className={
                  compactDark
                    ? 'flex h-full min-h-[116px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-emerald-400/40 bg-emerald-950/50 p-3 text-center hover:bg-emerald-900/40 transition-colors'
                    : 'flex h-full min-h-[116px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-center hover:border-emerald-500 transition-colors'
                }
              >
                <Upload className="h-5 w-5 text-emerald-400 mb-1.5" aria-hidden="true" />
                <span className="text-xs font-semibold">
                  {uploadedImageName ? uploadedImageName : 'Tải ảnh chụp màn hình'}
                </span>
                <span className="mt-1 text-[11px] opacity-75">
                  PNG, JPG, WebP (tối đa 4MB)
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => handleImageUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          {messageError && (
            <p role="alert" className="text-xs sm:text-sm text-rose-400">
              {messageError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={compactDark ? 'text-xs text-emerald-100/75' : 'text-xs text-[var(--text-secondary)]'}>
              Tự động tách URL/SĐT thực tế và quét liên kết trực tiếp. (OCR ảnh sử dụng GEMINI_API_KEY nếu được cấu hình).
            </span>
            <Button type="submit" size="md" loading={messageLoading}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              Phân tích nội dung
            </Button>
          </div>

          {messageResult && (
            <div
              className={
                compactDark
                  ? 'rounded-xl border border-emerald-400/30 bg-emerald-950/80 p-4 space-y-3 text-sm'
                  : 'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 space-y-3 text-sm'
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  {messageResult.riskHint}
                </span>
                <Badge variant="sky">
                  {messageResult.analysisMode === 'gemini_ai'
                    ? 'Gemini Multimodal AI'
                    : 'Phân tích thực thể & Heuristic'}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm opacity-90">{messageResult.explanation}</p>

              {(messageResult.extractedUrls.length > 0 ||
                messageResult.extractedPhones.length > 0 ||
                messageResult.extractedBanks.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="rounded-lg bg-black/15 p-2.5">
                    <span className="font-semibold block mb-1">URL trích xuất:</span>
                    {messageResult.extractedUrls.length > 0
                      ? messageResult.extractedUrls.join(', ')
                      : 'Không có'}
                  </div>
                  <div className="rounded-lg bg-black/15 p-2.5">
                    <span className="font-semibold block mb-1">SĐT (đã che):</span>
                    {messageResult.extractedPhones.length > 0
                      ? messageResult.extractedPhones.join(', ')
                      : 'Không có'}
                  </div>
                  <div className="rounded-lg bg-black/15 p-2.5">
                    <span className="font-semibold block mb-1">Chuỗi số giống STK:</span>
                    {messageResult.extractedBanks.length > 0
                      ? messageResult.extractedBanks.join(', ')
                      : 'Không có'}
                  </div>
                </div>
              )}

              {messageResult.detectedPatterns.length > 0 && (
                <ul className="list-disc pl-5 space-y-1 text-xs opacity-90">
                  {messageResult.detectedPatterns.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}

              {messageResult.urlScanPreviews && messageResult.urlScanPreviews.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="text-xs font-semibold block">
                    Kết quả quét chéo tự động URL trích xuất:
                  </span>
                  {messageResult.urlScanPreviews.map((preview) => (
                    <div
                      key={preview.scanId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/20 px-3 py-2 text-xs"
                    >
                      <span className="font-mono break-all">{preview.url}</span>
                      <button
                        type="button"
                        onClick={() => router.push(`/scan/results/${preview.scanId}`)}
                        className="font-semibold text-emerald-300 hover:underline cursor-pointer"
                      >
                        Xem báo cáo ({preview.riskScore !== null ? `${preview.riskScore}/100` : 'Chưa đủ dữ liệu'})
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  );
}
