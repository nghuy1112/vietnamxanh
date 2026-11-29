'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bot,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  Flag,
  Globe,
  Maximize2,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { SearchBar } from '@/components/search/search-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { EVIDENCE_TYPE_CONFIG } from '@/lib/constants/risk-levels';
import { formatDateTimeVi } from '@/lib/utils/cn';
import { ScanJobStatus } from '@/types/scan-job';
import { WebsiteScanReport } from '@/types/scan';
import { AiAnalysisPanel } from './ai-analysis-panel';
import { WebsiteForensicsPanel } from './forensics-panel';
import { LiveWebsitePreview } from './live-website-preview';
import { RiskScorePanel } from './risk-score-panel';
import { ThreatIntelList } from './threat-intel-list';
import { UserFeedbackPanel } from './user-feedback-panel';

interface ScanResultViewProps {
  initialReport: WebsiteScanReport;
  initialJobStatus?: ScanJobStatus;
}

export function ScanResultView({
  initialReport,
  initialJobStatus = 'COMPLETED',
}: ScanResultViewProps) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [report, setReport] = React.useState<WebsiteScanReport>(initialReport);
  const [jobStatus, setJobStatus] = React.useState<ScanJobStatus>(initialJobStatus);
  const [rescanning, setRescanning] = React.useState(false);
  const [previewModalOpen, setPreviewModalOpen] = React.useState(false);
  const [screenshotImgError, setScreenshotImgError] = React.useState(false);

  const [prevSig, setPrevSig] = React.useState(`${initialReport.id}:${initialJobStatus}`);
  const currentSig = `${initialReport.id}:${initialJobStatus}`;
  if (prevSig !== currentSig) {
    setPrevSig(currentSig);
    setReport(initialReport);
    setJobStatus(initialJobStatus);
    setScreenshotImgError(false);
  }

  const handleRescan = async () => {
    setRescanning(true);
    try {
      const res = await fetch(
        `/api/v1/scans/${encodeURIComponent(report.id)}/rescan`,
        { method: 'POST' }
      );
      const data = (await res.json()) as {
        scanId?: string;
        status?: ScanJobStatus;
        report?: WebsiteScanReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        // Fallback if scanId was legacy and rescan needs raw URL
        const fallbackRes = await fetch('/api/v1/scans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: report.inputUrl, forceRescan: true }),
        });
        const fallbackData = (await fallbackRes.json()) as {
          scanId?: string;
          status?: ScanJobStatus;
          report?: WebsiteScanReport;
          error?: string;
        };
        if (!fallbackRes.ok || !fallbackData.report) {
          pushToast({
            tone: 'warning',
            title: 'Không thể cập nhật quét lại',
            message: fallbackData.error ?? data.error ?? 'Vui lòng thử lại sau ít phút.',
          });
          setRescanning(false);
          return;
        }
        setReport(fallbackData.report);
        setJobStatus(fallbackData.status ?? 'COMPLETED');
        setScreenshotImgError(false);
        pushToast({
          tone: 'success',
          title: 'Đã cập nhật dữ liệu quét mới nhất',
          message: `Đã kiểm tra lại ${fallbackData.report.normalizedDomain}.`,
        });
        router.replace(`/scan/results/${encodeURIComponent(fallbackData.report.id)}`);
        return;
      }

      setReport(data.report);
      setJobStatus(data.status ?? 'COMPLETED');
      setScreenshotImgError(false);
      pushToast({
        tone: 'success',
        title: 'Đã cập nhật dữ liệu quét mới nhất',
        message: `Đã kiểm tra lại ${data.report.normalizedDomain}.`,
      });
      router.replace(`/scan/results/${encodeURIComponent(data.report.id)}`);
    } catch {
      pushToast({
        tone: 'warning',
        title: 'Lỗi kết nối',
        message: 'Không thể kết nối tới máy chủ kiểm tra.',
      });
    } finally {
      setRescanning(false);
    }
  };

  const handleCopySummary = async () => {
    const text = [
      `Báo cáo Phân tích Website - ${BRAND_CONFIG.displayName}`,
      `URL: ${report.inputUrl}`,
      `Tên miền: ${report.normalizedDomain}`,
      `Mã phiên: ${report.id} (${jobStatus})`,
      `Điểm rủi ro tham chiếu: ${report.verdict.riskScore !== null ? `${report.verdict.riskScore}/100` : 'Chưa đủ dữ liệu'}`,
      `Độ tin cậy bằng chứng: ${report.verdict.confidence}`,
      `Kết luận: ${report.verdict.headline}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      pushToast({
        tone: 'success',
        title: 'Đã sao chép tóm tắt báo cáo',
        message: report.normalizedDomain,
      });
    } catch {
      pushToast({
        tone: 'info',
        title: 'URL đã kiểm tra',
        message: report.inputUrl,
      });
    }
  };

  const handleShareReport = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      pushToast({
        tone: 'success',
        title: 'Đã sao chép liên kết báo cáo',
        message: 'Bạn có thể gửi đường dẫn này để chia sẻ kết quả.',
      });
    } catch {
      pushToast({
        tone: 'info',
        title: 'Đường dẫn báo cáo',
        message: window.location.href,
      });
    }
  };

  const shot = report.aiAnalysis.screenshotPreview;
  const hasRealScreenshot = Boolean(shot.realScreenshotUrl && !screenshotImgError);

  return (
    <div className="bg-[#e6f5f6] dark:bg-[#07191c] pb-16">
      {/* Dark Header Strip with Unified SearchBar */}
      <section className="bg-[#10363b] text-white pt-8 pb-10 border-b border-white/10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="text-center space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1db66b]/35 bg-[#0b282d]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#4ae293]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              PHÂN TÍCH WEBSITE THỐNG NHẤT
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Kiểm tra lừa đảo, lộ lọt dữ liệu &amp; bằng chứng AI
            </h1>
          </div>

          <div className="mx-auto max-w-2xl">
            <SearchBar
              observeForSticky
              initialValue={report.inputUrl}
              initialType="website"
            />
          </div>
        </div>
      </section>

      {/* Main Unified Report Container */}
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Metadata & Action Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-[#c5e1e4] dark:border-white/10 bg-white dark:bg-[#0d272c] px-4 py-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <Globe className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
            <span className="font-mono text-sm font-bold text-[#102f35] dark:text-white truncate">
              {report.normalizedDomain}
            </span>
            <Badge variant="neutral">ID: {report.id}</Badge>
            <Badge variant={jobStatus === 'COMPLETED' ? 'emerald' : 'amber'}>
              Job: {jobStatus}
            </Badge>
            <span className="text-xs text-[var(--text-secondary)]">
              Cập nhật: {formatDateTimeVi(report.scanTimestamp)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={handleCopySummary}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Sao chép báo cáo
            </Button>
            <Button variant="outline" size="sm" onClick={handleShareReport}>
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Chia sẻ
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={rescanning}
              onClick={handleRescan}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Kiểm tra lại
            </Button>
          </div>
        </div>

        {/* Main Verdict & Risk Score Panel (Separated Score / Confidence / Coverage) */}
        <RiskScorePanel verdict={report.verdict} />

        {/* Unified 3-Column Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Column 1: Threat Intelligence & Reputation */}
          <div className="lg:col-span-4">
            <ThreatIntelList
              providers={report.providerResults}
              riskLevel={report.verdict.riskLevel}
              scanTimestamp={report.scanTimestamp}
            />
          </div>

          {/* Column 2: Website Screenshot & AI Key Findings */}
          <div className="lg:col-span-4">
            <Card className="h-full flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-[#102f35] dark:text-white">
                    <Camera className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
                    Ảnh chụp &amp; Nhận định AI
                  </CardTitle>
                  {hasRealScreenshot && (
                    <button
                      type="button"
                      onClick={() => setPreviewModalOpen(true)}
                      aria-label="Phóng to ảnh chụp màn hình"
                      className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </CardHeader>

              <CardContent className="flex-1 flex flex-col justify-between space-y-4 pt-1">
                <div className="space-y-4">
                  <LiveWebsitePreview
                    targetUrl={report.inputUrl}
                    riskLevel={report.verdict.riskLevel}
                    aiAnalysis={report.aiAnalysis}
                    onInspectZoom={() => setPreviewModalOpen(true)}
                  />

                  {/* Unified Inline AI & Form Observation Summary */}
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-white dark:bg-[#081d21] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#102f35] dark:text-white">
                        <Bot className="h-4 w-4 text-[#1db66b]" aria-hidden="true" />
                        Phân tích Nội dung &amp; Biểu mẫu
                      </span>
                      <Badge variant={report.aiAnalysis.mode === 'gemini_ai' ? 'emerald' : 'sky'}>
                        {report.aiAnalysis.mode === 'gemini_ai'
                          ? 'Gemini AI'
                          : report.aiAnalysis.mode === 'static_heuristic'
                            ? 'DOM Static'
                            : 'Không khả dụng'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {report.aiAnalysis.pageSummary}
                    </p>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-2 py-0.5">
                        Form mật khẩu: {shot.hasLoginForm ? 'Có phát hiện' : 'Không'}
                      </span>
                      <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-2 py-0.5">
                        Từ khóa tài chính: {shot.hasPaymentPrompt ? 'Có' : 'Không'}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Tất cả bước kiểm tra đều ở chế độ quan sát chỉ đọc, không gửi OTP/mật khẩu và không chạy mã trang đích trên trình duyệt của bạn.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Column 3: Domain Forensics */}
          <div className="lg:col-span-4">
            <WebsiteForensicsPanel forensics={report.forensics} />
          </div>
        </div>

        {/* Detailed AI Analysis & Header Observations Panel */}
        <AiAnalysisPanel aiAnalysis={report.aiAnalysis} />

        {/* Direct User Feedback & Scam Report Panel (Email + Preset Reason + Details + Image) */}
        <UserFeedbackPanel
          scanId={report.id}
          domain={report.normalizedDomain}
          targetHostname={report.targetHostname}
          targetUrl={report.inputUrl}
          initialSummary={report.userFeedback}
          onScoreAdjusted={(nextScore, nextLevel) => {
            setReport((prev) => ({
              ...prev,
              verdict: {
                ...prev.verdict,
                riskScore: nextScore,
                riskLevel: nextLevel,
              },
            }));
          }}
        />

        {/* Explainable Evidence Breakdown */}
        {report.securityFindings.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Bằng chứng kỹ thuật &amp; Giải thích chi tiết ({report.securityFindings.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {report.securityFindings.map((finding) => {
                const evMeta = EVIDENCE_TYPE_CONFIG[finding.evidenceType];
                return (
                  <div
                    key={finding.id}
                    className="rounded-xl border border-[var(--border-subtle)] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {finding.evidenceId && (
                          <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {finding.evidenceId}
                          </span>
                        )}
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {finding.title}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${evMeta.badgeClass}`}
                        >
                          {evMeta.label}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                        {finding.description}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[var(--text-secondary)] shrink-0">
                      Nguồn: {finding.source}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Recommendations & Timeline + Community Reports */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-[#1db66b]" aria-hidden="true" />
                Nhật ký quy trình Scan Job &amp; Dòng thời gian
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 max-h-80 overflow-y-auto">
              {report.timeline.map((ev) => (
                <div
                  key={ev.id}
                  className="relative pl-5 border-l-2 border-[#1db66b]/40 space-y-0.5"
                >
                  <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#1db66b]" />
                  <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                    {formatDateTimeVi(ev.timestamp)}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                    {ev.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ev.description}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="lg:col-span-6 space-y-5">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Khuyến nghị an toàn cho người dùng</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                {report.verdict.safetyRecommendations.map((rec) => (
                  <p key={rec} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#1db66b] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{rec}</span>
                  </p>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-[#1db66b]" aria-hidden="true" />
                  Phản ánh cộng đồng liên quan ({report.relatedCommunityReports.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {report.relatedCommunityReports.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    Chưa có phản ánh cộng đồng nào cho tên miền{' '}
                    <strong className="font-mono">{report.normalizedDomain}</strong>.
                  </p>
                ) : (
                  report.relatedCommunityReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-xl border border-[var(--border-subtle)] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold">{rep.id}</span>
                        <Badge variant={rep.verificationStatus === 'verified' ? 'rose' : 'amber'}>
                          {rep.verificationStatus === 'verified' ? 'Đã xác minh' : 'Đang duyệt'}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{rep.summary}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Bottom Two-Column Section: Kiểm tra thêm & Báo cáo / Cơ sở dữ liệu */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-[#102f35] dark:text-white">
                <Search className="h-4 w-4 text-[#1db66b]" aria-hidden="true" />
                Kiểm tra thêm
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <a
                  href={`https://www.virustotal.com/gui/domain/${encodeURIComponent(report.normalizedDomain)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-950/40 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-indigo-900 dark:text-indigo-200 hover:border-indigo-400 transition-colors"
                >
                  <span className="truncate">VirusTotal</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href={`https://urlscan.io/search/#domain%3A${encodeURIComponent(report.normalizedDomain)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-orange-200 dark:border-orange-500/30 bg-orange-50/80 dark:bg-orange-950/40 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-orange-900 dark:text-orange-200 hover:border-orange-400 transition-colors"
                >
                  <span className="truncate">urlscan.io</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href={`https://www.scamadviser.com/check-website/${encodeURIComponent(report.normalizedDomain)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-rose-900 dark:text-rose-200 hover:border-rose-400 transition-colors"
                >
                  <span className="truncate">ScamAdviser</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Link
                  href="/reports"
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#c5e1e4] dark:border-white/15 bg-[#e6f5f6]/70 dark:bg-[#081d21] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#10363b] dark:text-emerald-200 hover:border-[#1db66b] transition-colors"
                >
                  <span>Cộng đồng {BRAND_CONFIG.displayName}</span>
                  <Users className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  href="/scan?tab=phone"
                  className="flex items-center justify-between gap-2 rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-950/40 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-sky-900 dark:text-sky-200 hover:border-sky-400 transition-colors"
                >
                  <span>Kiểm tra SĐT / STK liên quan</span>
                  <Search className="h-4 w-4 text-sky-600 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-6 space-y-4">
            <Card>
              <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Flag className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
                  <span className="text-sm sm:text-base font-bold text-[#102f35] dark:text-white">
                    Bạn phát hiện điều đáng ngờ?
                  </span>
                </div>
                <Link
                  href={`/reports/submit?url=${encodeURIComponent(report.inputUrl)}`}
                  className="shrink-0"
                >
                  <Button className="bg-[#1db66b] hover:bg-[#159458] text-white px-6">
                    Báo cáo
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-[#102f35] dark:text-white">
                  <Database className="h-4 w-4 text-[#1db66b]" aria-hidden="true" />
                  Cơ sở dữ liệu
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0">
                <Link
                  href="/reports?filter=unsafe"
                  className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/35 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-rose-800 dark:text-rose-200 hover:border-rose-400 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-[#f04f45] shrink-0" aria-hidden="true" />
                    Danh sách không an toàn
                  </span>
                </Link>
                <Link
                  href="/reports?filter=verified"
                  className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/90 dark:bg-emerald-950/35 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200 hover:border-[#1db66b] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
                    Danh sách đã xác minh
                  </span>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Centered Legal & Technical Disclaimer */}
        <p className="mx-auto max-w-3xl pt-4 text-center text-xs text-[var(--text-secondary)] leading-relaxed">
          <strong className="text-[#102f35] dark:text-white">Miễn trừ trách nhiệm:</strong>{' '}
          {BRAND_CONFIG.disclaimerText}
        </p>
      </div>

      {/* Modal for Expanded Screenshot Preview */}
      <Modal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title={`Ảnh chụp màn hình: ${report.normalizedDomain}`}
        description={shot.simulatedUrlBar}
      >
        <div className="space-y-4">
          {hasRealScreenshot && shot.realScreenshotUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shot.realScreenshotUrl}
              alt={`Ảnh chụp phóng to của ${report.normalizedDomain}`}
              className="w-full rounded-xl border border-[var(--border-subtle)]"
            />
          ) : (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 space-y-2">
              <p className="font-semibold text-sm">{shot.capturedHeadline}</p>
              <p className="text-xs text-[var(--text-secondary)]">{shot.capturedSubtext}</p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
