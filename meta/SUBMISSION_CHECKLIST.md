# App Store Submission Checklist

This document tracks requirements for submitting **Specimen Sandbox v2.0.0** (*Field Journal & Herbarium*) to the App Store.

> Prior release **v1.3.0** (build 38, Submission ID `1c99f0c9-f0c4-4c90-b6d9-4b6a51940f25`) was **approved by Apple on 2026-12-23** (`Pending Developer Release`).

## App Store Metadata Requirements

- [x] **App Name**: "Specimen Sandbox"
- [x] **Bundle ID**: `com.djscottyb.playinginthesandoxlookingatflowers`
- [x] **Version / Runtime Version**: `2.0.0` (Android `versionCode`: `3`)
- [x] **Primary Category**: Entertainment
- [x] **Secondary Category**: Lifestyle (synced in `app-store-config.json` & `app.json`)
- [x] **Age Rating**: 4+ / Everyone
- [x] **App Description & What's New**: Updated in `app-store-config.json` for v2.0.0 (Herbarium, 112-region Atlas, Field Index seasonal search, native Share, 14-entry LRU cache)
- [x] **Keywords**: `"flowers,native,daily,wildflowers,bloom,nature,seasons,states"` (54 / 100 chars)
- [x] **Support URL**: GitHub Issues page
- [x] **Marketing URL**: GitHub repository URL (`app-store-config.json`)
- [x] **Privacy Policy URL**: `https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/privacy.html`

## Permissions

- [x] **NSLocationWhenInUseUsageDescription** in `ios.infoPlist` ("Your region is used once to show flowers native to your area. It is never shared.")
- [x] **`expo-location` plugin** registered in `app.json` with matching `locationWhenInUsePermission` string
- [ ] **App Privacy questionnaire** in App Store Connect confirms:
  - Coarse Location: local-only resolution to region code, not linked to user, not used for tracking, not transmitted off-device
  - Purchases: In-App Purchase receipt verification handled by Apple App Store / Google Play Billing and synced anonymously via RevenueCat (App Functionality only)
  - Search History & Herbarium Notes: None collected (100% offline on-device SQLite FTS5/BM25 + dedicated local `herbarium.db`)

## Compliance Documentation

- [x] **Export Compliance**: `ITSAppUsesNonExemptEncryption: false` in `app.json`; documented in `meta/ENCRYPTION_NOTICE.md`
- [x] **Digital Services Act (EU) Compliance**: documented in `meta/DSA_COMPLIANCE.md`
- [x] **Content Rights**: Original code + AI-generated imagery (`gemini-3.1-flash-lite-image` / `gemini-3.1-flash-image`, server-side only; zero client-side Gemini API keys or outbound search calls)
- [x] **Privacy Disclosures**: `meta/PRIVACY.md` and `docs/privacy.html` aligned on offline search, RevenueCat, and local storage (sync `docs/privacy.html` Herbarium sentence prior to publishing v2.0.0 if updating hosted HTML)

## Asset Requirements

- [x] **App Icon**: 1024×1024 px (`assets/icons/icon-1024.png`)
- [ ] **v2.0.0 Screenshots** (recapture against Field Journal & Herbarium UI — see `meta/SCREENSHOTS.md`):
  - [ ] iPhone 6.5"+ (1290 × 2796 px) — 3–5+ screenshots (Today, Herbarium, 112-region Atlas, Field Index, Yesterday)
  - [ ] iPad 12.9" (2048 × 2732 px) — 3–5+ screenshots
- [ ] **App Preview Video** (Optional)

## Technical Requirements

- [x] **Toolchain**: Expo SDK 56, React Native `0.85.3`, React `19.2.3`, Node `22.18.0`, pnpm `11.2.2`
- [x] **iOS Deployment Target**: `16.4+` (local `ios/Podfile` and `plugins/withPodsDeploymentTarget.js` reconciled; Xcode `27.2`)
- [x] **Build Profiles**: `development`, `development-simulator`, `preview`, `production` configured in `eas.json` (`sdk-56` iOS image)
- [x] **Code Signing**: Distribution certificate & provisioning profile configured
- [x] **Static Verification Gates**: `pnpm typecheck`, `pnpm run lint`, `pnpm db:smoke`, `node scripts/build-daily-manifest.mjs --check`, `pnpm test`, `pnpm exec expo export --platform web`
- [ ] **Hardware & Tablet QA**: Verify iPhone + iPad layout, VoiceOver labels, and v1.3.0 → v2.0.0 upgrade path (separate `herbarium.db` init + legacy LRU cache migration)

## Functional Testing

- [ ] First-launch location permission prompt & denied `default` fallback
- [ ] Airplane-mode cold launch → 14-entry LRU cache or 3,215-entry archive fallback → `BotanicalSpecimenPlate` if unphotographed
- [ ] Yesterday/Today navigation (`dayOffset` `0..-6`)
- [ ] Herbarium: press specimen, edit one-line field note, persist across restart, unpress, test 10-specimen free cap + re-press at limit
- [ ] Field Index Explorer: FTS5/BM25 query + all seasonal filter chips + exact species detail navigation
- [ ] 112-region Atlas: search/group browsing + Travel Mode gating (never opens `DevDiagnosticsModal` in prod)
- [ ] Native Share sheet on home card, detail screen, and Herbarium
- [ ] Deep-link cold open to `/flower-detail` → back button navigates safely to `/`
- [ ] RevenueCat sandbox purchase, upgrade, and restore flow
- [ ] VoiceOver & dark/light appearance check

## Backend & CDN Readiness

- [x] **Archive Manifest**: 3,215 `.jpg` entries across 112 regions (`docs/daily/manifest.json` + `lib/data/dailyArchive.ts`, 672 unique legacy blooms preserved)
- [x] **Cost Guardrail**: `.github/workflows/generate-daily.yml` defaults to `--us-only` (51 US states), JPEG-direct encoding (85%), `MAX_IMAGES` circuit breaker, and fail-fast billing/quota stop
- [ ] **AI Studio Credits**: Top up prepayment credits before re-enabling scheduled daily cron
- [ ] **Off-Git CDN (R2-ready)**: Configure Cloudflare R2 / S3 bucket and set `EXPO_PUBLIC_CDN_BASE_URL` (GitHub Pages remains fallback until cutover)
- [ ] **Cron Smoke**: Confirm at least 3 consecutive clean daily runs after re-enabling

## Build and Submission

- [ ] All CI checks green on live GitHub Actions PR
- [ ] Production EAS build created (`eas build -p ios --profile production`)
- [ ] 24h internal TestFlight soak (including v1.3.0 upgrade path)
- [ ] App Store Connect metadata, What's New, screenshots, and review notes updated
- [ ] Owner approval before submitting externally (`automaticRelease: false`)
- [ ] GitHub Release `v2.0.0` tagged on `main`

---

Last Updated: December 24, 2026
