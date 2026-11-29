import {
  isPrivateOrReservedIp,
  isPrivateOrReservedIpv4,
  validateAndSecureUrl,
} from './url-security-gateway';

export { isPrivateOrReservedIp, isPrivateOrReservedIpv4 };

export interface PublicUrlResolution {
  ok: true;
  parsedUrl: URL;
  normalizedDomain: string;
  resolvedIps: string[];
}

export interface PublicUrlError {
  ok: false;
  error: string;
  code: 'INVALID_URL' | 'BLOCKED_PRIVATE_TARGET' | 'DNS_UNRESOLVED';
}

export async function validateAndResolvePublicUrl(
  rawUrl: string
): Promise<PublicUrlResolution | PublicUrlError> {
  const secured = await validateAndSecureUrl(rawUrl);
  if (!secured.ok) {
    return {
      ok: false,
      error: secured.error,
      code:
        secured.code === 'BLOCKED_PRIVATE_TARGET' || secured.code === 'FORBIDDEN_PORT'
          ? 'BLOCKED_PRIVATE_TARGET'
          : secured.code === 'DNS_UNRESOLVED'
            ? 'DNS_UNRESOLVED'
            : 'INVALID_URL',
    };
  }

  return {
    ok: true,
    parsedUrl: new URL(secured.exactUrl),
    normalizedDomain: secured.registrableDomain,
    resolvedIps: secured.resolvedIps,
  };
}
