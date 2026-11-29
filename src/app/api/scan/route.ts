import { NextResponse } from 'next/server';
import { runLiveWebsiteScan } from '@/lib/services/scan-orchestrator';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      url?: string;
      consentToSubmitUrlToThirdParties?: boolean;
      forceRescan?: boolean;
    };
    const rawUrl = typeof body.url === 'string' ? body.url : '';
    const fwd = request.headers.get('x-forwarded-for');
    const clientIp = fwd ? fwd.split(',')[0].trim() : 'local';

    const result = await runLiveWebsiteScan(rawUrl, {
      consentToSubmitUrlToThirdParties: body.consentToSubmitUrlToThirdParties,
      forceRescan: body.forceRescan,
      clientIp,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, errorCode: result.errorCode, scanId: result.scanId },
        { status: result.statusCode }
      );
    }

    return NextResponse.json(
      { scanId: result.scanId, status: result.status, report: result.report },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể xử lý yêu cầu kiểm tra URL.' },
      { status: 500 }
    );
  }
}
