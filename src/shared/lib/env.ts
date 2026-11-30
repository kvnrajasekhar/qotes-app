import { Platform } from 'react-native';

import { validatePublicEnv } from './envConfig';

// "localhost" differs per runtime: Android emulator needs 10.0.2.2, a physical device needs
// your LAN IP. Set EXPO_PUBLIC_API_URL to override (e.g. https://qotes-server.onrender.com).
const DEV_HOST = Platform.select({ android: '10.0.2.2', default: 'localhost' }) ?? 'localhost';

const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

const validated = validatePublicEnv(process.env, { isDev, devHost: DEV_HOST });

export const API_BASE_URL = validated.apiBaseUrl;
export const SOCIAL_SHARE_URL = validated.socialShareUrl;
export const ENABLE_IMAGE_GENERATION = validated.enableImageGeneration;
export const SUPPORT_EMAIL = validated.supportEmail;
export const LEGAL_URLS = {
  privacy: validated.privacyUrl,
  terms: validated.termsUrl,
  guidelines: validated.guidelinesUrl,
} as const;

export const REQUEST_TIMEOUT_MS = 15_000;
