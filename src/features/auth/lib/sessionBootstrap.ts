import type { AuthTokens } from '../../../core/api/httpClient';

type BootDeps = {
  getTokens: () => Promise<{ accessToken: string | null; refreshToken: string | null }>;
  refreshTokens: () => Promise<AuthTokens>;
  clearTokens: () => Promise<void>;
  isWeb: boolean;
  nowSeconds?: () => number;
};

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    if (typeof atob === 'function') {
      return atob(padded);
    }
    return null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, nowSeconds = Math.floor(Date.now() / 1000), skewSeconds = 30): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) return false;
  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp <= nowSeconds + skewSeconds;
  } catch {
    return false;
  }
}

/**
 * Restores an access token at app boot, refreshing when no valid access token is present
 * and a refresh token (native SecureStore) or httpOnly cookie (web) may exist.
 */
export async function restoreSessionOnBoot(deps: BootDeps): Promise<string | null> {
  const { accessToken, refreshToken } = await deps.getTokens();
  const now = deps.nowSeconds ? deps.nowSeconds() : Math.floor(Date.now() / 1000);

  if (accessToken && !isJwtExpired(accessToken, now)) {
    return accessToken;
  }

  if (!refreshToken && !deps.isWeb) {
    return null;
  }

  try {
    const refreshed = await deps.refreshTokens();
    return refreshed.accessToken;
  } catch (error) {
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? (error as { status?: unknown }).status
        : undefined;
    if (status === 401 || status === 403) {
      await deps.clearTokens();
    }
    return null;
  }
}
