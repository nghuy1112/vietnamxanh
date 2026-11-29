import { NextResponse } from 'next/server';
import { createAndExecuteScanJob } from '@/lib/services/scan-job-manager';

function extractClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) {
    return fwd.split(',')[0].trim() || 'local';
  }
  return request.headers.get('x-real-ip')?.trim() || 'local';
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      url?: string;
      consentToSubmitUrlToThirdParties?: boolean;
      forceRescan?: boolean;
    };

    const rawUrl = typeof body.url === 'string' ? body.url : '';
    if (!rawUrl.trim()) {
      return NextResponse.json(
        { error: 'Vui lòng cung cấp đường dẫn URL cần kiểm tra.' },
        { status: 400 }
      );
    }

    const outcome = await createAndExecuteScanJob({
      rawUrl,
      consentToSubmitUrlToThirdParties: Boolean(
        body.consentToSubmitUrlToThirdParties
      ),
      forceRescan: Boolean(body.forceRescan),
      clientIp: extractClientIp(request),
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
        scanId: outcome.bundle.job.id,
        status: outcome.bundle.job.status,
        deduplicated: outcome.deduplicated,
        job: outcome.bundle.job,
        result: outcome.bundle.result,
        report: outcome.bundle.report,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể xử lý yêu cầu quét URL.' },
      { status: 500 }
    );
  }
}
