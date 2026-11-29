import { NextResponse } from 'next/server';
import { getRealScanReportById } from '@/lib/services/storage-service';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = await getRealScanReportById(id);
  if (!report) {
    return NextResponse.json(
      { error: 'Không tìm thấy báo cáo kiểm tra theo mã yêu cầu.' },
      { status: 404 }
    );
  }
  return NextResponse.json({ report }, { status: 200 });
}
