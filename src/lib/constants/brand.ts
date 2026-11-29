export const BRAND_CONFIG = {
  displayName: 'Việt Nam Xanh',
  shortCode: 'VNX',
  projectCode: 'VietNamXanh',
  phaseLabel: 'Trực tiếp',
  tagline: 'Kiểm tra trước khi tin tưởng.',
  heroTitlePrimary: 'BẠN CÓ ĐANG',
  heroTitleHighlight: 'LƯỚT MẠNG AN TOÀN?',
  heroDescription:
    'Kiểm tra lừa đảo trực tuyến: phân tích đường dẫn, tên miền, chứng chỉ SSL/TLS, số điện thoại, tài khoản ngân hàng và phản ánh cộng đồng theo thời gian thực.',
  domain: 'vietnamxanh.vn',
  contactEmail: 'lienhe@vietnamxanh.vn',
  abuseEmail: 'baocao@vietnamxanh.vn',
  organizationLegalNote:
    'Nền tảng cộng đồng Việt Nam Xanh hỗ trợ kiểm tra rủi ro trực tuyến, nâng cao an toàn số cho người dùng Việt Nam.',
  disclaimerText:
    'Kết quả chỉ mang tính chất hỗ trợ đánh giá rủi ro. Không tìm thấy cảnh báo không đồng nghĩa với việc website chắc chắn an toàn. Nền tảng tổng hợp dữ liệu kỹ thuật công khai và phản ánh cộng đồng để tham khảo.',
} as const;

export const MAIN_NAV_ITEMS = [
  { label: 'Tin tức', href: '/reports' },
  { label: 'Tài nguyên', href: '/methodology' },
  { label: 'Bảng xếp hạng', href: '/reports?tab=ranking' },
  { label: 'Truyền thông', href: '/#truyen-thong' },
  { label: 'Đối tác', href: '/#doi-tac' },
  { label: 'Về chúng tôi', href: '/about' },
] as const;

export const HERO_QUICK_ACTIONS = [
  {
    id: 'action-scan-web',
    label: 'Kiểm tra độ an toàn',
    href: '/scan?tab=website',
    tone: 'emerald' as const,
  },
  {
    id: 'action-report',
    label: 'Tình hình lừa đảo',
    href: '/reports',
    tone: 'amber' as const,
  },
  {
    id: 'action-methodology',
    label: 'Thư viện chống lừa đảo',
    href: '/methodology',
    tone: 'violet' as const,
  },
  {
    id: 'action-ai',
    label: 'AI Phân tích tin nhắn',
    href: '/scan?tab=message',
    tone: 'rose' as const,
  },
  {
    id: 'action-community',
    label: 'Báo cáo lừa đảo ngay',
    href: '/reports/submit',
    tone: 'sky' as const,
  },
] as const;
