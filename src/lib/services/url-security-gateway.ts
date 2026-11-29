import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { domainToASCII, domainToUnicode } from 'node:url';

export const SECURITY_SCAN_LIMITS = {
  maxUrlLength: 2048,
  maxRedirects: Number(process.env.SCAN_MAX_REDIRECTS ?? 5),
  dnsTimeoutMs: 4000,
  httpTimeoutMs: Number(process.env.SCAN_HTTP_TIMEOUT_MS ?? 6500),
  maxHtmlBytes: 262144,
  allowedPorts: new Set(['', '80', '443', '8080', '8443']),
} as const;

const SENSITIVE_PARAM_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'auth',
  'authorization',
  'key',
  'api_key',
  'apikey',
  'secret',
  'password',
  'passwd',
  'pwd',
  'otp',
  'pin',
  'code',
  'session',
  'sessionid',
  'sid',
  'jwt',
  'sig',
  'signature',
  'email',
  'phone',
  'credential',
]);

const FORBIDDEN_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

const FORBIDDEN_HOST_SUFFIXES = [
  '.local',
  '.internal',
  '.localhost',
  '.lan',
  '.home',
  '.corp',
  '.localdomain',
];

const SECOND_LEVEL_CC_TLDS = new Set([
  'com',
  'net',
  'org',
  'edu',
  'gov',
  'mil',
  'co',
  'ac',
  'biz',
  'info',
  'name',
]);

export function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8 Current network
  if (a === 10) return true; // 10.0.0.0/8 Private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 Loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 Link-local & Cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 Private
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 IETF protocol
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 Private
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 Benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (a >= 224) return true; // Multicast & Reserved (224.0.0.0 - 255.255.255.255)
  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIPv4(cleaned)) {
    return isPrivateOrReservedIpv4(cleaned);
  }
  if (net.isIPv6(cleaned)) {
    if (cleaned === '::' || cleaned === '::1') return true;
    if (cleaned.startsWith('::ffff:')) {
      const v4 = cleaned.slice(7);
      if (net.isIPv4(v4)) return isPrivateOrReservedIpv4(v4);
      // Handle hex mapped ipv4 like ::ffff:7f00:1
      if (/^[0-9a-f]{1,4}:[0-9a-f]{1,4}$/i.test(v4)) return true;
    }
    if (cleaned.startsWith('64:ff9b:')) return true; // NAT64
    if (cleaned.startsWith('fc') || cleaned.startsWith('fd')) return true; // Unique Local Address & AWS fd00:ec2::254
    if (/^fe[89ab]/.test(cleaned)) return true; // Link-local fe80::/10
    if (/^fe[c-f]/.test(cleaned)) return true; // Site-local fec0::/10
    if (cleaned.startsWith('ff')) return true; // Multicast
    if (cleaned.startsWith('2001:db8:')) return true; // Documentation
    return false;
  }
  return true;
}

export function extractRegistrableDomain(asciiHostname: string): {
  registrableDomain: string;
  subdomain: string | null;
} {
  if (net.isIP(asciiHostname.replace(/^\[|\]$/g, ''))) {
    return { registrableDomain: asciiHostname, subdomain: null };
  }
  const parts = asciiHostname.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) {
    return { registrableDomain: asciiHostname.toLowerCase(), subdomain: null };
  }
  const last = parts[parts.length - 1];
  const secondLast = parts[parts.length - 2];
  const take =
    last.length === 2 && SECOND_LEVEL_CC_TLDS.has(secondLast) && parts.length >= 3
      ? 3
      : 2;

  const registrableDomain = parts.slice(-take).join('.');
  const subParts = parts.slice(0, parts.length - take);
  return {
    registrableDomain,
    subdomain: subParts.length > 0 ? subParts.join('.') : null,
  };
}

function detectHomographSignals(
  asciiHostname: string,
  unicodeHostname: string
): boolean {
  const hasPunycode = asciiHostname.includes('xn--');
  const hasCyrillicOrGreek = /[\u0370-\u03FF\u0400-\u04FF]/u.test(unicodeHostname);
  const hasLatin = /[a-z]/i.test(unicodeHostname);
  // Flag mixed-script confusables or punycode domains combined with Cyrillic/Greek
  return (hasCyrillicOrGreek && hasLatin) || (hasPunycode && hasCyrillicOrGreek);
}

function buildRedactedUrl(parsedUrl: URL): {
  redactedUrl: string;
  redactedParamNames: string[];
  hasEmbeddedCredentials: boolean;
} {
  const cloned = new URL(parsedUrl.toString());
  const hasEmbeddedCredentials = Boolean(cloned.username || cloned.password);
  if (hasEmbeddedCredentials) {
    cloned.username = '';
    cloned.password = '';
  }

  const redactedParamNames: string[] = [];
  for (const [key] of cloned.searchParams.entries()) {
    const lowerKey = key.toLowerCase();
    const isSensitive =
      SENSITIVE_PARAM_KEYS.has(lowerKey) ||
      lowerKey.includes('token') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('password') ||
      lowerKey.includes('passwd');
    if (isSensitive) {
      redactedParamNames.push(key);
    }
  }

  for (const key of redactedParamNames) {
    cloned.searchParams.set(key, '[REDACTED]');
  }

  return {
    redactedUrl: cloned.toString(),
    redactedParamNames: Array.from(new Set(redactedParamNames)),
    hasEmbeddedCredentials,
  };
}

export interface ValidatedUrlDescriptor {
  ok: true;
  exactUrl: string;
  redactedUrl: string;
  protocol: 'http:' | 'https:';
  hostname: string;
  unicodeHostname: string;
  registrableDomain: string;
  subdomain: string | null;
  port: string | null;
  pathname: string;
  search: string;
  resolvedIps: string[];
  signals: {
    isPunycode: boolean;
    hasIdnHomograph: boolean;
    hasEmbeddedCredentials: boolean;
    hasSensitiveTokens: boolean;
    redactedParamNames: string[];
    multiLevelSubdomain: boolean;
  };
}

export interface UrlSecurityError {
  ok: false;
  code:
    | 'INVALID_URL'
    | 'FORBIDDEN_PROTOCOL'
    | 'FORBIDDEN_PORT'
    | 'BLOCKED_PRIVATE_TARGET'
    | 'DNS_UNRESOLVED'
    | 'TOO_MANY_REDIRECTS';
  error: string;
}

export async function validateAndSecureUrl(
  rawUrl: string
): Promise<ValidatedUrlDescriptor | UrlSecurityError> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > SECURITY_SCAN_LIMITS.maxUrlLength) {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'URL rỗng hoặc vượt quá độ dài tối đa 2048 ký tự.',
    };
  }

  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'URL chứa khoảng trắng hoặc ký tự điều khiển không hợp lệ.',
    };
  }

  // Reject explicit non-HTTP/HTTPS protocols before auto-prefixing https://
  if (/^(javascript|data|vbscript|file|ftp|mailto|tel|blob|about):/i.test(trimmed)) {
    return {
      ok: false,
      code: 'FORBIDDEN_PROTOCOL',
      error: 'Chỉ hỗ trợ kiểm tra giao thức http:// hoặc https://.',
    };
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return {
      ok: false,
      code: 'FORBIDDEN_PROTOCOL',
      error: 'Chỉ hỗ trợ kiểm tra giao thức http:// hoặc https://.',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(candidate);
  } catch {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'Định dạng URL không hợp lệ.',
    };
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return {
      ok: false,
      code: 'FORBIDDEN_PROTOCOL',
      error: 'Chỉ hỗ trợ giao thức http:// hoặc https://.',
    };
  }

  const rawHost = parsedUrl.hostname.toLowerCase().replace(/\.+$/, '');
  if (!rawHost) {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'URL không chứa tên miền hợp lệ.',
    };
  }

  // Convert IDN to Punycode ASCII cleanly
  const isIpHost = net.isIP(rawHost.replace(/^\[|\]$/g, '')) !== 0;
  const asciiHostname = isIpHost ? rawHost.replace(/^\[|\]$/g, '') : domainToASCII(rawHost).toLowerCase();
  const unicodeHostname = isIpHost ? asciiHostname : domainToUnicode(asciiHostname);

  if (!asciiHostname) {
    return {
      ok: false,
      code: 'INVALID_URL',
      error: 'Tên miền IDN/Punycode không hợp lệ.',
    };
  }

  if (
    FORBIDDEN_HOSTNAMES.has(asciiHostname) ||
    FORBIDDEN_HOST_SUFFIXES.some((suffix) => asciiHostname.endsWith(suffix))
  ) {
    return {
      ok: false,
      code: 'BLOCKED_PRIVATE_TARGET',
      error: 'Bị chặn bởi Security Gateway: Không cho phép quét địa chỉ nội bộ hoặc cloud metadata.',
    };
  }

  if (net.isIP(asciiHostname) !== 0 && isPrivateOrReservedIp(asciiHostname)) {
    return {
      ok: false,
      code: 'BLOCKED_PRIVATE_TARGET',
      error: 'Bị chặn bởi Security Gateway: Địa chỉ IP nằm trong dải loopback, nội bộ hoặc bị cấm.',
    };
  }

  if (!SECURITY_SCAN_LIMITS.allowedPorts.has(parsedUrl.port)) {
    return {
      ok: false,
      code: 'FORBIDDEN_PORT',
      error: `Cổng mạng ${parsedUrl.port} không nằm trong danh sách cổng web được phép quét.`,
    };
  }

  // Handle allowed public raw IPv4/IPv6
  if (net.isIP(asciiHostname) !== 0) {

    const redaction = buildRedactedUrl(parsedUrl);
    return {
      ok: true,
      exactUrl: parsedUrl.toString(),
      redactedUrl: redaction.redactedUrl,
      protocol: parsedUrl.protocol as 'http:' | 'https:',
      hostname: asciiHostname,
      unicodeHostname,
      registrableDomain: asciiHostname,
      subdomain: null,
      port: parsedUrl.port || null,
      pathname: parsedUrl.pathname,
      search: parsedUrl.search,
      resolvedIps: [asciiHostname],
      signals: {
        isPunycode: false,
        hasIdnHomograph: false,
        hasEmbeddedCredentials: redaction.hasEmbeddedCredentials,
        hasSensitiveTokens: redaction.hasEmbeddedCredentials || redaction.redactedParamNames.length > 0,
        redactedParamNames: redaction.redactedParamNames,
        multiLevelSubdomain: false,
      },
    };
  }

  // Resolve DNS (IPv4 & IPv6) and verify every address against SSRF rules
  try {
    const records = await Promise.race([
      lookup(asciiHostname, { all: true }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('DNS_TIMEOUT')), SECURITY_SCAN_LIMITS.dnsTimeoutMs)
      ),
    ]);

    const resolvedIps = Array.from(new Set(records.map((r) => r.address)));
    if (resolvedIps.length === 0) {
      return {
        ok: false,
        code: 'DNS_UNRESOLVED',
        error: 'Tên miền không phân giải được địa chỉ IP công khai.',
      };
    }

    if (resolvedIps.some((ip) => isPrivateOrReservedIp(ip))) {
      return {
        ok: false,
        code: 'BLOCKED_PRIVATE_TARGET',
        error: 'Bị chặn bởi Security Gateway: Tên miền phân giải về địa chỉ IP nội bộ hoặc bị cấm.',
      };
    }

    // Update hostname on parsedUrl to Punycode ASCII form if converted
    const normalizedParsed = new URL(parsedUrl.toString());
    normalizedParsed.hostname = asciiHostname;

    const domainParts = extractRegistrableDomain(asciiHostname);
    const redaction = buildRedactedUrl(normalizedParsed);
    const subDepth = domainParts.subdomain ? domainParts.subdomain.split('.').length : 0;

    return {
      ok: true,
      exactUrl: normalizedParsed.toString(),
      redactedUrl: redaction.redactedUrl,
      protocol: normalizedParsed.protocol as 'http:' | 'https:',
      hostname: asciiHostname,
      unicodeHostname,
      registrableDomain: domainParts.registrableDomain,
      subdomain: domainParts.subdomain,
      port: normalizedParsed.port || null,
      pathname: normalizedParsed.pathname,
      search: normalizedParsed.search,
      resolvedIps,
      signals: {
        isPunycode: asciiHostname.includes('xn--'),
        hasIdnHomograph: detectHomographSignals(asciiHostname, unicodeHostname),
        hasEmbeddedCredentials: redaction.hasEmbeddedCredentials,
        hasSensitiveTokens: redaction.hasEmbeddedCredentials || redaction.redactedParamNames.length > 0,
        redactedParamNames: redaction.redactedParamNames,
        multiLevelSubdomain: subDepth >= 3,
      },
    };
  } catch {
    return {
      ok: false,
      code: 'DNS_UNRESOLVED',
      error: 'Tên miền không tồn tại trên DNS hoặc máy chủ DNS không phản hồi.',
    };
  }
}

export async function validateRedirectHop(
  targetUrl: string,
  hopIndex: number
): Promise<ValidatedUrlDescriptor | UrlSecurityError> {
  if (hopIndex > SECURITY_SCAN_LIMITS.maxRedirects) {
    return {
      ok: false,
      code: 'TOO_MANY_REDIRECTS',
      error: `Vượt quá giới hạn tối đa ${SECURITY_SCAN_LIMITS.maxRedirects} bước chuyển hướng.`,
    };
  }
  return validateAndSecureUrl(targetUrl);
}
