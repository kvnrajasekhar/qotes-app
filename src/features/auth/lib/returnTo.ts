const DEFAULT_RETURN_TO = '/(tabs)';

/** Preserve editor/search context without copying form contents or auth credentials into URLs. */
export function recoveryReturnTo(pathname: string, params: Record<string, unknown>): string {
  const query = new URLSearchParams();
  for (const name of ['mode', 'quoteId', 'tab', 'q', 'type']) {
    if (typeof params[name] === 'string') query.set(name, params[name]);
  }
  const search = query.toString();
  return pathname + (search ? '?' + search : '');
}

/** Validates a returnTo parameter so post-login navigation only targets safe in-app routes. */
export function resolveReturnTo(raw?: string | string[] | null): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || typeof value !== 'string') return DEFAULT_RETURN_TO;

  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return DEFAULT_RETURN_TO;
  }
  if (trimmed === '/auth' || trimmed.startsWith('/auth?') || trimmed.startsWith('/auth/')) {
    return DEFAULT_RETURN_TO;
  }
  return trimmed;
}

/** Builds the /auth/login route with an encoded returnTo query parameter when appropriate. */
export function buildLoginRoute(returnTo?: string | null): string {
  if (!returnTo || !returnTo.startsWith('/') || returnTo.startsWith('//')) {
    return '/auth/login';
  }
  if (returnTo === '/auth' || returnTo.startsWith('/auth?') || returnTo.startsWith('/auth/')) {
    return '/auth/login';
  }
  return `/auth/login?returnTo=${encodeURIComponent(returnTo)}`;
}

/** Navigates back to the sanitized returnTo destination after successful authentication. */
export function navigateAfterLogin(
  router: { replace: (href: never) => void },
  returnTo?: string | string[] | null,
): string {
  const destination = resolveReturnTo(returnTo);
  router.replace(destination as never);
  return destination;
}
