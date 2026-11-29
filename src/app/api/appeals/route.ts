import { NextResponse } from 'next/server';
import { saveAppealRequest } from '@/lib/services/storage-service';
import { AppealRequestPayload } from '@/types/report';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<AppealRequestPayload>;
    if (
      !body.targetDomainOrId?.trim() ||
      !body.contactEmail?.trim() ||
      !body.organizationName?.trim() ||
      !body.reason ||
      body.reason.trim().length < 20
    ) {
      return NextResponse.json(
        { error: 'Vui lòng điền đầy đủ thông tin và lý do tối thiểu 20 ký tự.' },
        { status: 400 }
      );
    }

    const saved = await saveAppealRequest({
      targetDomainOrId: body.targetDomainOrId.trim(),
      contactEmail: body.contactEmail.trim(),
      organizationName: body.organizationName.trim(),
      reason: body.reason.trim(),
      supportingUrl: body.supportingUrl?.trim(),
    });

    return NextResponse.json({ appeal: saved }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể ghi nhận yêu cầu xem xét lại.' },
      { status: 500 }
    );
  }
}
