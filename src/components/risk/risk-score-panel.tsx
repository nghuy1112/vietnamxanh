import { AlertTriangle, CheckCircle2, Info, ShieldAlert, ShieldQuestion } from 'lucide-react';
import { RiskGauge } from '@/components/charts/risk-gauge';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  CONFIDENCE_LABELS,
  RISK_LEVEL_CONFIG,
} from '@/lib/constants/risk-levels';
import { RiskVerdict } from '@/types/risk';

interface RiskScorePanelProps {
  verdict: RiskVerdict;
}

export function RiskScorePanel({ verdict }: RiskScorePanelProps) {
  const levelMeta = RISK_LEVEL_CONFIG[verdict.riskLevel];
  const confMeta = CONFIDENCE_LABELS[verdict.confidence];
  const coveragePct = Math.round(
    (verdict.dataCoverage.availableGroups / Math.max(1, verdict.dataCoverage.totalGroups)) * 100
  );

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Gauge */}
          <div className="lg:col-span-3 flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] pb-5 lg:pb-0 lg:pr-6">
            <RiskGauge score={verdict.riskScore} riskLevel={verdict.riskLevel} />
            <span
              className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${levelMeta.badgeClass}`}
            >
              {verdict.riskLevel === 'low' && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {(verdict.riskLevel === 'caution' || verdict.riskLevel === 'medium') && (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {(verdict.riskLevel === 'high' || verdict.riskLevel === 'critical') && (
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {verdict.riskLevel === 'insufficient_data' && (
                <ShieldQuestion className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {levelMeta.label}
            </span>
          </div>

          {/* Verdict Details + Separated Confidence & Coverage */}
          <div className="lg:col-span-9 space-y-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                {verdict.headline}
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                {verdict.summary}
              </p>
              {verdict.evidenceIds && verdict.evidenceIds.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Bằng chứng liên kết:
                  </span>
                  {verdict.evidenceIds.map((id) => (
                    <span
                      key={id}
                      className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Đánh giá Tổng hợp (Tiêu chuẩn + AI)
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${levelMeta.badgeClass}`}
                  >
                    {levelMeta.label}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {verdict.confidenceReason}{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    (Mức chắc chắn bằng chứng: {confMeta.label})
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Mức bao phủ dữ liệu (Data Coverage)
                  </span>
                  <Badge variant="neutral">{verdict.dataCoverage.label}</Badge>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-emerald-950">
                  <div
                    className="h-full rounded-full bg-[#1db66b] transition-all"
                    style={{ width: `${coveragePct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  Tỷ lệ nhóm kiểm chứng kỹ thuật thu thập được dữ liệu thực tế cho kết luận thống nhất.
                </p>
              </div>
            </div>

            {verdict.limitations.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] flex items-start gap-2">
                <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-0.5">
                  {verdict.limitations.map((item) => (
                    <p key={item}>{item}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
