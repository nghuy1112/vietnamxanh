import { NextResponse } from 'next/server';
import {
  addCommunityReport,
  getAllPublicFeedAndCommunityReports,
} from '@/lib/services/storage-service';
import { SubmitReportPayload } from '@/types/report';

export async function GET() {
  try {
    const data = await getAllPublicFeedAndCommunityReports();
    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể tải dữ liệu báo cáo.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as Partial<SubmitReportPayload>;
    if (
      !payload.targetType ||
      !payload.targetValue?.trim() ||
      !payload.scamType?.trim() ||
      !payload.description ||
      payload.description.trim().length < 20 ||
      !payload.confirmedAccuracy
    ) {
      return NextResponse.json(
        { error: 'Thông tin phản ánh chưa đầy đủ hoặc chưa xác nhận cam kết tính trung thực.' },
        { status: 400 }
      );
    }

    const saved = await addCommunityReport({
      targetType: payload.targetType,
      targetValue: payload.targetValue,
      bankCode: payload.bankCode,
      scamType: payload.scamType,
      description: payload.description,
      affectedRegion: payload.affectedRegion,
      evidenceFileNames: Array.isArray(payload.evidenceFileNames)
        ? payload.evidenceFileNames
        : [],
      confirmedAccuracy: true,
    });

    return NextResponse.json({ report: saved }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể lưu phản ánh cộng đồng.' },
      { status: 500 }
    );
  }
}
