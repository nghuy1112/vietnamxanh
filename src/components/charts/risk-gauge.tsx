import { RISK_LEVEL_CONFIG } from '@/lib/constants/risk-levels';
import { RiskLevel } from '@/types/risk';

interface RiskGaugeProps {
  score: number | null;
  riskLevel: RiskLevel;
}

export function RiskGauge({ score, riskLevel }: RiskGaugeProps) {
  const meta = RISK_LEVEL_CONFIG[riskLevel];
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const clamped = score === null ? 0 : Math.min(100, Math.max(0, score));
  const strokeDashoffset =
    score === null
      ? circumference
      : circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 144 144"
        className="h-36 w-36 -rotate-90"
        role="img"
        aria-label={
          score === null
            ? 'Chưa đủ dữ liệu để tính điểm rủi ro'
            : `Điểm rủi ro ${score} trên 100`
        }
      >
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-slate-200 dark:text-emerald-950"
          strokeWidth="12"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke={meta.ringColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {score === null ? (
          <>
            <span className="text-xl font-bold font-mono text-slate-600 dark:text-slate-300">
              N/A
            </span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Thiếu dữ liệu
            </span>
          </>
        ) : (
          <>
            <span className={`text-3xl font-bold font-mono ${meta.textClass}`}>
              {score}
            </span>
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              / 100 điểm
            </span>
          </>
        )}
      </div>
    </div>
  );
}
