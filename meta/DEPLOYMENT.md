# Deployment

Step-by-step guide for shipping **Specimen Sandbox v2.0.0** to TestFlight, App Store Connect, and Google Play internal track.

## Prerequisites

- `eas-cli` installed (`pnpm add -g eas-cli`) and signed in (`eas login`)
- Toolchain: Node `22.18.0`, pnpm `11.2.2`, Expo SDK `56`, React Native `0.85.3`, Xcode `27.2` (iOS `16.4+` deployment target)
- Apple credentials configured via `eas credentials` → iOS → distribution cert + provisioning profile
- Google service account JSON at `./google-service-account.json` (gitignored) for Play Store uploads

## Pre-Build Verification Gates

Run all gates matching `.github/workflows/ci.yml` before triggering a production build:

```bash
pnpm typecheck
pnpm run lint
pnpm db:smoke
node scripts/build-daily-manifest.mjs --check
pnpm test
pnpm exec expo export --platform web
```

Confirm GitHub Actions `CI` is green on the release PR before tagging or building.

## iOS — TestFlight & App Store

```bash
# Production build (uses eas.json sdk-56 image, auto-incremented remote build number)
eas build -p ios --profile production --submit
```

`submit.production.ios` in `eas.json` submits directly to App Store Connect (TestFlight → Internal Testing). Keep `automaticRelease: false` in `app-store-config.json` so release timing stays manual.

> Note: Prior approved release **v1.3.0** (build 38, Submission `1c99f0c9-f0c4-4c90-b6d9-4b6a51940f25`, approved 2026-12-23) is `Pending Developer Release`. Release v1.3.0 or verify transition before submitting v2.0.0.

## Android — Internal Track

```bash
eas build -p android --profile production --submit
```

Uploads the AAB to Play Console's `internal` track (`releaseStatus: "draft"`). Promote in Play Console UI: `internal` → `closed` → `open` → `production`.

## Version Management

`appVersionSource: "remote"` in `eas.json` lets EAS own iOS build numbers. For display versions, keep these four fields in lockstep:
- `package.json` → `"version": "2.0.0"`
- `app.json` → `"expo.version": "2.0.0"` and `"expo.runtimeVersion": "2.0.0"`
- `app.json` → `"expo.android.versionCode": 3` (bump monotonically for each Play upload)
- `app-store-config.json` → `"apple.version": "2.0.0"`

```bash
# Inspect remote EAS build numbers
eas build:version:get -p ios
eas build:version:get -p android
```

## Off-Git Daily CDN Configuration (R2-Ready)

`lib/dailyFlower.ts` resolves `CDN_BASE_URL` from `EXPO_PUBLIC_CDN_BASE_URL` (trailing slash trimmed), falling back to the GitHub Pages `/daily` URL if unset.

- When switching to Cloudflare R2 / S3, set `EXPO_PUBLIC_CDN_BASE_URL` in your EAS build environment/profile (e.g., `eas.json` or EAS Secrets) before building.
- Keep `docs/privacy.html`, `docs/terms.html`, and the legacy `docs/daily/` archive online on GitHub Pages so shipped v1.3.0 binaries continue working without interruption.

## OTA Updates (EAS Update)

The app points to `https://u.expo.dev/e8192c1a-82b3-4aa0-bca3-65437def1fc6` via `expo-updates`.

```bash
# Ship a JS / asset-only update matching the current runtimeVersion
eas update --channel production --message "describe change"
```

**Limit**: OTA updates cannot carry native module, plugin, permission, or deployment-target changes. Bumping `app.json.expo.runtimeVersion` (`2.0.0`) isolates OTA traffic from older v1.3.0 binaries.

## Monitoring

```bash
# Recent builds and submission attempts
eas build:list
eas submit:list

# Channel health for v2.0.0 runtime
eas channel:insights --channel production --runtime-version 2.0.0

# Per-update crash rate and installs
GROUP=$(eas update:list --branch production --json --non-interactive | jq -r '.currentPage[0].group')
eas update:insights "$GROUP" --json --non-interactive \
  | jq '.platforms[] | {platform, installs: .totals.installs, crashRate: .totals.crashRatePercent}'
```

Investigate via TestFlight crash reports / Play Console vitals if crash rate exceeds 1%.

## Tester Invites

### TestFlight (iOS)
1. App Store Connect → TestFlight → Internal Testing
2. Add internal testers by email (up to 100)

### Internal Track (Android)
1. Play Console → Internal testing → Testers
2. Share the opt-in URL before testers try to install

## v2.0.0 Release Acceptance Checklist

- [ ] All pre-build verification gates pass locally and in live GitHub Actions CI
- [ ] v1.3.0 → v2.0.0 upgrade tested (`herbarium.db` init isolated from `assets/species.db` `DB_VERSION = 2` + legacy LRU cache migration)
- [ ] Offline smoke pass: airplane-mode launch, LRU cache, archive fallback, `BotanicalSpecimenPlate`, deep-link back guard
- [ ] Feature smoke pass: Herbarium press/note/limit/Share, 112-region Atlas, Field Index seasonal filters, RevenueCat sandbox purchase & restore
- [ ] Internal TestFlight / Play soak (≥24h crash-free)
- [ ] Owner approval before App Store Connect submission and GitHub Release `v2.0.0` tag

---

Last Updated: December 24, 2026
