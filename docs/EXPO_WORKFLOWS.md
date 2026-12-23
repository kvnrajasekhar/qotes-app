# Android and iOS preview workflow

The workflow is defined in [android-preview.yml](../.eas/workflows/android-preview.yml).
It generates Expo's route/environment types, then runs TypeScript, UI guardrails,
and the test suite once. After validation succeeds, separate Android and iOS jobs
build an APK and an internally distributed iPhone preview using the existing
`preview` profile from `eas.json`. Both jobs depend on validation; neither depends
on the other. They use saved platform signing credentials and automatically
increment their remote version code/build number. Build concurrency depends on
the Expo account's available capacity.

## Enable builds on every push to main

1. Open [Expo GitHub settings](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/github).
2. Install/authorize the Expo GitHub app if prompted and connect
   `kvnrajasekhar/qotes-app`.
3. Commit and push `.eas/workflows/android-preview.yml` to `main`, together with
   the app changes you want included. Each push to `main` starts a new workflow.
4. Watch the run on the [project workflows page](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/workflows).
5. Open each successful build job to get its Android or iPhone installation link.

No GitHub Actions workflow or repository `EXPO_TOKEN` secret is needed for this
Expo-hosted workflow. Runs use the Expo account's build quota/billing.

## Configure iPhone signing before the first automated run

An active Apple Developer membership, saved iOS signing credentials and an ad hoc
provisioning profile containing the test iPhones are required. Linking an Apple
account alone does not establish that these are ready. Run these interactively:

```powershell
npx eas-cli@28.5.0 device:create
npx eas-cli@28.5.0 credentials:configure-build -p ios -e preview
```

Use the registration link on the iPhone in Safari, finish registration, then
configure signing for the existing `com.qotes.app` identifier and include that
device. Reuse valid saved credentials. Automated jobs cannot answer Apple login
or signing prompts. If devices are added later, update the saved provisioning
profile before the next automated build; the workflow reuses it without automatic
device refresh. Keep signing secrets out of this workflow and Git.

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

## Install the iPhone preview

Open the successful iOS build's installation link in Safari on a registered
iPhone and follow the Install prompts. The device must be included in the saved
provisioning profile used for that build. This profile builds for physical devices,
not the iOS Simulator. Internal previews do not require TestFlight, and this
workflow does not submit to either app store or update installed apps automatically.

Reference: [Expo Workflows getting started](https://docs.expo.dev/eas/workflows/get-started/)
and [workflow syntax](https://docs.expo.dev/eas/workflows/syntax/),
[build jobs](https://docs.expo.dev/eas/workflows/pre-packaged-jobs/#build) and
[internal distribution](https://docs.expo.dev/build/internal-distribution/).
