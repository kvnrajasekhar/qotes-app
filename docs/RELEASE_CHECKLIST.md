# Qotes Release & Store Compliance Checklist

## 1. Store Assets & Metadata

- **App Icon**: `assets/images/icon.png` (1024×1024 PNG, no alpha on iOS).
- **Android Adaptive Icon**: `assets/images/android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`.
- **Splash Screen**: `assets/images/splash-icon.png` on `#FFFFFF` background.
- **Web Favicon**: `assets/images/favicon.png`.
- **Store Screenshots** (capture before submission):
  - iOS: 6.7" (1290×2796) and 6.5" (1242×2688) — Global feed, Quote detail, Compose, Profile, Bookmarks.
  - Android: Phone (1080×1920+) and 7"/10" Tablet if targeting tablets.

## 2. Permissions & App Store Compliance

- **iOS (`app.json`)**:
  - `bundleIdentifier`: `com.qotes.app`
  - `NSPhotoLibraryUsageDescription`: declared for profile avatar selection only.
  - `ITSAppUsesNonExemptEncryption`: `false` (HTTPS/TLS only).
- **Android (`app.json`)**:
  - `package`: `com.qotes.app`
  - Only `android.permission.READ_MEDIA_IMAGES` is requested; `CAMERA`, `RECORD_AUDIO`, location, and legacy external storage permissions are explicitly blocked.

## 3. Age Rating, Data Safety & Account Deletion

- **Age Rating**: **12+ / Teen** (user-generated plain-text quotes, with in-app reporting, user blocking, and "Not interested" filtering).
- **Data Safety / Privacy Nutrition Label**:
  - **Account Info**: Email address, username, optional first/last name, bio, and optional profile avatar (linked to user, used for app functionality).
  - **User Content**: Plain-text quotes, reactions, echoes, and saved bookmarks.
  - **Device Storage**: Auth tokens stored encrypted via `expo-secure-store` (native) / session cookies (web); feed cache in MMKV.
  - **Tracking / Ads**: None. No third-party ad SDKs or cross-app tracking.
- **Account Deletion Disclosure**:
  - Users can permanently delete their account in-app via **Settings → Delete account** (`DELETE /user/profile/me`), which removes their profile/content and clears all local credentials and caches.

## 4. Build & Submit Commands (EAS)

1. Verify environment variables (see `.env.example`):
   - `EXPO_PUBLIC_API_URL` must be `https://...` for `preview` and `production`.
   - `EXPO_PUBLIC_ENABLE_IMAGE_GENERATION=false` and `EXPO_PUBLIC_FEED_DEV_FALLBACK=false`.
2. Run pre-release checks:
   ```bash
   npx tsc --noEmit
   npx expo-doctor
   ```
3. Build:
   ```bash
   eas build --platform all --profile production
   ```
4. Submit:
   ```bash
   eas submit --platform ios --profile production
   eas submit --platform android --profile production
   ```
