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
      { error: `Không tìm thấy scan job với mã ${id}.` },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      version: 'v1',
      scanId: bundle.job.id,
      status: bundle.job.status,
      job: bundle.job,
      result: bundle.result,
      eventsCount: bundle.events.length,
    },
    { status: 200 }
  );
}
