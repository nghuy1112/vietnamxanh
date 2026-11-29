import {
  ArrowRight,
  Calendar,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Lock,
  MapPin,
  Network,
  Search,
  Server,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTimeVi } from '@/lib/utils/cn';
import { DomainForensics } from '@/types/scan';

interface ForensicsPanelProps {
  forensics: DomainForensics;
}

function ForensicsRow({
  icon,
  label,
  value,
  mono = false,
  extra,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
  mono?: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-[var(--border-subtle)]/60 last:border-b-0 text-xs sm:text-sm">
      <div className="flex items-center gap-2 text-[var(--text-secondary)] shrink-0">
        {icon}
        <span>{label}</span>
      </div>
      <div className="flex flex-col items-end gap-1 text-right min-w-0">
        <span
          className={`break-all font-medium ${
            value
              ? mono
                ? 'font-mono text-[#102f35] dark:text-white'
                : 'text-[#102f35] dark:text-white'
              : 'text-[var(--text-secondary)] italic'
          }`}
        >
          {value ?? 'Chưa có dữ liệu'}
        </span>
        {extra}
      </div>
    </div>
  );
}

export function WebsiteForensicsPanel({ forensics }: ForensicsPanelProps) {
  const hasAnyCoreData = Boolean(
    forensics.ipAddress ||
      forensics.registrar ||
      forensics.registrationDate ||
      forensics.dnsRecords.length > 0 ||
      forensics.tlsCertificate.available
  );

  return (
    <Card id="section-forensics" className="h-full flex flex-col">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-[#102f35] dark:text-white">
          <FileText className="h-4 w-4 text-[#1db66b] shrink-0" aria-hidden="true" />
          Thông tin bổ sung
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 space-y-4 pt-1">
        {!hasAnyCoreData ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-6 text-center text-xs sm:text-sm text-[var(--text-secondary)]">
            Không tìm thấy dữ liệu kỹ thuật cho tên miền này.
          </div>
        ) : null}

        <div className="space-y-0.5">
          <ForensicsRow
            icon={<Network className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Địa chỉ IP"
            value={forensics.ipAddress}
            mono
            extra={
              forensics.ipAddress ? (
                <a
                  href={`https://ipwho.is/${encodeURIComponent(forensics.ipAddress)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[#10363b] dark:text-emerald-200 hover:border-[#1db66b] transition-colors"
                >
                  <Search className="h-2.5 w-2.5" aria-hidden="true" />
                  Kiểm tra thêm
                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                </a>
              ) : undefined
            }
          />
          <ForensicsRow
            icon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
            label="IP có vị trí"
            value={forensics.ipLocation}
          />
          <ForensicsRow
            icon={<Server className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Nhà cung cấp"
            value={
              forensics.asn || forensics.hostingProvider
                ? `${forensics.asn ? `${forensics.asn} ` : ''}${forensics.hostingProvider ?? ''}`.trim()
                : null
            }
          />
          <ForensicsRow
            icon={<Info className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Nhà đăng ký"
            value={forensics.registrar}
          />
          <ForensicsRow
            icon={<Globe className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Tên miền"
            value={forensics.domain}
            mono
          />
          <ForensicsRow
            icon={<Calendar className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Ngày đăng ký"
            value={
              forensics.registrationDate
                ? formatDateTimeVi(forensics.registrationDate)
                : null
            }
          />
          <ForensicsRow
            icon={<Calendar className="h-3.5 w-3.5" aria-hidden="true" />}
            label="Ngày hết hạn"
            value={
              forensics.expirationDate
                ? formatDateTimeVi(forensics.expirationDate)
                : null
            }
          />
        </div>

        {/* TLS Box */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#102f35] dark:text-white">
              <Lock className="h-3.5 w-3.5 text-[#1db66b]" aria-hidden="true" />
              Chứng chỉ SSL / TLS
            </span>
            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
              {forensics.tlsCertificate.available
                ? forensics.tlsCertificate.protocol ?? 'TLS'
                : 'Không có'}
            </span>
          </div>
          {forensics.tlsCertificate.available ? (
            <div className="text-[11px] text-[var(--text-secondary)] space-y-0.5">
              <p>Đơn vị cấp: {forensics.tlsCertificate.issuer ?? 'Chưa rõ'}</p>
              <p>
                Trạng thái xác thực:{' '}
                {forensics.tlsCertificate.authorized
                  ? 'Hợp lệ'
                  : `Không tin cậy (${forensics.tlsCertificate.authorizationError ?? 'Lỗi'})`}
              </p>
              <p>Hết hạn: {forensics.tlsCertificate.validTo ?? 'Chưa có dữ liệu'}</p>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-secondary)]">
              Không phát hiện chứng chỉ TLS trên cổng 443.
            </p>
          )}
        </div>

        {/* DNS Records */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Bản ghi DNS ({forensics.dnsRecords.length})
          </p>
          {forensics.dnsRecords.length > 0 ? (
            <div className="max-h-36 overflow-y-auto rounded-xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]/60 text-[11px] font-mono">
              {forensics.dnsRecords.map((rec, idx) => (
                <div key={`${rec.type}-${idx}`} className="flex items-start gap-2 px-2.5 py-1.5">
                  <span className="w-11 shrink-0 font-bold text-[#1db66b]">
                    {rec.type}
                  </span>
                  <span className="break-all text-[#102f35] dark:text-white">{rec.value}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] italic">Chưa có dữ liệu DNS</p>
          )}
        </div>

        {/* Redirect Chain */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Chuyển hướng HTTP ({forensics.redirectChain.length} bước)
          </p>
          {forensics.redirectChain.length > 0 ? (
            <div className="space-y-1">
              {forensics.redirectChain.map((hop) => (
                <div
                  key={`${hop.step}-${hop.url}`}
                  className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface-muted)] px-2.5 py-1.5 text-[11px] font-mono"
                >
                  <span className="font-bold text-[#1db66b]">{hop.statusCode}</span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span className="truncate">{hop.url}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] italic">
              Chưa ghi nhận chuyển hướng HTTP
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
