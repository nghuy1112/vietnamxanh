export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface BrowserSupportItem {
  id: string;
  name: string;
  iconPath: string;
  statusNote: string;
}

export interface DeviceCarouselSlide {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imagePath: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface LaptopFeatureSlide {
  id: string;
  title: string;
  description: string;
  svgPath: string;
  statusNote: string;
  href: string;
}

export interface FeatureShowcaseItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  routeHref: string;
  phaseNote: string;
}

export const SUPPORTED_BROWSERS: BrowserSupportItem[] = [
  {
    id: 'edge',
    name: 'Microsoft Edge',
    iconPath: '/edge.webp',
    statusNote: 'Dự kiến hỗ trợ Extension (Phase 8)',
  },
  {
    id: 'chrome',
    name: 'Chrome',
    iconPath: '/Chrome.webp',
    statusNote: 'Dự kiến hỗ trợ Extension (Phase 8)',
  },
  {
    id: 'coccoc',
    name: 'Cốc Cốc',
    iconPath: '/Coc%20coc.webp',
    statusNote: 'Dự kiến hỗ trợ Extension (Phase 8)',
  },
  {
    id: 'firefox',
    name: 'Firefox',
    iconPath: '/Firefox.webp',
    statusNote: 'Dự kiến hỗ trợ Extension (Phase 8)',
  },
  {
    id: 'brave',
    name: 'Brave',
    iconPath: '/Brave.webp',
    statusNote: 'Dự kiến hỗ trợ Extension (Phase 8)',
  },
];

export const DEVICE_CAROUSEL_SLIDES: DeviceCarouselSlide[] = [
  {
    id: 'iphone',
    title: 'Kiểm tra nhanh trên Điện thoại',
    subtitle: 'Tra cứu tức thì mọi liên kết SMS, Zalo, Telegram',
    description:
      'Người dùng di động thường đối mặt nguy cơ từ tin nhắn giả mạo ngân hàng và đơn vị giao hàng. Dán liên kết, số điện thoại hoặc số tài khoản vào Việt Nam Xanh để đối chiếu ngay.',
    imagePath: '/banner_iphone.png',
    ctaLabel: 'Kiểm tra ngay',
    ctaHref: '/scan',
  },
  {
    id: 'ipad',
    title: 'Trải nghiệm trực quan trên Máy tính bảng',
    subtitle: 'Giao diện 3 cột rõ ràng, dễ đối chiếu thông tin',
    description:
      'Màn hình phân tích tối ưu cho cả máy tính bảng và thiết bị màn hình lớn, hiển thị đầy đủ nguồn cảnh báo bên thứ ba, thông tin DNS, TLS và RDAP minh bạch.',
    imagePath: '/banner_ipad.png',
    ctaLabel: 'Xem giao diện phân tích',
    ctaHref: '/scan',
  },
  {
    id: 'laptop',
    title: 'An toàn toàn diện trên Máy tính',
    subtitle: 'Hoàn toàn minh bạch với nguồn dữ liệu thời gian thực',
    description:
      'Phân tích sâu hạ tầng tên miền, chứng chỉ số và chuỗi chuyển hướng trước khi bạn đăng nhập hoặc thực hiện giao dịch trực tuyến trên trình duyệt máy tính.',
    imagePath: '/banner_laptop.png',
    ctaLabel: 'Mở công cụ tra cứu',
    ctaHref: '/scan',
  },
  {
    id: 'watch',
    title: 'Bảo vệ mọi lúc, hoàn toàn miễn phí',
    subtitle: 'Nhận diện sớm các mối đe dọa trực tuyến phổ biến',
    description:
      'Cập nhật liên tục dữ liệu từ nguồn OpenPhish mở và cộng đồng người dùng Việt Nam Xanh, hỗ trợ tra cứu hoàn toàn miễn phí không cần cài đặt phức tạp.',
    imagePath: '/banner_watch.png',
    ctaLabel: 'Tìm hiểu hệ sinh thái',
    ctaHref: '/about#extension',
  },
];

export const LAPTOP_FEATURE_SLIDES: LaptopFeatureSlide[] = [
  {
    id: 'safe-browsing',
    title: 'Duyệt web an toàn',
    description:
      'Kiểm tra và đánh dấu các trang web giả mạo thương hiệu, lừa đảo tài chính hoặc phát tán phần mềm độc hại trước khi bạn truy cập.',
    svgPath: '/hoan-toan-mien-phi.svg',
    statusNote: 'Đang hoạt động với dữ liệu trực tiếp',
    href: '/scan?tab=website',
  },
  {
    id: 'warning-screen',
    title: 'Cảnh báo website đáng ngờ',
    description:
      'Phân loại minh bạch theo 3 mức độ An toàn, Cẩn thận và Nguy hiểm, giúp người dùng nhận biết nhanh dấu hiệu bất thường trên trang web.',
    svgPath: '/man-hinh-canh-bao.svg',
    statusNote: 'Đang hoạt động với quy tắc minh bạch',
    href: '/methodology',
  },
  {
    id: 'realtime-protection',
    title: 'Bảo vệ & Kiểm chứng thời gian thực',
    description:
      'Truy vấn trực tiếp bản ghi DNS, chứng chỉ SSL/TLS, dữ liệu đăng ký tên miền RDAP và nhiều nguồn Threat Intelligence ngay tại thời điểm tra cứu.',
    svgPath: '/bao-ve-thoi-gian.svg',
    statusNote: 'Live Forensics Engine',
    href: '/scan',
  },
  {
    id: 'phone-bank-check',
    title: 'Kiểm tra Số điện thoại & Tài khoản ngân hàng',
    description:
      'Nhận diện đầu số nhà mạng Việt Nam, kiểm tra định dạng số tài khoản và đối chiếu báo cáo cộng đồng với cơ chế tự động che ký tự nhạy cảm.',
    svgPath: '/kiem-soat-mang.svg',
    statusNote: 'Đang hoạt động trên nền tảng Web',
    href: '/scan?tab=phone',
  },
  {
    id: 'ai-message-report',
    title: 'AI Phân tích tin nhắn & Báo cáo lừa đảo',
    description:
      'Tự động bóc tách URL, số điện thoại, số tài khoản trong tin nhắn đáng ngờ để quét chéo liên kết và tiếp nhận phản ánh cộng đồng.',
    svgPath: '/lien-ket-chan.svg',
    statusNote: 'Hoạt động + Lộ trình Extension Phase 8',
    href: '/scan?tab=message',
  },
];

export const VERIFICATION_LAYERS = [
  {
    step: '01',
    title: 'Kiểm tra an toàn đầu vào & Chống SSRF',
    description:
      'Chuẩn hóa URL, phân giải DNS và chặn truy cập địa chỉ nội bộ, loopback hoặc metadata service trước khi kết nối.',
  },
  {
    step: '02',
    title: 'Đối chiếu Threat Intelligence trực tiếp',
    description:
      'Truy vấn thời gian thực OpenPhish, Cloudflare Security DNS (1.1.1.2), Quad9 DNS, urlscan.io và crt.sh; phân tách rõ nguồn chưa cấu hình API key.',
  },
  {
    step: '03',
    title: 'Truy xuất Forensics Tên miền & Hạ tầng',
    description:
      'Đọc trực tiếp bản ghi DNS (A, AAAA, NS, MX, TXT), chứng chỉ TLS X.509, dữ liệu đăng ký ICANN RDAP, IP Geolocation và ASN.',
  },
  {
    step: '04',
    title: 'Quan sát HTTP chỉ đọc & Cộng đồng',
    description:
      'Theo dõi chuỗi chuyển hướng HTTP, kiểm tra biểu mẫu mật khẩu và đối chiếu phản ánh đã lưu trong cơ sở dữ liệu cộng đồng.',
  },
] as const;

export const PLATFORM_MODULES_SHOWCASE: FeatureShowcaseItem[] = [
  {
    id: 'website-scanner',
    title: 'Kiểm tra Website thời gian thực',
    subtitle: 'Phân tích trực tiếp DNS, TLS, RDAP và Threat Intel',
    description:
      'Khi bạn nhập một URL, máy chủ thực hiện truy vấn trực tiếp các bản ghi hạ tầng và nguồn Threat Intelligence công khai để tổng hợp đánh giá minh bạch.',
    highlights: [
      'Tách biệt Điểm rủi ro, Độ tin cậy và Độ bao phủ dữ liệu',
      'Không bao giờ ngụy tạo trạng thái "Chưa kiểm tra" thành "An toàn"',
      'Tự động ẩn điểm số khi thiếu dữ liệu tối thiểu',
    ],
    routeHref: '/scan?tab=website',
    phaseNote: 'Đang hoạt động với dữ liệu trực tiếp',
  },
  {
    id: 'ai-scanner',
    title: 'Phân tích Tin nhắn & Nội dung trang',
    subtitle: 'Trích xuất tự động URL, SĐT và quét chéo liên kết',
    description:
      'Tự động tách đường dẫn, số điện thoại và số tài khoản ngân hàng trong văn bản đáng ngờ, đồng thời kiểm tra dấu hiệu thao túng tâm lý.',
    highlights: [
      'Quét chéo trực tiếp các URL trích xuất được bằng Scanner thực tế',
      'Hỗ trợ phân tích nâng cao qua Google Gemini khi cấu hình GEMINI_API_KEY',
      'Không tự động gửi biểu mẫu hoặc nhập dữ liệu thật lên trang đích',
    ],
    routeHref: '/scan?tab=message',
    phaseNote: 'Trích xuất & quét chéo URL trực tiếp',
  },
  {
    id: 'phone-bank',
    title: 'Tra cứu Số điện thoại & Tài khoản',
    subtitle: 'Nhận diện nhà mạng VN & đối chiếu phản ánh cộng đồng',
    description:
      'Chuẩn hóa số điện thoại Việt Nam, kiểm tra định dạng tài khoản ngân hàng và đối chiếu các báo cáo đã tiếp nhận trong kho dữ liệu.',
    highlights: [
      'Ẩn một phần số điện thoại và số tài khoản để bảo vệ quyền riêng tư',
      'Phân biệt giữa xác minh tên tài khoản qua ngân hàng và báo cáo cộng đồng',
      'Không thực hiện giao dịch tài chính chỉ để dò tên chủ tài khoản',
    ],
    routeHref: '/scan?tab=phone',
    phaseNote: 'Đối chiếu dữ liệu phản ánh thực tế',
  },
  {
    id: 'community',
    title: 'Cơ sở dữ liệu Cộng đồng & Nguồn mở',
    subtitle: 'Kết hợp báo cáo người dùng và nguồn OpenPhish thực tế',
    description:
      'Hiển thị danh sách URL phishing đang hoạt động từ nguồn OpenPhish công khai cùng các phản ánh được gửi trực tiếp qua biểu mẫu của nền tảng.',
    highlights: [
      'Lưu trữ và truy vấn báo cáo thực tế qua API /api/reports',
      'Che giấu dữ liệu nhạy cảm cá nhân trên giao diện công khai',
      'Hỗ trợ biểu mẫu yêu cầu xem xét lại / khiếu nại kết luận',
    ],
    routeHref: '/reports',
    phaseNote: 'Đang hoạt động với dữ liệu trực tiếp',
  },
  {
    id: 'extension',
    title: 'Tiện ích Trình duyệt Tự động Bảo vệ',
    subtitle: 'Lộ trình mở rộng cho các trình duyệt nhân Chromium',
    description:
      'Tiện ích Manifest V3 dự kiến triển khai ở Phase 8 cho Chrome, Edge, Cốc Cốc, Firefox và Brave giúp hiển thị cảnh báo ngay trên thanh trình duyệt.',
    highlights: [
      'Chỉ đọc URL tab hiện tại khi có sự cho phép của người dùng',
      'Không thu thập lịch sử duyệt web trái phép',
      'Kết nối trực tiếp tới API kiểm tra của nền tảng',
    ],
    routeHref: '/about#extension',
    phaseNote: 'Lộ trình triển khai Phase 8',
  },
];

export const HOME_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question:
      'Điểm rủi ro từ 0 đến 100 có phải là xác suất chắc chắn website đó lừa đảo không?',
    answer:
      'Không. Điểm rủi ro (0–100) là chỉ số tổng hợp từ các tín hiệu kỹ thuật và Threat Intelligence quan sát được tại thời điểm quét, không phải xác suất lừa đảo tuyệt đối. Vì vậy nền tảng luôn hiển thị đi kèm Độ tin cậy của bằng chứng (Evidence Confidence) và Mức độ bao phủ dữ liệu (Data Coverage).',
  },
  {
    id: 'faq-2',
    question:
      'Tại sao một website không bị các nguồn cảnh báo đánh dấu vẫn có thể chưa an toàn?',
    answer:
      'Các trang web lừa đảo thường sử dụng tên miền mới tạo trong vài giờ hoặc đổi đường dẫn liên tục trước khi kịp xuất hiện trong danh sách đen toàn cầu. Do đó, việc chưa phát hiện cảnh báo không đồng nghĩa chứng nhận an toàn tuyệt đối.',
  },
  {
    id: 'faq-3',
    question:
      'Tại sao một số nhà cung cấp hiển thị trạng thái "Chưa cấu hình API Key"?',
    answer:
      'Các dịch vụ như VirusTotal, Google Web Risk hay URLhaus yêu cầu khóa API riêng từ nhà phát hành. Nền tảng tuyệt đối không ngụy tạo kết quả "An toàn" hoặc "Không tìm thấy" khi chưa có khóa truy cập hợp lệ.',
  },
  {
    id: 'faq-4',
    question:
      'Làm sao để chủ sở hữu website yêu cầu xem xét lại nếu bị đánh dấu nhầm?',
    answer:
      'Nền tảng cung cấp biểu mẫu Yêu cầu xem xét lại (Appeal) tại trang Tài nguyên & Phương pháp đánh giá. Bạn có thể gửi tên miền, email liên hệ và lý do để hệ thống ghi nhận và xử lý.',
  },
  {
    id: 'faq-5',
    question:
      'Thông tin số điện thoại và số tài khoản ngân hàng cộng đồng báo cáo có bị lộ dữ liệu cá nhân không?',
    answer:
      'Mọi số điện thoại và số tài khoản ngân hàng khi hiển thị công khai đều được hệ thống tự động che một phần ký tự (ví dụ 098***4521 hoặc 1903***8899) nhằm bảo vệ quyền riêng tư.',
  },
];
