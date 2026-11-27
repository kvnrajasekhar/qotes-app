import axios from 'axios';
import { Platform } from 'react-native';

import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '../../shared/lib/env';
import { authStorage } from '../../shared/lib/storage';
import { showGlobalErrorToast } from '../../shared/stores/global-error-toast.store';
import {
  ApiRequestError,
  createHttpClient,
  type AuthSessionCallbacks,
  type AuthTokens,
  type RequestOptions,
} from './httpClient';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  withCredentials: true,
  headers: { Accept: 'application/json' },
});

const httpClient = createHttpClient({
  axiosInstance: axiosClient,
  tokenStorage: authStorage,
  isWeb: Platform.OS === 'web',
  requestTimeoutMs: REQUEST_TIMEOUT_MS,
  onErrorToast: showGlobalErrorToast,
});

export { ApiRequestError };
export type { AuthSessionCallbacks, AuthTokens, RequestOptions };
export const apiRequest = httpClient.apiRequest;
export const apiClient = httpClient.apiClient;
export const refreshAccessToken = httpClient.refreshAccessToken;
export const registerAuthSessionCallbacks = httpClient.registerAuthSessionCallbacks;
