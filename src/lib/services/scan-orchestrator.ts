import { WebsiteScanReport } from '@/types/scan';
import { createAndExecuteScanJob } from './scan-job-manager';

export type ScanExecutionResult =
  | { ok: true; report: WebsiteScanReport; scanId: string; status: string }
  | { ok: false; error: string; statusCode: number; errorCode?: string; scanId?: string };

export async function runLiveWebsiteScan(
  rawUrl: string,
  options?: {
    consentToSubmitUrlToThirdParties?: boolean;
    forceRescan?: boolean;
    clientIp?: string;
  }
): Promise<ScanExecutionResult> {
  const outcome = await createAndExecuteScanJob({
    rawUrl,
    consentToSubmitUrlToThirdParties: options?.consentToSubmitUrlToThirdParties,
    forceRescan: options?.forceRescan,
    clientIp: options?.clientIp,
  });

  if (!outcome.ok) {
    return {
      ok: false,
      error: outcome.error,
      statusCode: outcome.statusCode,
      errorCode: outcome.errorCode,
      scanId: outcome.scanId,
    };
  }

  if (!outcome.bundle.report) {
    return {
      ok: false,
      error: 'Phiên quét chưa tạo được báo cáo hoàn chỉnh.',
      statusCode: 500,
    };
  }

  return {
    ok: true,
    report: outcome.bundle.report,
    scanId: outcome.bundle.job.id,
    status: outcome.bundle.job.status,
  };
}
