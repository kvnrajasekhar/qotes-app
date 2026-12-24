# Android and iOS preview workflow

The workflow is defined in [android-preview.yml](../.eas/workflows/android-preview.yml).
It generates Expo's route/environment types, then runs TypeScript, UI guardrails,
and the app/publisher test suites once. After validation succeeds, Android builds
an APK using the existing `preview` profile and saved signing credentials. Its
remote version code increments automatically. On a push to main, a successful
Android build is then published to GitHub Releases as described below.

The iOS job is currently commented out pending paid Apple Developer signing setup.
When re-enabled, it depends on validation independently of Android. Android APK
publishing does not depend on iOS.

## Enable builds on every push to main

1. Open [Expo GitHub settings](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/github).
2. Install/authorize the Expo GitHub app if prompted and connect
   `kvnrajasekhar/qotes-app`.
3. Commit and push `.eas/workflows/android-preview.yml` to `main`, together with
   the app changes you want included. Each push to `main` starts a new workflow.
4. Watch the run on the [project workflows page](https://expo.dev/accounts/vnrajasekhar/projects/qotes-app/workflows).
5. Open the successful publishing job for the `qotes.apk` download link, or find
   the new prerelease on [GitHub Releases](https://github.com/kvnrajasekhar/qotes-app/releases).

No GitHub Actions workflow or repository `EXPO_TOKEN` secret is needed for this
Expo-hosted workflow. Runs use the Expo account's build quota/billing.

## Set up GitHub release publishing

Create a fine-grained GitHub personal access token for `kvnrajasekhar/qotes-app`
with repository **Contents: Read and write** permission. Add it to the Qotes
project's Expo environment variables as `GH_TOKEN`, environment **preview**, with
**Secret** visibility. Enter the value in Expo's dashboard; never commit it or
name it with an `EXPO_PUBLIC_` prefix. The Expo GitHub integration does not provide
this publishing token automatically. Expired tokens, pending organization token
approval or repository tag/release rules can block publishing.

The `publish_android` job downloads the exact successful Android build, accepting
only an APK, then runs `scripts/publish-android-preview.mjs` with Node's built-in
APIs. It creates a draft at the build's commit, uploads unchanged APK bytes with
the asset name `qotes.apk`, and publishes only after upload confirmation. Each
build gets a separate prerelease tag `android-preview-<EAS_BUILD_ID>`; existing
assets are never overwritten, and production Latest releases are unaffected.
An upload failure can leave a draft; retrying the publishing job resumes it.

The direct download URL has this shape:

```text
https://github.com/kvnrajasekhar/qotes-app/releases/download/android-preview-<EAS_BUILD_ID>/qotes.apk
```

Download this GitHub asset for the `qotes.apk` filename. Expo's original artifact
link keeps its Expo-generated name. Each build has its own URL; GitHub's
`releases/latest/download/qotes.apk` shortcut does not select these prereleases.
Repository visibility controls access: public repositories expose their APK
releases publicly; private repositories require appropriate GitHub access.
Browsers may append a number if a file named `qotes.apk` already exists locally.

If publishing fails with "Publishing requires the successful Android build ID and
full commit SHA", check the workflow's environment wiring before changing the
token. The publisher's build ID and SHA belong in job-level `env`; the downloaded
APK path is exported with `set-env` for the next step. A step-level `env` block
does not supply these values to the publisher in this EAS workflow. Commit/push
the corrected workflow for a new run: rerunning the old run retains its old
configuration. A successful Android APK remains installable through Expo even
when GitHub publishing fails.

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
GitHub release publishing is restricted to push events on main, so ordinary
manual local workflow runs build previews without publishing a release.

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
[internal distribution](https://docs.expo.dev/build/internal-distribution/),
[workflow environment variables](https://docs.expo.dev/eas/workflows/environment/)
and [GitHub release API permissions](https://docs.github.com/en/rest/releases/releases#create-a-release).
