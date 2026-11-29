import { NextResponse } from 'next/server';
import { VIETNAM_BANKS } from '@/lib/constants/banks';
import { findCommunityReportsForBank } from '@/lib/services/storage-service';
import { maskBankAccountNumber } from '@/lib/utils/cn';
import { validateBankAccount } from '@/lib/validators/scan-validators';
import { BankLookupResult } from '@/types/scan';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bankCode?: string;
      accountNumber?: string;
    };
    const bankCode = (body.bankCode ?? '').trim();
    const accountNumber = (body.accountNumber ?? '').trim();

    const validation = validateBankAccount(bankCode, accountNumber);
    if (!validation.valid || !validation.normalizedValue) {
      return NextResponse.json(
        { error: validation.errorMessage ?? 'Thông tin tài khoản ngân hàng chưa hợp lệ.' },
        { status: 400 }
      );
    }

    const bank = VIETNAM_BANKS.find((b) => b.code === bankCode);
    if (!bank) {
      return NextResponse.json(
        { error: 'Ngân hàng được chọn không nằm trong danh sách hỗ trợ.' },
        { status: 400 }
      );
    }

    const matches = await findCommunityReportsForBank(
      bank.code,
      validation.normalizedValue
    );
    const maskedAccountNumber = maskBankAccountNumber(validation.normalizedValue);

    const result: BankLookupResult = {
      bankCode: bank.code,
      bankName: bank.shortName,
      maskedAccountNumber,
      formatValid: true,
      accountHint: bank.accountHint,
      accountNameVerificationNote:
        'Hệ thống không thực hiện giao dịch chuyển khoản để dò tên chủ tài khoản. Xác minh tên tài khoản chính thức chỉ thực hiện khi kết nối cổng đối tác ngân hàng được cấp phép.',
      communityMatchesCount: matches.length,
      matchedReports: matches,
      summary:
        matches.length > 0
          ? `Phát hiện ${matches.length} phản ánh cộng đồng liên quan tới tài khoản ${bank.shortName} (${maskedAccountNumber}).`
          : `Chưa ghi nhận phản ánh gian lận nào khớp với ${bank.shortName} (${maskedAccountNumber}) trong cơ sở dữ liệu hiện tại. Hãy luôn đối chiếu kỹ tên người thụ hưởng và lý do chuyển khoản.`,
    };

    return NextResponse.json({ result }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể xử lý tra cứu tài khoản ngân hàng.' },
      { status: 500 }
    );
  }
}
