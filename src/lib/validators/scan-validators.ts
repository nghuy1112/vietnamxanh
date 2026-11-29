export interface ValidationResult {
  valid: boolean;
  normalizedValue?: string;
  errorMessage?: string;
}

const PRIVATE_OR_LOCAL_IPV4_REGEX =
  /^(localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|0\.0\.0\.0)$/i;

const INTERNAL_HOSTNAME_SUFFIXES = ['.local', '.internal', '.localhost', '.lan'];

const DOMAIN_PATTERN =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function validateUrlInput(rawInput: string): ValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorMessage: 'Vui lòng nhập đường dẫn URL hoặc tên miền cần kiểm tra.',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      errorMessage: 'Đường dẫn không được chứa khoảng trắng.',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      errorMessage:
        'Định dạng URL chưa hợp lệ. Ví dụ đúng: https://example.vn hoặc example.com',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      errorMessage: 'Chỉ hỗ trợ kiểm tra giao thức http:// hoặc https://.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  if (
    PRIVATE_OR_LOCAL_IPV4_REGEX.test(hostname) ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    INTERNAL_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return {
      valid: false,
      errorMessage:
        'Không cho phép kiểm tra địa chỉ mạng nội bộ, loopback hoặc metadata service.',
    };
  }

  const isPublicIpv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
  if (!isPublicIpv4 && !DOMAIN_PATTERN.test(hostname)) {
    return {
      valid: false,
      errorMessage:
        'Tên miền chưa đúng cấu trúc chuẩn (cần có phần mở rộng như .vn, .com...).',
    };
  }

  return {
    valid: true,
    normalizedValue: parsed.toString(),
  };
}

export function validateVietnamPhone(rawPhone: string): ValidationResult {
  const digits = rawPhone.replace(/[\s.-]/g, '');
  if (!digits) {
    return {
      valid: false,
      errorMessage: 'Vui lòng nhập số điện thoại cần kiểm tra.',
    };
  }

  const normalized = digits.startsWith('+84')
    ? `0${digits.slice(3)}`
    : digits.startsWith('84') && digits.length >= 11
      ? `0${digits.slice(2)}`
      : digits;

  if (!/^0[35789]\d{8}$/.test(normalized) && !/^1[89]00\d{4,6}$/.test(normalized)) {
    return {
      valid: false,
      errorMessage:
        'Số điện thoại Việt Nam chưa hợp lệ (ví dụ: 0912345678 hoặc 1900xxxx).',
    };
  }

  return {
    valid: true,
    normalizedValue: normalized,
  };
}

export function validateBankAccount(
  bankCode: string,
  accountNumber: string
): ValidationResult {
  if (!bankCode) {
    return {
      valid: false,
      errorMessage: 'Vui lòng chọn ngân hàng trước khi kiểm tra.',
    };
  }

  const cleaned = accountNumber.replace(/\s+/g, '');
  if (!cleaned) {
    return {
      valid: false,
      errorMessage: 'Vui lòng nhập số tài khoản ngân hàng.',
    };
  }

  if (!/^[a-zA-Z0-9]{6,20}$/.test(cleaned)) {
    return {
      valid: false,
      errorMessage: 'Số tài khoản hợp lệ thường gồm từ 6 đến 20 ký tự.',
    };
  }

  return {
    valid: true,
    normalizedValue: cleaned,
  };
}
