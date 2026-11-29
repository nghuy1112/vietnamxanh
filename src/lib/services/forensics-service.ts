import { resolve4, resolve6, resolveMx, resolveNs, resolveTxt } from 'node:dns/promises';
import tls from 'node:tls';
import {
  DnsRecord,
  DomainForensics,
  HtmlObservationMeta,
  RedirectHop,
  TlsCertificateInfo,
} from '@/types/scan';
import { SECURITY_SCAN_LIMITS, validateRedirectHop } from './url-security-gateway';

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function getRegistrableDomain(hostname: string): string {
  const clean = hostname.replace(/^www\./i, '').toLowerCase();
  const parts = clean.split('.');
  if (parts.length <= 2) return clean;
  const secondLevelCc = new Set(['com', 'net', 'org', 'edu', 'gov', 'co', 'ac', 'biz', 'info']);
  const last = parts[parts.length - 1];
  const secondLast = parts[parts.length - 2];
  if (last.length === 2 && secondLevelCc.has(secondLast) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

export async function fetchRealDnsRecords(domain: string): Promise<DnsRecord[]> {
  const records: DnsRecord[] = [];
  const [v4, v6, ns, mx, txt] = await Promise.all([
    withTimeout(resolve4(domain), 3500, [] as string[]),
    withTimeout(resolve6(domain), 3500, [] as string[]),
    withTimeout(resolveNs(domain), 3500, [] as string[]),
    withTimeout(resolveMx(domain), 3500, [] as { exchange: string; priority: number }[]),
    withTimeout(resolveTxt(domain), 3500, [] as string[][]),
  ]);

  v4.slice(0, 6).forEach((ip) => records.push({ type: 'A', value: ip }));
  v6.slice(0, 4).forEach((ip) => records.push({ type: 'AAAA', value: ip }));
  ns.slice(0, 4).forEach((host) => records.push({ type: 'NS', value: host }));
  mx.slice(0, 4).forEach((item) =>
    records.push({ type: 'MX', value: `${item.priority} ${item.exchange}` })
  );
  txt.slice(0, 4).forEach((chunks) =>
    records.push({ type: 'TXT', value: chunks.join('') })
  );

  return records;
}

export async function inspectRealTlsCertificate(
  hostname: string
): Promise<TlsCertificateInfo> {
  return new Promise((resolve) => {
    const fallback: TlsCertificateInfo = {
      available: false,
      authorized: null,
      authorizationError: null,
      issuer: null,
      validFrom: null,
      validTo: null,
      subjectAltName: null,
      protocol: null,
    };

    const socket = tls.connect(
      {
        host: hostname,
        port: 443,
        servername: hostname,
        rejectUnauthorized: false,
        timeout: 4500,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(false);
          const protocol = socket.getProtocol() ?? null;
          const authorized = socket.authorized;
          const authErr = socket.authorizationError
            ? String(socket.authorizationError)
            : null;
          socket.end();

          if (!cert || Object.keys(cert).length === 0) {
            resolve(fallback);
            return;
          }

          const toStr = (val?: string | string[]): string | null =>
            Array.isArray(val) ? (val[0] ?? null) : (val ?? null);
          const org = toStr(cert.issuer?.O);
          const cn = toStr(cert.issuer?.CN);
          const issuerCn =
            cn && org && cn !== org ? `${org} (${cn})` : org || cn;

          resolve({
            available: true,
            authorized,
            authorizationError: authErr,
            issuer: issuerCn,
            validFrom: cert.valid_from ?? null,
            validTo: cert.valid_to ?? null,
            subjectAltName: cert.subjectaltname ?? null,
            protocol,
          });
        } catch {
          socket.destroy();
          resolve(fallback);
        }
      }
    );

    socket.on('timeout', () => {
      socket.destroy();
      resolve(fallback);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(fallback);
    });
  });
}

interface RdapSummary {
  registrationDate: string | null;
  expirationDate: string | null;
  registrar: string | null;
  registrantName: string | null;
}

interface RdapEntity {
  roles?: string[];
  vcardArray?: [string, Array<[string, Record<string, unknown>, string, unknown]>];
}

function extractVcardFn(entity?: RdapEntity): string | null {
  if (!entity?.vcardArray || !Array.isArray(entity.vcardArray[1])) return null;
  const fnRow = entity.vcardArray[1].find((row) => row[0] === 'fn');
  return fnRow && typeof fnRow[3] === 'string' ? fnRow[3] : null;
}

export async function fetchRealRdapInfo(domain: string): Promise<RdapSummary> {
  const empty: RdapSummary = {
    registrationDate: null,
    expirationDate: null,
    registrar: null,
    registrantName: null,
  };
  const registrable = getRegistrableDomain(domain);

  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(registrable)}`, {
      signal: AbortSignal.timeout(5500),
      headers: { Accept: 'application/rdap+json, application/json' },
    });
    if (!res.ok) return empty;
    const data = (await res.json()) as {
      events?: { eventAction?: string; eventDate?: string }[];
      entities?: RdapEntity[];
    };

    const regEvent = data.events?.find((e) => e.eventAction === 'registration');
    const expEvent = data.events?.find((e) => e.eventAction === 'expiration');
    const registrarEntity = data.entities?.find((e) => e.roles?.includes('registrar'));
    const registrantEntity = data.entities?.find((e) => e.roles?.includes('registrant'));

    return {
      registrationDate: regEvent?.eventDate ?? null,
      expirationDate: expEvent?.eventDate ?? null,
      registrar: extractVcardFn(registrarEntity),
      registrantName:
        extractVcardFn(registrantEntity) ??
        (data.entities ? 'Ẩn theo chính sách bảo mật WHOIS/RDAP' : null),
    };
  } catch {
    return empty;
  }
}

interface IpGeoSummary {
  ipLocation: string | null;
  asn: string | null;
  hostingProvider: string | null;
}

export async function fetchRealIpGeoAsn(ip: string | null): Promise<IpGeoSummary> {
  if (!ip) {
    return { ipLocation: null, asn: null, hostingProvider: null };
  }
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return { ipLocation: null, asn: null, hostingProvider: null };
    const data = (await res.json()) as {
      success?: boolean;
      city?: string;
      country?: string;
      connection?: { asn?: number; org?: string; isp?: string };
    };
    if (!data.success) return { ipLocation: null, asn: null, hostingProvider: null };

    const locationParts = [data.city, data.country].filter(Boolean);
    return {
      ipLocation: locationParts.length > 0 ? locationParts.join(', ') : null,
      asn: data.connection?.asn ? `AS${data.connection.asn}` : null,
      hostingProvider: data.connection?.org || data.connection?.isp || null,
    };
  } catch {
    return { ipLocation: null, asn: null, hostingProvider: null };
  }
}

export interface HttpInspectionResult {
  reachable: boolean;
  finalUrl: string;
  httpStatus: number | null;
  responseTimeMs: number | null;
  redirectChain: RedirectHop[];
  htmlMeta: HtmlObservationMeta;
  visibleSnippet: string;
  errorNote: string | null;
}

function parseHtmlSafely(html: string, baseDomain: string, headers: Headers): {
  meta: HtmlObservationMeta;
  snippet: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 180) : null;

  const descMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i
  ) || html.match(
    /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i
  );
  const description = descMatch ? descMatch[1].trim().slice(0, 260) : null;

  const formMatches = html.match(/<form\b[^>]*>/gi) ?? [];
  const passwordMatches = html.match(/<input\b[^>]*type=["']?password["']?[^>]*>/gi) ?? [];

  const externalFormActions: string[] = [];
  for (const formTag of formMatches) {
    const actionMatch = formTag.match(/action=["']([^"']+)["']/i);
    if (actionMatch && /^https?:\/\//i.test(actionMatch[1])) {
      try {
        const host = new URL(actionMatch[1]).hostname.replace(/^www\./, '').toLowerCase();
        if (host && host !== baseDomain && !host.endsWith(`.${baseDomain}`)) {
          externalFormActions.push(actionMatch[1]);
        }
      } catch {
        // Ignore malformed action URL
      }
    }
  }

  const scriptTags = html.match(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi) ?? [];
  const externalScripts = new Set<string>();
  for (const tag of scriptTags) {
    const srcMatch = tag.match(/src=["']([^"']+)["']/i);
    if (srcMatch && /^https?:\/\//i.test(srcMatch[1])) {
      try {
        const host = new URL(srcMatch[1]).hostname.replace(/^www\./, '').toLowerCase();
        if (host && host !== baseDomain && !host.endsWith(`.${baseDomain}`)) {
          externalScripts.add(host);
        }
      } catch {
        // Ignore malformed src URL
      }
    }
  }

  const strippedText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500);

  return {
    meta: {
      title,
      description,
      formCount: formMatches.length,
      passwordInputCount: passwordMatches.length,
      externalFormActions: Array.from(new Set(externalFormActions)).slice(0, 8),
      externalScriptDomains: Array.from(externalScripts).slice(0, 10),
      securityHeaders: {
        strictTransportSecurity: headers.get('strict-transport-security'),
        contentSecurityPolicy: headers.get('content-security-policy'),
        xFrameOptions: headers.get('x-frame-options'),
        server: headers.get('server'),
      },
    },
    snippet: strippedText,
  };
}

export async function inspectRealHttpAndHtml(
  initialUrl: string,
  baseDomain: string
): Promise<HttpInspectionResult> {
  const redirectChain: RedirectHop[] = [];
  let currentUrl = initialUrl;
  const startedAt = Date.now();

  for (let hop = 1; hop <= SECURITY_SCAN_LIMITS.maxRedirects; hop++) {
    const check = await validateRedirectHop(currentUrl, hop);
    if (!check.ok) {
      return {
        reachable: false,
        finalUrl: currentUrl,
        httpStatus: null,
        responseTimeMs: Date.now() - startedAt,
        redirectChain,
        htmlMeta: {
          title: null,
          description: null,
          formCount: 0,
          passwordInputCount: 0,
          externalFormActions: [],
          externalScriptDomains: [],
          securityHeaders: {
            strictTransportSecurity: null,
            contentSecurityPolicy: null,
            xFrameOptions: null,
            server: null,
          },
        },
        visibleSnippet: '',
        errorNote: check.error,
      };
    }

    try {
      const res = await fetch(check.exactUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(SECURITY_SCAN_LIMITS.httpTimeoutMs),
        headers: {
          'User-Agent': 'VietNamXanh-SecurityScanner/1.0 (+https://vietnamxanh.vn)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });

      redirectChain.push({
        step: hop,
        url: check.redactedUrl,
        statusCode: res.status,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (location) {
          currentUrl = new URL(location, check.exactUrl).toString();
          continue;
        }
      }

      const contentType = res.headers.get('content-type') || '';
      let html = '';
      if (contentType.includes('text/html') || contentType.includes('xhtml')) {
        const rawText = await res.text();
        html = rawText.slice(0, SECURITY_SCAN_LIMITS.maxHtmlBytes);
      }

      const parsed = parseHtmlSafely(html, baseDomain, res.headers);
      return {
        reachable: true,
        finalUrl: check.redactedUrl,
        httpStatus: res.status,
        responseTimeMs: Date.now() - startedAt,
        redirectChain,
        htmlMeta: parsed.meta,
        visibleSnippet: parsed.snippet,
        errorNote: null,
      };
    } catch (err) {
      return {
        reachable: false,
        finalUrl: currentUrl,
        httpStatus: null,
        responseTimeMs: Date.now() - startedAt,
        redirectChain,
        htmlMeta: {
          title: null,
          description: null,
          formCount: 0,
          passwordInputCount: 0,
          externalFormActions: [],
          externalScriptDomains: [],
          securityHeaders: {
            strictTransportSecurity: null,
            contentSecurityPolicy: null,
            xFrameOptions: null,
            server: null,
          },
        },
        visibleSnippet: '',
        errorNote: err instanceof Error ? err.message : 'Không thể kết nối HTTP tới máy chủ đích.',
      };
    }
  }

  return {
    reachable: false,
    finalUrl: currentUrl,
    httpStatus: null,
    responseTimeMs: Date.now() - startedAt,
    redirectChain,
    htmlMeta: {
      title: null,
      description: null,
      formCount: 0,
      passwordInputCount: 0,
      externalFormActions: [],
      externalScriptDomains: [],
      securityHeaders: {
        strictTransportSecurity: null,
        contentSecurityPolicy: null,
        xFrameOptions: null,
        server: null,
      },
    },
    visibleSnippet: '',
    errorNote: 'Vượt quá giới hạn 5 lần chuyển hướng liên tiếp.',
  };
}

export async function gatherRealDomainForensics(
  url: string,
  domain: string,
  primaryIp: string | null
): Promise<{ forensics: DomainForensics; httpInspection: HttpInspectionResult }> {
  const [dnsRecords, tlsCertificate, rdap, ipGeo, httpInspection] = await Promise.all([
    fetchRealDnsRecords(domain),
    inspectRealTlsCertificate(domain),
    fetchRealRdapInfo(domain),
    fetchRealIpGeoAsn(primaryIp),
    inspectRealHttpAndHtml(url, domain),
  ]);

  return {
    forensics: {
      domain,
      registrationDate: rdap.registrationDate,
      expirationDate: rdap.expirationDate,
      registrar: rdap.registrar,
      registrantName: rdap.registrantName,
      ipAddress: primaryIp,
      ipLocation: ipGeo.ipLocation,
      asn: ipGeo.asn,
      hostingProvider: ipGeo.hostingProvider,
      contactEmail: null,
      contactPhone: null,
      tlsCertificate,
      dnsRecords,
      redirectChain: httpInspection.redirectChain,
    },
    httpInspection,
  };
}
