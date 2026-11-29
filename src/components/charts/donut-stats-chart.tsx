interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutStatsChartProps {
  totalLabel: string;
  caption: string;
  segments: DonutSegment[];
}

export function DonutStatsChart({
  totalLabel,
  caption,
  segments,
}: DonutStatsChartProps) {
  const radius = 82;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  const computedSegments = segments.reduce<
    Array<DonutSegment & { dash: number; offset: number }>
  >((acc, seg) => {
    const prevSum = acc.reduce((sum, item) => sum + item.dash, 0);
    const ratio = total > 0 ? seg.value / total : 0;
    const dash = ratio * circumference;
    acc.push({
      ...seg,
      dash,
      offset: prevSum,
    });
    return acc;
  }, []);

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative h-60 w-60 sm:h-72 sm:w-72">
        <svg
          viewBox="0 0 210 210"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={`Biểu đồ tổng số ${totalLabel} ${caption}`}
        >
          <circle
            cx="105"
            cy="105"
            r={radius}
            fill="none"
            stroke="#10363b"
            strokeWidth="22"
          />
          {total > 0 &&
            computedSegments.map((seg) => (
              <circle
                key={seg.label}
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="22"
                strokeDasharray={`${seg.dash} ${circumference}`}
                strokeDashoffset={-seg.offset}
              />
            ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <span className="text-3xl sm:text-4xl font-extrabold font-mono text-white tracking-tight">
            {totalLabel}
          </span>
          <span className="mt-1.5 text-[11px] sm:text-xs text-white/75 leading-snug">
            {caption}
          </span>
        </div>
      </div>
    </div>
  );
}
