# Qotes: development to an installable Android APK

This guide describes the existing Expo SDK 58 project and its `preview` build profile.
An APK is an Android installer that can be downloaded directly onto a phone.

## 1. Develop and check locally

Open PowerShell in the client repository:

```powershell
Set-Location 'D:\Rajasekhar_collection\Personal\projects\qotes\qotes-app'
```

For a fresh checkout, install the locked dependencies with `npm ci`. For an existing
working checkout with dependencies installed, continue with development:

```powershell
npm start
```

Use the Expo terminal to open Android or web. These sessions load your working
JavaScript through Metro. They do not replace the standalone APK already installed
on your phone.

Before building, check the working changes and run validation:

```powershell
git status --short
npx tsc --noEmit
npm run check:ui
node --test src/shared/__tests__/requireCycles.test.mts
```

The last command checks app-local runtime import cycles and verifies that the
installed Expo Linking implementation resolves `qotes` without the ambiguous-scheme
warning on Android and iOS. Device testing is still needed after building.

## 2. Sign into the existing Expo project

EAS CLI is already installed on this machine. On a new machine, install it once:

```powershell
npm install --global eas-cli
```

Check the account, and log in if required:

```powershell
eas whoami
# Run this only if signed out or signed into the wrong account:
eas login
```

Use the account that owns the existing `qotes-app` project. The project is already
linked through `extra.eas.projectId` in `app.json`; do not create a second project
or replace the existing Android signing key.

## 3. Choose the standalone APK profile

The existing `eas.json` has a `preview` profile with:

```json
{
  "distribution": "internal",
  "autoIncrement": true,
  "env": {
    "EXPO_PUBLIC_API_URL": "https://qotes-server.onrender.com",
    "EXPO_PUBLIC_SOCIAL_SHARE_URL": "https://qotes.com",
    "EXPO_PUBLIC_ENABLE_IMAGE_GENERATION": "false",
    "EXPO_PUBLIC_FEED_DEV_FALLBACK": "false"
  }
}
```

Internal distribution produces an installable Android **APK**. The production
profile normally produces a Play Store **AAB**, which cannot be installed directly
like an APK. No profile changes are necessary for this workflow.

Use `preview` for a standalone app that works without Metro. The separate
`development` profile is intended for a development client and is not the profile
used by this guide. It needs its own development-client setup before use.

## 4. Upload the current code and start the cloud build

```powershell
eas build --platform android --profile preview
```

For a fresh cache during troubleshooting:

```powershell
eas build --platform android --profile preview --clear-cache
```

This command packages the current local project, uploads it to Expo, and starts
the Android build. It includes eligible uncommitted and untracked working files;
a Git push does not upload these changes to Expo by itself. Review your working
folder before running the command. `.easignore`, if present, controls exclusions;
otherwise EAS uses `.gitignore`. Do not include private credentials in source or
in `EXPO_PUBLIC_*` variables; those public values are embedded in the app.

Keep the existing remote Android keystore so the APK can update previous builds.
The project uses remote app versioning, and `preview.autoIncrement` advances the
Android version code for each build. Do not reset it manually in `app.json`.

The CLI prints a build-page URL. Keep this URL to check status and download the
artifact. The command does not publish an app to the Play Store or deploy
`qotes-server`.

Optional: submit without keeping the terminal waiting:

```powershell
eas build --platform android --profile preview --clear-cache --non-interactive --no-wait
eas build:view BUILD_ID
```

Non-interactive builds require credentials to have been configured already.

## 5. Download the finished APK

1. Open the build-page URL printed by the CLI, or open the existing project's
   [Expo builds page](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/builds).
2. Wait for the build status to become **Finished**. A queued or failed build has
   no usable final APK.
3. Open the Android artifact's **Install** or download action and save the `.apk`.
4. Open that link on your phone, or transfer the downloaded APK to it.

Internal build links can permit installation by anyone holding the link, depending
on the project's Expo access setting. Share them only with intended testers.

## 6. Install or update on the phone

Open the downloaded APK. If Android requests permission to install from this
browser or file manager, grant it to the installer source you are using. Confirm
the app installation or update.

If `com.qotes.app` is already installed, the new APK normally updates it in place
when the package name and signing certificate match and its version code is
acceptable. Existing local app data is normally retained. Do not uninstall the
previous app as a routine update step: uninstalling can remove its local data.

If Android reports a signing mismatch, rebuild with the same saved EAS keystore.
If it reports a downgrade, use a newer remotely incremented version code. Avoid
changing the package name or signing key just to bypass an installation error.

For an authorized test device or emulator with ADB available:

```powershell
adb devices
adb install -r 'C:\path\to\qotes-preview.apk'
```

`-r` requests an in-place reinstall while preserving app data. Do not use uninstall
or data-clear commands unless you intend to reset that test installation.

## 7. Verify the build

- Launch the APK and check the feed, sign-in, profile tabs and conversation links.
- Verify that a `qotes://` link opens the app.
- Check Android runtime logs for startup errors and linking/import warnings.
- To check Metro's development warnings, also run a fresh Android development
  session: production builds can disable development-only warnings, so a quiet
  release log alone does not prove the underlying issue is fixed.
- Replies require the new `/comments/by-user/:userId` endpoint to be deployed on
  the configured API server. Building the client does not deploy the backend.

Example log inspection for a connected test device:

```powershell
adb logcat -d -s ReactNativeJS
```

## Does my existing APK automatically update?

**No, not with the current Qotes configuration.** Build a new APK, download it,
and install it over the existing signed installation. Merely editing the project,
pushing Git changes, running Metro, or completing an EAS build does not update
the standalone app already installed on your phone.

Qotes currently does not configure EAS Update (`expo-updates`, an update URL and
compatible runtime version). If that is added later, compatible JavaScript and
asset changes may be delivered without another APK. Native changes such as URI
schemes, permissions, native dependencies and SDK upgrades still require a new
native build. The change to the single `qotes` URI scheme therefore needs this
fresh APK regardless.

## Verified APK from this session

- Build: [a220570c-fc36-44dd-a378-3a9ddb69d985](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/builds/a220570c-fc36-44dd-a378-3a9ddb69d985)
- Result: **Finished**, preview distribution, version **1.0.0**, Android version code **3**.
- [Download APK](https://expo.dev/artifacts/eas/Y8aOgdCO3IPbzidNK4zXy_uKN_8oxDNmHgGvM8aC1Tw.apk)
- Local copy: `dist/apk/qotes-preview-v3.apk` (118,574,322 bytes).
- SHA-256: `1FCB1165987B3DA15276E62E1AA6D6C8B97DDBF55CBD1E178899432D4DF3581B`.
- APK signature verification passed. Package is `com.qotes.app`; the APK includes
  arm64-v8a, armeabi-v7a, x86 and x86_64 native libraries.
- Installed and launched that exact APK on an isolated Android 34 emulator.
- The compiled manifest registers `qotes` and the existing HTTPS app links, with
  no `qotesapp` custom scheme. `qotes://auth` opened the sign-in screen correctly.
- The sign-in screen rendered the bundled logo, compact username/password fields,
  password visibility control and account/recovery links.
- No require-cycle or multiple-URI-scheme warnings appeared in the captured
  standalone runtime logs. A development Android bundle also started without
  those warnings; Expo Go's later loading/ANR problems prevented a complete
  development-session UI walkthrough.
- A separate `ImageBackground` deprecation warning remains. This build task did
  not change unrelated application code to suppress it.
- The live feed returned HTTP 429 (rate limited). Feed data, authenticated flows
  and server-backed Replies were not fully verified. The new replies endpoint
  still needs to be available on the configured server.
- Pre-build TypeScript checking and 26 focused source tests passed.

## Official references

- [Expo SDK 58 app configuration](https://docs.expo.dev/versions/v58.0.0/config/app/)
- [Build and install Android APKs](https://docs.expo.dev/build-reference/apk/)
- [Internal distribution and signing](https://docs.expo.dev/build/internal-distribution/)
- [Project upload and ignore rules](https://docs.expo.dev/build-reference/easignore/)
- [Expo Updates for SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/updates/)

## Automated preview workflow

See [the tracked workflow guide](../docs/EXPO_WORKFLOWS.md) for the GitHub
connection, automatic builds on every push to main, manual local uploads, and
Android APK and registered-iPhone preview downloads. The definition is
`.eas/workflows/android-preview.yml` and uses the existing preview profile for
both platforms after validation succeeds. The tracked guide covers the one-time
iOS signing setup required for unattended builds. Commit and push that definition
to enable the push trigger after connecting the repository in Expo.
