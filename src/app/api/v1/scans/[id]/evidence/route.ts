import { NextResponse } from 'next/server';
import { getScanJobBundleById } from '@/lib/services/scan-repository';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = await getScanJobBundleById(id);
  if (!bundle) {
    return NextResponse.json(
      { error: `Không tìm thấy bằng chứng cho scan job ${id}.` },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      version: 'v1',
      scanId: bundle.job.id,
      domain: bundle.job.domain,
      evidences: bundle.evidences,
      providerResults: bundle.providerResults,
      browserFindings: bundle.browserFindings,
      aiFindings: bundle.aiFindings,
    },
    { status: 200 }
  );
}
