import { NextResponse } from 'next/server';
import { getScanJobBundleById } from '@/lib/services/scan-repository';
import { getRealScanReportById } from '@/lib/services/storage-service';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = await getScanJobBundleById(id);
  if (bundle) {
    return NextResponse.json(
      {
        version: 'v1',
        scanId: bundle.job.id,
        status: bundle.job.status,
        result: bundle.result,
        report: bundle.report,
        artifacts: bundle.artifacts,
      },
      { status: 200 }
    );
  }

  const legacyReport = await getRealScanReportById(id);
  if (!legacyReport) {
    return NextResponse.json(
      { error: `Không tìm thấy báo cáo cho mã ${id}.` },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      version: 'v1',
      scanId: legacyReport.id,
      status: 'COMPLETED',
      report: legacyReport,
    },
    { status: 200 }
  );
}
