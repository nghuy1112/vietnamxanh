import { HttpInspectionResult } from './forensics-service';
import { BrowserObservationData } from '@/types/scan';

export interface DeepPhishingSignal {
  id: string;
  category:
    | 'paas_brand_impersonation'
    | 'dead_phishing_endpoint'
    | 'brand_subdomain_deception'
    | 'credential_harvest_structure'
    | 'suspicious_lexical_pattern'
    | 'risky_tld_combination';
  severity: 'low' | 'medium' | 'high' | 'critical';
  scoreContribution: number;
  title: string;
  description: string;
  recommendation: string;
}

export interface DeepPhishingAnalysisResult {
  isSharedHostingPaas: boolean;
  paasProviderName: string | null;
  tenantSubdomain: string | null;
  matchedBrands: string[];
  matchedPhishingKeywords: string[];
  isDeadPhishingEndpoint: boolean;
  totalScoreContribution: number;
  minimumEnforcedRiskScore: number | null;
  signals: DeepPhishingSignal[];
}

interface PaasProviderDef {
  suffix: string;
  label: string;
}

const SHARED_PAAS_PROVIDERS: PaasProviderDef[] = [
  { suffix: 'netlify.app', label: 'Netlify Free Hosting' },
  { suffix: 'vercel.app', label: 'Vercel Free Hosting' },
  { suffix: 'pages.dev', label: 'Cloudflare Pages' },
  { suffix: 'github.io', label: 'GitHub Pages' },
  { suffix: 'gitlab.io', label: 'GitLab Pages' },
  { suffix: 'web.app', label: 'Firebase Hosting (web.app)' },
  { suffix: 'firebaseapp.com', label: 'Firebase Hosting' },
  { suffix: 'onrender.com', label: 'Render Free PaaS' },
  { suffix: 'workers.dev', label: 'Cloudflare Workers' },
  { suffix: 'ngrok-free.app', label: 'Ngrok Tunnel' },
  { suffix: 'ngrok.io', label: 'Ngrok Tunnel' },
  { suffix: 'trycloudflare.com', label: 'Cloudflare Quick Tunnel' },
  { suffix: 'surge.sh', label: 'Surge.sh' },
  { suffix: 'glitch.me', label: 'Glitch Hosting' },
  { suffix: 'weebly.com', label: 'Weebly Free Site' },
  { suffix: 'blogspot.com', label: 'Blogger / Blogspot' },
  { suffix: '000webhostapp.com', label: '000webhost Free Hosting' },
  { suffix: 'duckdns.org', label: 'DuckDNS Dynamic DNS' },
  { suffix: 'ddns.net', label: 'No-IP Dynamic DNS' },
  { suffix: 'replit.app', label: 'Replit Hosting' },
  { suffix: 'fly.dev', label: 'Fly.io Hosting' },
  { suffix: 'railway.app', label: 'Railway Free Hosting' },
];

interface BrandPatternDef {
  brand: string;
  distinctiveTokens: string[];
  exactSegmentTokens?: string[];
  officialDomains: string[];
}

const PROTECTED_BRAND_PATTERNS: BrandPatternDef[] = [
  {
    brand: 'Facebook / Meta (fbcdn)',
    distinctiveTokens: ['facebook', 'fbcdn', 'messenger'],
    exactSegmentTokens: ['fb', 'meta'],
    officialDomains: ['facebook.com', 'fb.com', 'fbcdn.net', 'meta.com', 'messenger.com'],
  },
  {
    brand: 'Vietcombank',
    distinctiveTokens: ['vietcombank'],
    exactSegmentTokens: ['vcb', 'vcbdigibank'],
    officialDomains: ['vietcombank.com.vn'],
  },
  {
    brand: 'Techcombank',
    distinctiveTokens: ['techcombank'],
    exactSegmentTokens: ['tcb'],
    officialDomains: ['techcombank.com', 'techcombank.com.vn'],
  },
  {
    brand: 'BIDV',
    distinctiveTokens: ['bidv'],
    officialDomains: ['bidv.com.vn'],
  },
  {
    brand: 'VietinBank',
    distinctiveTokens: ['vietinbank'],
    exactSegmentTokens: ['ipay'],
    officialDomains: ['vietinbank.vn'],
  },
  {
    brand: 'MB Bank',
    distinctiveTokens: ['mbbank'],
    officialDomains: ['mbbank.com.vn'],
  },
  {
    brand: 'VPBank',
    distinctiveTokens: ['vpbank'],
    officialDomains: ['vpbank.com.vn'],
  },
  {
    brand: 'ACB',
    distinctiveTokens: [],
    exactSegmentTokens: ['acb'],
    officialDomains: ['acb.com.vn'],
  },
  {
    brand: 'TPBank',
    distinctiveTokens: ['tpbank'],
    officialDomains: ['tpbank.vn'],
  },
  {
    brand: 'Sacombank',
    distinctiveTokens: ['sacombank'],
    officialDomains: ['sacombank.com.vn'],
  },
  {
    brand: 'Agribank',
    distinctiveTokens: ['agribank'],
    officialDomains: ['agribank.com.vn'],
  },
  {
    brand: 'MoMo',
    distinctiveTokens: [],
    exactSegmentTokens: ['momo'],
    officialDomains: ['momo.vn'],
  },
  {
    brand: 'ZaloPay / Zalo',
    distinctiveTokens: ['zalopay'],
    exactSegmentTokens: ['zalo'],
    officialDomains: ['zalopay.vn', 'zalo.me', 'zalo.vn'],
  },
  {
    brand: 'VNeID / Dịch vụ công Quốc gia',
    distinctiveTokens: ['vneid', 'dichvucong'],
    officialDomains: ['vneid.gov.vn', 'dichvucong.gov.vn'],
  },
  {
    brand: 'Telegram',
    distinctiveTokens: ['telegram'],
    officialDomains: ['telegram.org', 't.me'],
  },
  {
    brand: 'Google',
    distinctiveTokens: ['google'],
    officialDomains: ['google.com', 'google.com.vn', 'accounts.google.com', 'googleapis.com'],
  },
  {
    brand: 'Microsoft',
    distinctiveTokens: ['microsoft', 'office365', 'outlook'],
    officialDomains: ['microsoft.com', 'live.com', 'office.com', 'outlook.com'],
  },
  {
    brand: 'Apple / iCloud',
    distinctiveTokens: ['icloud', 'appleid'],
    exactSegmentTokens: ['apple'],
    officialDomains: ['apple.com', 'icloud.com'],
  },
  {
    brand: 'Binance',
    distinctiveTokens: ['binance'],
    officialDomains: ['binance.com'],
  },
  {
    brand: 'Shopee',
    distinctiveTokens: ['shopee'],
    officialDomains: ['shopee.vn', 'shopee.com'],
  },
  {
    brand: 'TikTok',
    distinctiveTokens: ['tiktok'],
    officialDomains: ['tiktok.com'],
  },
];

const RISKY_ABUSED_TLDS = [
  '.tk',
  '.ml',
  '.ga',
  '.cf',
  '.gq',
  '.xyz',
  '.top',
  '.click',
  '.loan',
  '.buzz',
  '.icu',
  '.vip',
  '.sbs',
  '.monster',
  '.work',
];

const CREDENTIAL_LEXICAL_TOKENS = [
  'account',
  'login',
  'signin',
  'sign-in',
  'verify',
  'verification',
  'secure',
  'security',
  'auth',
  'authenticate',
  'unlock',
  'recover',
  'checkpoint',
  'confirm',
  'support-case',
  'appeal',
  'billing',
  'wallet',
  'claim',
  'reward',
  'bonus',
  'xacminh',
  'dangnhap',
  'taikhoan',
];

function isHostOwnedByBrand(hostname: string, officialDomains: string[]): boolean {
  return officialDomains.some(
    (official) => hostname === official || hostname.endsWith(`.${official}`)
  );
}

function splitSegments(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function findBrandsInText(
  textLower: string,
  segments: string[],
  hostname: string
): string[] {
  const matched: string[] = [];
  for (const def of PROTECTED_BRAND_PATTERNS) {
    if (isHostOwnedByBrand(hostname, def.officialDomains)) {
      continue;
    }
    const hasDistinctive = def.distinctiveTokens.some((tok) => textLower.includes(tok));
    const hasExactSegment = (def.exactSegmentTokens ?? []).some((tok) =>
      segments.includes(tok)
    );
    if (hasDistinctive || hasExactSegment) {
      matched.push(def.brand);
    }
  }
  return matched;
}

export function detectSharedHostingPaas(hostname: string): {
  isSharedHostingPaas: boolean;
  providerLabel: string | null;
  tenantSubdomain: string | null;
} {
  const cleanHost = hostname.replace(/^www\./, '').toLowerCase();
  for (const item of SHARED_PAAS_PROVIDERS) {
    if (cleanHost === item.suffix) {
      return {
        isSharedHostingPaas: true,
        providerLabel: item.label,
        tenantSubdomain: null,
      };
    }
    if (cleanHost.endsWith(`.${item.suffix}`)) {
      const tenant = cleanHost.slice(0, -(item.suffix.length + 1));
      return {
        isSharedHostingPaas: true,
        providerLabel: item.label,
        tenantSubdomain: tenant || null,
      };
    }
  }
  return {
    isSharedHostingPaas: false,
    providerLabel: null,
    tenantSubdomain: null,
  };
}

export function analyzeDeepPhishing(params: {
  inputUrl: string;
  hostname?: string;
  normalizedDomain: string;
  httpInspection: HttpInspectionResult;
  browserObservation?: BrowserObservationData | null;
  detectedProviderCount: number;
}): DeepPhishingAnalysisResult {
  const {
    inputUrl,
    hostname: providedHostname,
    normalizedDomain,
    httpInspection,
    browserObservation = null,
    detectedProviderCount,
  } = params;

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(inputUrl);
  } catch {
    parsedUrl = null;
  }

  const cleanHost = (providedHostname || parsedUrl?.hostname || normalizedDomain)
    .replace(/^www\./, '')
    .toLowerCase();
  const pathAndQuery = `${parsedUrl?.pathname ?? ''}${parsedUrl?.search ?? ''}`.toLowerCase();

  const paas = detectSharedHostingPaas(cleanHost);
  const hostWithoutTld = cleanHost.split('.').slice(0, -1).join('.') || cleanHost;
  const hostSlug = paas.tenantSubdomain ?? hostWithoutTld;

  const hostSegments = splitSegments(cleanHost);
  const pathSegments = splitSegments(pathAndQuery);

  const matchedBrandsInHost = findBrandsInText(hostSlug, hostSegments, cleanHost);
  const matchedBrandsInPath = findBrandsInText(pathAndQuery, pathSegments, cleanHost);
  const matchedBrands = Array.from(
    new Set([...matchedBrandsInHost, ...matchedBrandsInPath])
  );

  // Extract phishing keywords and synthetic victim/campaign ID patterns (e.g., id445083)
  const combinedLexicalTarget = `${hostSlug} ${pathAndQuery}`;
  const matchedKeywords = CREDENTIAL_LEXICAL_TOKENS.filter((kw) =>
    combinedLexicalTarget.includes(kw)
  );
  const numericIdMatch = combinedLexicalTarget.match(/\bid[-_]?[0-9]{4,}\b|\bid[0-9]{4,}/i);
  if (numericIdMatch) {
    matchedKeywords.push(numericIdMatch[0].toLowerCase());
  }
  const uniquePhishingKeywords = Array.from(new Set(matchedKeywords));

  const signals: DeepPhishingSignal[] = [];
  let minimumEnforcedRiskScore: number | null = null;

  const enforceMinScore = (score: number) => {
    minimumEnforcedRiskScore =
      minimumEnforcedRiskScore === null ? score : Math.max(minimumEnforcedRiskScore, score);
  };

  // 1. Multi-tenant Free Hosting / PaaS + Brand Impersonation / Credential Harvesting Slug
  if (paas.isSharedHostingPaas && paas.tenantSubdomain) {
    if (matchedBrandsInHost.length > 0 && uniquePhishingKeywords.length > 0) {
      signals.push({
        id: 'deep-paas-brand-credential',
        category: 'paas_brand_impersonation',
        severity: 'critical',
        scoreContribution: 48,
        title: `Lạm dụng ${paas.providerLabel} để mạo danh ${matchedBrandsInHost.join(', ')}`,
        description: `Tên miền phụ "${paas.tenantSubdomain}" trên nền tảng lưu trữ miễn phí ${paas.providerLabel} chứa đồng thời thương hiệu (${matchedBrandsInHost.join(', ')}) và chuỗi giả mạo định danh/tài khoản (${uniquePhishingKeywords.slice(0, 4).join(', ')}). Đây là mẫu hình tạo trang phishing hàng loạt rất phổ biến.`,
        recommendation:
          'Tuyệt đối không đăng nhập, nhập mật khẩu hoặc cung cấp mã OTP trên các tên miền phụ miễn phí mạo danh thương hiệu.',
      });
      enforceMinScore(76);
    } else if (matchedBrandsInHost.length > 0 || matchedBrandsInPath.length > 0) {
      signals.push({
        id: 'deep-paas-brand',
        category: 'paas_brand_impersonation',
        severity: 'high',
        scoreContribution: 38,
        title: `Trang ${paas.providerLabel} có dấu hiệu mạo danh ${matchedBrands.join(', ')}`,
        description: `Đường dẫn sử dụng hạ tầng miễn phí ${paas.providerLabel} và mang tên thương hiệu không phải tên miền chính thức (${matchedBrands.join(', ')}).`,
        recommendation:
          'Truy cập trực tiếp tên miền chính thức của thương hiệu thay vì mở liên kết qua nền tảng hosting miễn phí.',
      });
      enforceMinScore(70);
    } else if (uniquePhishingKeywords.length >= 2) {
      signals.push({
        id: 'deep-paas-credential-slug',
        category: 'credential_harvest_structure',
        severity: 'high',
        scoreContribution: 32,
        title: `Cấu trúc URL thu thập tài khoản trên ${paas.providerLabel}`,
        description: `Tên miền phụ "${paas.tenantSubdomain}" chứa nhiều từ khóa nhạy cảm (${uniquePhishingKeywords.slice(0, 4).join(', ')}) thường gặp ở liên kết lừa đảo đăng nhập hoặc xác minh tài khoản.`,
        recommendation: 'Không nhập thông tin cá nhân nếu không xác minh được chủ sở hữu thực sự.',
      });
      enforceMinScore(66);
    }
  } else if (!paas.isSharedHostingPaas && matchedBrandsInHost.length > 0) {
    // 2. Non-PaaS Custom Domain mạo danh thương hiệu trong hostname
    const hasCredentialContext = uniquePhishingKeywords.length > 0 || cleanHost.includes('-');
    if (hasCredentialContext) {
      signals.push({
        id: 'deep-custom-brand-deception',
        category: 'brand_subdomain_deception',
        severity: 'high',
        scoreContribution: 36,
        title: `Tên miền không chính chủ chứa định danh thương hiệu ${matchedBrandsInHost.join(', ')}`,
        description: `Tên miền "${cleanHost}" không thuộc hệ thống tên miền chính thức của ${matchedBrandsInHost.join(', ')}, có dấu hiệu giả mạo thương hiệu để đánh lừa người dùng.`,
        recommendation: 'Kiểm tra kỹ tên miền gốc trước khi thực hiện bất kỳ thao tác đăng nhập nào.',
      });
      enforceMinScore(70);
    }
  }

  // 3. Dead / Taken-Down Phishing Endpoint (HTTP 404/410/451)
  const observedStatus = httpInspection.httpStatus;
  const pageTitleLower = (
    browserObservation?.title ??
    httpInspection.htmlMeta.title ??
    ''
  ).toLowerCase();
  const isNotFoundStatus =
    observedStatus === 404 ||
    observedStatus === 410 ||
    observedStatus === 451 ||
    pageTitleLower.includes('page not found') ||
    pageTitleLower.includes('site not found') ||
    pageTitleLower.includes('deployment not found');

  const isDeadPhishingEndpoint =
    isNotFoundStatus && (signals.length > 0 || detectedProviderCount > 0);

  if (isDeadPhishingEndpoint) {
    signals.push({
      id: 'deep-dead-phishing-endpoint',
      category: 'dead_phishing_endpoint',
      severity: 'high',
      scoreContribution: 22,
      title: `Endpoint phishing đã bị gỡ hoặc ẩn nội dung (HTTP ${observedStatus ?? 404})`,
      description:
        'Trang web hiện trả về trạng thái không tồn tại (HTTP 404 / Page Not Found), thường xảy ra sau khi chiến dịch phishing bị nhà cung cấp lưu trữ chặn hoặc kẻ tấn công tự đóng link. Tuy nhiên hồ sơ URL và nguồn Threat Intelligence xác nhận đây là đường dẫn nguy hiểm.',
      recommendation:
        'Không tin tưởng liên kết dù trang hiện tại hiển thị 404; đường dẫn có thể được kích hoạt lại hoặc điều hướng sang biến thể mới.',
    });
    enforceMinScore(76);
  }

  // 4. Risky Abused TLD + Brand / Credential Structure
  const riskyTld = RISKY_ABUSED_TLDS.find((tld) => cleanHost.endsWith(tld));
  if (riskyTld && (matchedBrands.length > 0 || uniquePhishingKeywords.length >= 2)) {
    signals.push({
      id: 'deep-risky-tld-combo',
      category: 'risky_tld_combination',
      severity: 'medium',
      scoreContribution: 18,
      title: `Kết hợp đuôi tên miền rủi ro cao (${riskyTld}) với từ khóa nhạy cảm`,
      description: `Tên miền sử dụng đuôi "${riskyTld}" đi kèm dấu hiệu mạo danh hoặc từ khóa xác minh tài khoản.`,
      recommendation: 'Hạn chế giao dịch và kiểm tra kỹ nguồn gốc liên kết.',
    });
  }

  const totalScoreContribution = Math.min(
    65,
    signals.reduce((sum, item) => sum + item.scoreContribution, 0)
  );

  return {
    isSharedHostingPaas: paas.isSharedHostingPaas,
    paasProviderName: paas.providerLabel,
    tenantSubdomain: paas.tenantSubdomain,
    matchedBrands,
    matchedPhishingKeywords: uniquePhishingKeywords,
    isDeadPhishingEndpoint,
    totalScoreContribution,
    minimumEnforcedRiskScore,
    signals,
  };
}
