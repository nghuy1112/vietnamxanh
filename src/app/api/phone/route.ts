import { NextResponse } from 'next/server';
import { findCommunityReportsForPhone } from '@/lib/services/storage-service';
import { maskPhoneNumber } from '@/lib/utils/cn';
import { validateVietnamPhone } from '@/lib/validators/scan-validators';
import { PhoneLookupResult } from '@/types/scan';

function detectVietnameseCarrier(normalizedPhone: string): {
  carrier: string;
  lineType: string;
} {
  if (normalizedPhone.startsWith('1800')) {
    return { carrier: 'Đầu số miễn cước (1800)', lineType: 'Tổng đài dịch vụ' };
  }
  if (normalizedPhone.startsWith('1900')) {
    return { carrier: 'Đầu số tính cước (1900)', lineType: 'Tổng đài dịch vụ' };
  }
  const prefix3 = normalizedPhone.slice(0, 3);
  if (['032', '033', '034', '035', '036', '037', '038', '039', '086', '096', '097', '098'].includes(prefix3)) {
    return { carrier: 'Viettel', lineType: 'Di động' };
  }
  if (['070', '076', '077', '078', '079', '089', '090', '093'].includes(prefix3)) {
    return { carrier: 'MobiFone', lineType: 'Di động' };
  }
  if (['081', '082', '083', '084', '085', '088', '091', '094'].includes(prefix3)) {
    return { carrier: 'VinaPhone', lineType: 'Di động' };
  }
  if (['052', '056', '058', '092'].includes(prefix3)) {
    return { carrier: 'Vietnamobile', lineType: 'Di động' };
  }
  if (['059', '099'].includes(prefix3)) {
    return { carrier: 'Gmobile', lineType: 'Di động' };
  }
  if (['055', '087'].includes(prefix3)) {
    return { carrier: 'Mạng di động ảo (MVNO)', lineType: 'Di động' };
  }
  return { carrier: 'Chưa xác định đầu số nhà mạng', lineType: 'Không rõ' };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { phone?: string };
    const validation = validateVietnamPhone(body.phone ?? '');
    if (!validation.valid || !validation.normalizedValue) {
      return NextResponse.json(
        { error: validation.errorMessage ?? 'Số điện thoại không hợp lệ.' },
        { status: 400 }
      );
    }

    const normalized = validation.normalizedValue;
    const { carrier, lineType } = detectVietnameseCarrier(normalized);
    const matches = await findCommunityReportsForPhone(normalized);
    const maskedPhone = maskPhoneNumber(normalized);

    const result: PhoneLookupResult = {
      normalizedPhone: normalized,
      maskedPhone,
      carrier,
      lineType,
      communityMatchesCount: matches.length,
      matchedReports: matches,
      summary:
        matches.length > 0
          ? `Tìm thấy ${matches.length} phản ánh cộng đồng khớp với số điện thoại ${maskedPhone} trong cơ sở dữ liệu hệ thống.`
          : `Chưa ghi nhận phản ánh cộng đồng nào đối với số ${maskedPhone} trong kho dữ liệu hiện tại. Vẫn cần cảnh giác với các cuộc gọi mạo danh cơ quan chức năng hoặc yêu cầu chuyển tiền.`,
    };

    return NextResponse.json({ result }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể xử lý tra cứu số điện thoại.' },
      { status: 500 }
    );
  }
}
