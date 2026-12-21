import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';

export type AuthTokens = {
  accessToken: string;
  refreshToken?: string;
};

export type TokenStorage = {
  getTokens: () => Promise<{ accessToken: string | null; refreshToken: string | null }>;
  setTokens: (accessToken: string, refreshToken?: string) => Promise<void>;
  clear: () => Promise<void>;
};

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
  authenticated?: boolean | 'optional';
};

export type AuthSessionCallbacks = {
  onBeforeSessionExpired?: () => void;
  onTokensRefreshed?: (tokens: AuthTokens) => void;
  onSessionExpired?: () => void | Promise<void>;
};

export type HttpClientDeps = {
  axiosInstance: Pick<AxiosInstance, 'request'>;
  tokenStorage: TokenStorage;
  isWeb: boolean;
  requestTimeoutMs: number;
  onErrorToast?: (message: string) => void;
};

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(
    status: number,
    message: string,
    onErrorToast?: (message: string) => void,
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    if (status !== 401 && onErrorToast) onErrorToast(message);
  }
}

function responseMessage(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null || !('message' in value)) return undefined;
  const message = value.message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message) && message.every((item) => typeof item === 'string')) return message.join(' ');
  return undefined;
}

function unwrapPayload<T>(payload: unknown): T {
  if (typeof payload === 'object' && payload !== null && 'data' in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const REFRESH_PATH = '/auth/refresh';

export function createHttpClient(deps: HttpClientDeps) {
  let inFlightRefresh: Promise<AuthTokens> | null = null;
  let sessionCallbacks: AuthSessionCallbacks = {};

  function registerAuthSessionCallbacks(callbacks: AuthSessionCallbacks) {
    sessionCallbacks = callbacks;
    return () => {
      if (sessionCallbacks === callbacks) {
        sessionCallbacks = {};
      }
    };
  }

  function makeError(status: number, message: string): ApiRequestError {
    return new ApiRequestError(status, message, deps.onErrorToast);
  }

  function toApiError(error: unknown, signal?: AbortSignal): Error {
    if (error instanceof ApiRequestError) return error;
    if (axios.isCancel(error) || signal?.aborted) {
      const cancelled = new Error('The request was cancelled.');
      cancelled.name = 'AbortError';
      return cancelled;
    }
    if (axios.isAxiosError(error)) {
      const status = error.response?.status ?? 0;
      if (status) {
        return makeError(
          status,
          responseMessage(error.response?.data) ?? 'The request could not be completed.',
        );
      }
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return makeError(0, `The request timed out after ${deps.requestTimeoutMs / 1000} seconds.`);
      }
      return makeError(0, 'Network error. Check your connection and try again.');
    }
    return error instanceof Error ? error : new Error('Unexpected request error.');
  }

  async function triggerSessionExpired(): Promise<void> {
    try {
      sessionCallbacks.onBeforeSessionExpired?.();
    } finally {
      try { await deps.tokenStorage.clear(); }
      finally { await sessionCallbacks.onSessionExpired?.(); }
    }
  }

  async function performRefresh(): Promise<AuthTokens> {
    const { refreshToken } = await deps.tokenStorage.getTokens();
    if (!deps.isWeb && !refreshToken) {
      throw makeError(401, 'Your session has ended. Log in again to continue.');
    }

    try {
      const headers: AxiosRequestConfig['headers'] = {
        'X-Client-Platform': deps.isWeb ? 'web' : 'native',
      };
      if (!deps.isWeb && refreshToken) {
        headers['x-refresh-token'] = refreshToken;
      }

      const response = await deps.axiosInstance.request<unknown>({
        url: REFRESH_PATH,
        method: 'POST',
        withCredentials: true,
        data: !deps.isWeb && refreshToken ? { refreshToken } : undefined,
        headers,
      });

      const payload = unwrapPayload<unknown>(response.data);
      if (!isRecord(payload) || typeof payload.accessToken !== 'string' || !payload.accessToken) {
        throw makeError(401, 'The server returned an invalid refresh response.');
      }

      const nextRefreshToken =
        typeof payload.refreshToken === 'string' && payload.refreshToken
          ? payload.refreshToken
          : refreshToken ?? undefined;

      const tokens: AuthTokens = {
        accessToken: payload.accessToken,
        ...(nextRefreshToken ? { refreshToken: nextRefreshToken } : {}),
      };

      await deps.tokenStorage.setTokens(tokens.accessToken, tokens.refreshToken);
      sessionCallbacks.onTokensRefreshed?.(tokens);
      return tokens;
    } catch (error) {
      throw toApiError(error);
    }
  }

  function refreshAccessToken(): Promise<AuthTokens> {
    if (!inFlightRefresh) {
      inFlightRefresh = performRefresh().finally(() => {
        inFlightRefresh = null;
      });
    }
    return inFlightRefresh;
  }

  async function refreshOrExpire(): Promise<AuthTokens> {
    try {
      return await refreshAccessToken();
    } catch (error) {
      if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
        await triggerSessionExpired();
      }
      throw error;
    }
  }

  async function sendOnce<T>(
    path: string,
    options: RequestOptions,
    accessToken: string | null,
  ): Promise<T> {
    const headers: AxiosRequestConfig['headers'] = {
      'X-Client-Platform': deps.isWeb ? 'web' : 'native',
    };
    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
    if (options.body !== undefined && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.authenticated !== false && accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    try {
      const response = await deps.axiosInstance.request<unknown>({
        url: path,
        method: options.method ?? 'GET',
        data: options.body,
        headers,
        signal: options.signal,
      });
      if (response.status === 204) return undefined as T;
      return unwrapPayload<T>(response.data);
    } catch (error) {
      throw toApiError(error, options.signal);
    }
  }

  async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const authMode = options.authenticated ?? true;

    if (authMode === false) {
      return sendOnce<T>(path, options, null);
    }

    let { accessToken } = await deps.tokenStorage.getTokens();
    let refreshedOnThisCall = false;

    if (!accessToken && authMode !== 'optional') {
      const tokens = await refreshOrExpire();
      accessToken = tokens.accessToken;
      refreshedOnThisCall = true;
    }

    try {
      return await sendOnce<T>(path, options, accessToken);
    } catch (error) {
      if (!(error instanceof ApiRequestError) || error.status !== 401) {
        throw error;
      }

      if (authMode === 'optional' && !accessToken) {
        throw error;
      }

      if (refreshedOnThisCall) {
        await triggerSessionExpired();
        throw error;
      }

      const tokens = await refreshOrExpire();

      try {
        return await sendOnce<T>(path, options, tokens.accessToken);
      } catch (retryError) {
        if (retryError instanceof ApiRequestError && retryError.status === 401) {
          await triggerSessionExpired();
        }
        throw retryError;
      }
    }
  }

  const apiClient = {
    get: <T>(path: string, signal?: AbortSignal, authenticated: boolean | 'optional' = true) =>
      apiRequest<T>(path, { signal, authenticated }),
    post: <T>(
      path: string,
      body?: unknown,
      signal?: AbortSignal,
      authenticated: boolean | 'optional' = true,
    ) => apiRequest<T>(path, { method: 'POST', body, signal, authenticated }),
    patch: <T>(path: string, body: unknown, signal?: AbortSignal) =>
      apiRequest<T>(path, { method: 'PATCH', body, signal }),
    put: <T>(path: string, body: unknown, signal?: AbortSignal) =>
      apiRequest<T>(path, { method: 'PUT', body, signal }),
    delete: <T>(path: string, signal?: AbortSignal) =>
      apiRequest<T>(path, { method: 'DELETE', signal }),
  };

  return {
    apiRequest,
    apiClient,
    refreshAccessToken,
    registerAuthSessionCallbacks,
  };
}
