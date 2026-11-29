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
      { error: `Không tìm thấy trạng thái scan job ${id}.` },
      { status: 404 }
    );
  }

  const latestEvent = bundle.events[bundle.events.length - 1] ?? null;

  return NextResponse.json(
    {
      version: 'v1',
      scanId: bundle.job.id,
      status: bundle.job.status,
      progressPercent: latestEvent?.progressPercent ?? 0,
      currentMessage: latestEvent?.message ?? null,
      preliminaryWarning: latestEvent?.preliminaryWarning ?? null,
      startedAt: bundle.job.startedAt,
      completedAt: bundle.job.completedAt,
      errorCode: bundle.job.errorCode,
      steps: bundle.events,
    },
    { status: 200 }
  );
}
