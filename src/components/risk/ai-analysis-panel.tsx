import { Activity, Bot, CheckCircle2, Eye, Globe, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AiAnalysisResult } from '@/types/scan';

interface AiAnalysisPanelProps {
  aiAnalysis: AiAnalysisResult;
}

export function AiAnalysisPanel({ aiAnalysis }: AiAnalysisPanelProps) {
  const browser = aiAnalysis.browserObservation;

  return (
    <Card id="section-ai-analysis">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            Phân tích Trình duyệt Cô lập &amp; Gemini AI
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {browser?.executed && (
              <Badge variant="emerald">{browser.engineLabel}</Badge>
            )}
            <Badge variant={aiAnalysis.mode === 'gemini_ai' ? 'violet' : 'sky'}>
              {aiAnalysis.mode === 'gemini_ai'
                ? `Gemini AI Live (${aiAnalysis.modelUsed ?? 'gemini-3.5-flash-lite'})`
                : aiAnalysis.mode === 'static_heuristic'
                  ? 'Phân tích kỹ thuật quan sát được'
                  : 'Không tải được nội dung'}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
            Tóm tắt phân tích đa phương thức
          </p>
          <p className="text-sm text-[var(--text-primary)] leading-relaxed">
            {aiAnalysis.pageSummary}
          </p>
        </div>

        {/* Structured Gemini AI Findings with Grounded Evidence IDs */}
        {aiAnalysis.aiFindings && aiAnalysis.aiFindings.length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">
              Nhận định chi tiết từ Gemini AI ({aiAnalysis.aiFindings.length})
            </h4>
            <div className="grid grid-cols-1 gap-3">
              {aiAnalysis.aiFindings.map((af) => (
                <div
                  key={af.id}
                  className="rounded-xl border border-[var(--border-subtle)] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          af.severity === 'critical' || af.severity === 'high'
                            ? 'rose'
                            : af.severity === 'medium'
                              ? 'amber'
                              : 'sky'
                        }
                      >
                        {af.category} · {af.severity}
                      </Badge>
                      <Badge variant="neutral">Độ tin cậy: {af.confidence}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {af.evidenceIds.map((evId) => (
                        <span
                          key={evId}
                          className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          {evId}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--text-primary)]">
                    {af.description}
                  </p>
                  {af.recommendation && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Khuyến nghị: {af.recommendation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2">
            <h4 className="text-sm font-bold flex items-center gap-2 text-[var(--text-primary)]">
              <ShieldAlert className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Dấu hiệu giả mạo &amp; Hành vi bất thường
            </h4>
            {aiAnalysis.brandImpersonationSignals.length === 0 &&
            aiAnalysis.abnormalBehaviors.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Chưa phát hiện dấu hiệu giả mạo thương hiệu hoặc hành vi chuyển hướng/gửi form bất thường.
              </p>
            ) : (
              <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                {aiAnalysis.brandImpersonationSignals.map((item) => (
                  <li key={item}>{item}</li>
                ))}
                {aiAnalysis.abnormalBehaviors.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2">
            <h4 className="text-sm font-bold flex items-center gap-2 text-[var(--text-primary)]">
              <Eye className="h-4 w-4 text-sky-500" aria-hidden="true" />
              Kiểm tra thông tin nhạy cảm &amp; Tương tác an toàn
            </h4>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
              {aiAnalysis.sensitiveInfoRequests.map((item) => (
                <li key={item}>{item}</li>
              ))}
              {aiAnalysis.safeInteractionChecks.map((chk) => (
                <li key={chk.action}>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {chk.action}:
                  </span>{' '}
                  {chk.outcome} ({chk.safeNote})
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Browser Sandbox Network & Form Telemetry */}
        {browser?.executed && (
          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-[var(--text-secondary)]">
              <Activity className="h-4 w-4 text-[#1db66b]" aria-hidden="true" />
              Dữ liệu quan sát từ Playwright Browser Sandbox
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[var(--text-secondary)] block">Biểu mẫu phát hiện:</span>
                <span className="font-mono font-bold">
                  {browser.forms.length} form
                  {browser.forms.length > 0
                    ? ` (${browser.forms.map((f) => f.classification).slice(0, 2).join(', ')})`
                    : ''}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Tên miền kết nối:</span>
                <span className="font-mono font-bold">
                  {browser.connectedDomains.length} tên miền ({browser.thirdPartyRequestCount} request ngoài)
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Chuyển hướng quan sát:</span>
                <span className="font-mono font-bold">
                  {browser.redirectChain.length} bước
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Tải tệp tự động:</span>
                <span className="font-mono font-bold">
                  {browser.downloadAttemptsBlocked} lần bị chặn
                </span>
              </div>
            </div>
            {browser.connectedDomains.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Globe className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                {browser.connectedDomains.slice(0, 8).map((dom) => (
                  <span
                    key={dom}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 font-mono text-[11px]"
                  >
                    {dom}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {aiAnalysis.htmlMeta && (
          <div className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Header bảo mật &amp; Tài nguyên nhúng quan sát trực tiếp
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[var(--text-secondary)] block">HSTS:</span>
                <span className="font-mono break-all">
                  {aiAnalysis.htmlMeta.securityHeaders.strictTransportSecurity ? 'Đã bật' : 'Chưa thấy'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">CSP:</span>
                <span className="font-mono break-all">
                  {aiAnalysis.htmlMeta.securityHeaders.contentSecurityPolicy ? 'Đã cấu hình' : 'Chưa thấy'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">X-Frame-Options:</span>
                <span className="font-mono break-all">
                  {aiAnalysis.htmlMeta.securityHeaders.xFrameOptions ?? 'Chưa thấy'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-secondary)] block">Script ngoài miền:</span>
                <span className="font-mono">
                  {aiAnalysis.htmlMeta.externalScriptDomains.length} tên miền
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1 text-xs text-[var(--text-secondary)]">
          {aiAnalysis.evidenceNotes.map((note) => (
            <p key={note} className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{note}</span>
            </p>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
