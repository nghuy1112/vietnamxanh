import { NextResponse } from 'next/server';
import { createAndExecuteScanJob } from '@/lib/services/scan-job-manager';
import { getScanJobBundleById } from '@/lib/services/scan-repository';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = await getScanJobBundleById(id);
  if (!existing) {
    return NextResponse.json(
      { error: `Không tìm thấy phiên quét gốc ${id} để quét lại.` },
      { status: 404 }
    );
  }

  const fwd = request.headers.get('x-forwarded-for');
  const clientIp = fwd ? fwd.split(',')[0].trim() : 'local';

  const outcome = await createAndExecuteScanJob({
    rawUrl: existing.job.normalizedUrl,
    consentToSubmitUrlToThirdParties: existing.job.consentToSubmitUrlToThirdParties,
    forceRescan: true,
    clientIp,
  });

  if (!outcome.ok) {
    return NextResponse.json(
      {
        scanId: outcome.scanId,
        status: outcome.status,
        errorCode: outcome.errorCode,
        error: outcome.error,
      },
      { status: outcome.statusCode }
    );
  }

  return NextResponse.json(
    {
      version: 'v1',
      previousScanId: id,
      scanId: outcome.bundle.job.id,
      status: outcome.bundle.job.status,
      report: outcome.bundle.report,
    },
    { status: 201 }
  );
}
