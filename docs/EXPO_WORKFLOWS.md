# Android APK workflow

The workflow is defined in [android-preview.yml](../.eas/workflows/android-preview.yml).
It generates Expo's route/environment types, then runs TypeScript, UI guardrails,
and the test suite before building an Android
APK with the existing `preview` profile from `eas.json`. It uses the project's
saved Android signing credentials and increments the remote Android version code.

## Enable builds on every push to main

1. Open [Expo GitHub settings](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/github).
2. Install/authorize the Expo GitHub app if prompted and connect
   `kvnrajasekhar/qotes-app`.
3. Commit and push `.eas/workflows/android-preview.yml` to `main`, together with
   the app changes you want included. Each push to `main` starts a new workflow.
4. Watch the run on the [project workflows page](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/workflows).
5. When the build job finishes successfully, open it and download its APK.

No GitHub Actions workflow or repository `EXPO_TOKEN` secret is needed for this
Expo-hosted workflow. Runs use the Expo account's build quota/billing.

## Run manually from your working copy

In the qotes-app repository, log in if needed, validate, and run:

```powershell
npx eas-cli@28.5.0 login
npx eas-cli@28.5.0 workflow:validate .eas/workflows/android-preview.yml --non-interactive
npx eas-cli@28.5.0 workflow:run .eas/workflows/android-preview.yml --non-interactive
```

The run command uploads the local project, including uncommitted app changes
unless excluded by the upload ignore rules. Do not use `--ref main` when you want
local changes included; that option builds the remote Git reference instead.

To wait for a specific run and inspect a failed job:

```powershell
npx eas-cli@28.5.0 workflow:status RUN_ID --wait
npx eas-cli@28.5.0 workflow:logs JOB_ID --non-interactive
```

## Install the new APK

Download the finished APK onto your phone and install it. The existing installed
APK does not update automatically when code is pushed or another APK is built.
With the same package name and signing credentials, Android can install the newer
version over the previous one while retaining app data. This workflow builds an
installer; it does not publish an over-the-air update or a Play Store release.

Reference: [Expo Workflows getting started](https://docs.expo.dev/eas/workflows/get-started/)
and [workflow syntax](https://docs.expo.dev/eas/workflows/syntax/).
