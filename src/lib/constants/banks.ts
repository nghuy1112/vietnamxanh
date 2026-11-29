export interface BankOption {
  code: string;
  shortName: string;
  fullName: string;
  accountHint: string;
}

export const VIETNAM_BANKS: BankOption[] = [
  {
    code: 'VCB',
    shortName: 'Vietcombank',
    fullName: 'Ngân hàng TMCP Ngoại thương Việt Nam',
    accountHint: 'Thường gồm 10 hoặc 13 chữ số',
  },
  {
    code: 'TCB',
    shortName: 'Techcombank',
    fullName: 'Ngân hàng TMCP Kỹ thương Việt Nam',
    accountHint: 'Thường gồm 12 hoặc 14 chữ số',
  },
  {
    code: 'MB',
    shortName: 'MB Bank',
    fullName: 'Ngân hàng TMCP Quân đội',
    accountHint: 'Thường gồm 10 đến 13 chữ số',
  },
  {
    code: 'BIDV',
    shortName: 'BIDV',
    fullName: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',
    accountHint: 'Thường gồm 10 hoặc 14 chữ số',
  },
  {
    code: 'CTG',
    shortName: 'VietinBank',
    fullName: 'Ngân hàng TMCP Công thương Việt Nam',
    accountHint: 'Thường gồm 12 chữ số',
  },
  {
    code: 'AGR',
    shortName: 'Agribank',
    fullName: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    accountHint: 'Thường gồm 13 chữ số',
  },
  {
    code: 'ACB',
    shortName: 'ACB',
    fullName: 'Ngân hàng TMCP Á Châu',
    accountHint: 'Thường gồm 8 đến 12 chữ số',
  },
  {
    code: 'VPB',
    shortName: 'VPBank',
    fullName: 'Ngân hàng TMCP Việt Nam Thịnh Vượng',
    accountHint: 'Thường gồm 9 đến 12 chữ số',
  },
  {
    code: 'TPB',
    shortName: 'TPBank',
    fullName: 'Ngân hàng TMCP Tiên Phong',
    accountHint: 'Thường gồm 11 chữ số',
  },
  {
    code: 'STB',
    shortName: 'Sacombank',
    fullName: 'Ngân hàng TMCP Sài Gòn Thương Tín',
    accountHint: 'Thường gồm 12 chữ số',
  },
];

export const SCAM_CATEGORIES = [
  'Giả mạo ngân hàng / tổ chức tài chính',
  'Giả mạo cơ quan nhà nước / dịch vụ công',
  'Lừa đảo đầu tư tiền ảo / sàn tài chính',
  'Tuyển dụng việc nhẹ lương cao / cộng tác viên',
  'Lừa đảo mua bán hàng trực tuyến / chuyển khoản cọc',
  'Chiếm đoạt tài khoản mạng xã hội / gửi link OTP',
  'Phát tán mã độc / phần mềm gián điệp',
  'Giả mạo thông báo trúng thưởng / khuyến mãi',
] as const;
