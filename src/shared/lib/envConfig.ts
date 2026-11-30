export type PublicEnvInput = Record<string, string | undefined>;

export interface ValidatedEnv {
  apiBaseUrl: string;
  socialShareUrl: string;
  enableImageGeneration: boolean;
  supportEmail: string;
  privacyUrl?: string;
  termsUrl?: string;
  guidelinesUrl?: string;
}

function normalizeUrl(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/\/+$/, '');
}

function assertHttpsUrl(name: string, value: string): void {
  if (!value) {
    throw new Error(`[env] ${name} is required in non-development builds.`);
  }
  if (!value.startsWith('https://')) {
    throw new Error(`[env] ${name} must use https:// in non-development builds (received "${value}").`);
  }
  try {
    const parsed = new URL(value);
    if (!parsed.hostname) {
      throw new Error('Missing hostname');
    }
  } catch {
    throw new Error(`[env] ${name} is not a valid URL ("${value}").`);
  }
}

/**
 * Validates EXPO_PUBLIC_* configuration.
 * In development (__DEV__ = true), falls back to the local dev server;
 * in preview/production builds, fails fast if EXPO_PUBLIC_API_URL is missing or not https://.
 */
export function validatePublicEnv(
  env: PublicEnvInput,
  options: { isDev: boolean; devHost: string },
): ValidatedEnv {
  const rawApiUrl = normalizeUrl(env.EXPO_PUBLIC_API_URL);
  const rawShareUrl = normalizeUrl(env.EXPO_PUBLIC_SOCIAL_SHARE_URL) || 'https://qotes.com';

  if (!options.isDev) {
    assertHttpsUrl('EXPO_PUBLIC_API_URL', rawApiUrl);
    assertHttpsUrl('EXPO_PUBLIC_SOCIAL_SHARE_URL', rawShareUrl);
  }

  const apiBaseUrl = rawApiUrl || `http://${options.devHost}:3030`;
  const supportEmail = (env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '').trim() || 'qotes.alerts@gmail.com';

  return {
    apiBaseUrl,
    socialShareUrl: rawShareUrl,
    enableImageGeneration: env.EXPO_PUBLIC_ENABLE_IMAGE_GENERATION === 'true',
    supportEmail,
    privacyUrl: normalizeUrl(env.EXPO_PUBLIC_PRIVACY_URL) || undefined,
    termsUrl: normalizeUrl(env.EXPO_PUBLIC_TERMS_URL) || undefined,
    guidelinesUrl: normalizeUrl(env.EXPO_PUBLIC_GUIDELINES_URL) || undefined,
  };
}
