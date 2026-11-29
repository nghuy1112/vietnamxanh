import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Lock,
  ShieldAlert,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { BRAND_CONFIG } from '@/lib/constants/brand';
import { PROVIDER_STATUS_CONFIG } from '@/lib/constants/risk-levels';
import { formatDateTimeVi } from '@/lib/utils/cn';
import { IntelProviderResult } from '@/types/provider';
import { RiskLevel } from '@/types/risk';

interface ThreatIntelListProps {
  providers: IntelProviderResult[];
  riskLevel: RiskLevel;
  scanTimestamp?: string;
}

function StatusIcon({
  iconKey,
}: {
  iconKey: (typeof PROVIDER_STATUS_CONFIG)[keyof typeof PROVIDER_STATUS_CONFIG]['iconKey'];
}) {
  switch (iconKey) {
    case 'alert':
      return <ShieldAlert className="h-3.5 w-3.5 text-[#f04f45] shrink-0" aria-hidden="true" />;
    case 'check':
      return <CheckCircle2 className="h-3.5 w-3.5 text-[#1db66b] shrink-0" aria-hidden="true" />;
    case 'clock':
      return <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
    case 'off':
      return <XCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />;
    case 'wifi_off':
      return <WifiOff className="h-3.5 w-3.5 text-orange-500 shrink-0" aria-hidden="true" />;
    case 'lock':
      return <Lock className="h-3.5 w-3.5 text-zinc-500 shrink-0" aria-hidden="true" />;
  }
}

export function ThreatIntelList({
  providers,
  riskLevel,
  scanTimestamp,
}: ThreatIntelListProps) {
  const detectedCount = providers.filter((p) => p.status === 'detected').length;

  let bannerBgClass = 'bg-[#1db66b] text-white';
  let bannerTitle = 'An toàn';
  let bannerSubtitle = 'Không phát hiện cảnh báo từ nguồn bảo mật & AI';

  if (riskLevel === 'high' || riskLevel === 'critical') {
    bannerBgClass = 'bg-[#f04f45] text-white';
    bannerTitle = riskLevel === 'critical' ? 'Nguy hiểm nghiêm trọng' : 'Nguy hiểm';
    bannerSubtitle =
      detectedCount > 0
        ? `${detectedCount} nguồn cảnh báo & AI xác nhận rủi ro cao`
        : 'Phân tích Tiêu chuẩn + AI xác nhận rủi ro mức cao';
  } else if (riskLevel === 'medium') {
    bannerBgClass = 'bg-[#e07a2e] text-white';
    bannerTitle = 'Rủi ro trung bình';
    bannerSubtitle =
      detectedCount > 0
        ? `${detectedCount} nguồn phát hiện — tổng hợp ở mức trung bình`
        : 'Có yếu tố rủi ro cần thận trọng khi truy cập';
  } else if (riskLevel === 'caution') {
    bannerBgClass = 'bg-[#e3b142] text-white';
    bannerTitle = 'Cẩn thận';
    bannerSubtitle = 'Có yếu tố cần kiểm chứng thêm trước khi thao tác';
  } else if (riskLevel === 'insufficient_data') {
    bannerBgClass = 'bg-slate-600 text-white';
    bannerTitle = 'Chưa đủ dữ liệu';
    bannerSubtitle = 'Chưa thu thập đủ nguồn xác minh';
  }

  return (
    <Card id="section-threat-intel" className="h-full flex flex-col">
      <CardHeader className="pb-4 space-y-3">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt={`Logo ${BRAND_CONFIG.displayName}`}
            className="h-6 w-6 object-contain shrink-0"
          />
          <h2 className="text-base sm:text-lg font-bold text-[#102f35] dark:text-white leading-snug">
            Kết quả từ {BRAND_CONFIG.displayName}
          </h2>
        </div>

        {/* Large Status Box matching Screenshot #3 */}
        <div
          className={`rounded-xl px-4 py-3 text-center shadow-xs ${bannerBgClass}`}
        >
          <p className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {bannerTitle}
          </p>
          <p className="mt-1 text-[11px] font-medium opacity-95">
            {bannerSubtitle}
          </p>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between space-y-4 pt-1">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#102f35] dark:text-white">
            <Globe className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
            <span>Kết quả từ bên thứ ba ({providers.length})</span>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]/70">
            {providers.map((provider) => {
              const statusMeta = PROVIDER_STATUS_CONFIG[provider.status];
              return (
                <div key={provider.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-semibold text-[#102f35] dark:text-white truncate">
                        {provider.name}
                      </span>
                      {provider.externalUrl && (
                        <a
                          href={provider.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Mở ${provider.name} trong tab mới`}
                          className="text-[var(--text-secondary)] hover:text-[#1db66b] shrink-0"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${statusMeta.badgeClass}`}
                    >
                      <StatusIcon iconKey={statusMeta.iconKey} />
                      {provider.status === 'detected'
                        ? 'Đã phát hiện (Detected)'
                        : provider.status === 'clean'
                          ? 'Không phát hiện (Not detected)'
                          : provider.status === 'unchecked'
                            ? 'Chưa có dữ liệu (No data)'
                            : provider.status === 'unavailable'
                              ? provider.providerStatusCode === 'RATE_LIMITED'
                                ? 'Giới hạn (Rate limited)'
                                : 'Không khả dụng (Error)'
                              : provider.status === 'connection_error'
                                ? 'Lỗi kết nối (Error)'
                                : 'Chưa cấu hình (Not configured)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                    {provider.summary}
                  </p>
                  {provider.providerMode && (
                    <p className="text-[10px] font-mono text-[var(--text-secondary)]/80">
                      Chế độ: {provider.providerMode} · {provider.detailLabel}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="rounded-lg bg-[var(--bg-surface-muted)] p-2.5 text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
            <AlertCircle
              className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              Các nguồn chưa cấu hình API key hiển thị rõ &ldquo;Không khả dụng&rdquo;, tuyệt đối không thay thế bằng &ldquo;Không phát hiện&rdquo;.
            </span>
          </div>

          {scanTimestamp && (
            <p className="text-[11px] text-[var(--text-secondary)]">
              Ngày cập nhật: {formatDateTimeVi(scanTimestamp)}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
