import { Platform } from 'react-native';

import { validatePublicEnv } from './envConfig';

// "localhost" differs per runtime: Android emulator needs 10.0.2.2, a physical device needs
// your LAN IP. Set EXPO_PUBLIC_API_URL to override (e.g. https://qotes-server.onrender.com).
const DEV_HOST = Platform.select({ android: '10.0.2.2', default: 'localhost' }) ?? 'localhost';

const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

// Expo inlines public values only when each property is accessed directly.
const validated = validatePublicEnv({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_SOCIAL_SHARE_URL: process.env.EXPO_PUBLIC_SOCIAL_SHARE_URL,
  EXPO_PUBLIC_ENABLE_IMAGE_GENERATION: process.env.EXPO_PUBLIC_ENABLE_IMAGE_GENERATION,
  EXPO_PUBLIC_SUPPORT_EMAIL: process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
  EXPO_PUBLIC_PRIVACY_URL: process.env.EXPO_PUBLIC_PRIVACY_URL,
  EXPO_PUBLIC_TERMS_URL: process.env.EXPO_PUBLIC_TERMS_URL,
  EXPO_PUBLIC_GUIDELINES_URL: process.env.EXPO_PUBLIC_GUIDELINES_URL,
}, { isDev, devHost: DEV_HOST });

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
