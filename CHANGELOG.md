# Changelog

All notable changes to this project will be documented in this file.

## [2.0.0] - 2026-12-24

"Field Journal & Herbarium" — expands the daily native bloom ritual into an offline-first field notebook with a personal Herbarium, dedicated 112-region Atlas, seasonal Field Index search, native Share, and R2-ready off-git CDN pipeline.

### Added
- **Personal Herbarium (`lib/herbarium.ts`, `HerbariumSheet`)**: Press daily or indexed specimens into a 100% local, on-device SQLite database (`herbarium.db`, `PRAGMA user_version = 1`, with AsyncStorage fallback on Web) kept separate from `assets/species.db` (`DB_VERSION = 2`) so future seed DB upgrades never wipe user data. Supports editable one-line field notes, unpressing, native Share, re-pressing already-saved specimens at the limit, and `FREE_HERBARIUM_LIMIT = 10` (unlimited with Premium Pass).
- **112-Region Atlas (`lib/regionAtlas.ts`, `RegionAtlasModal`)**: Dedicated, searchable atlas derived directly from all 112 keys in `lib/data/species.json`, grouped across United States, Canada, Latin America, Europe, Asia, Africa, and Global. Decouples paid Travel Mode completely from `__DEV__` developer diagnostics (`DevDiagnosticsModal`).
- **Field Index Explorer (`FieldIndexModal`)**: Upgraded 100% offline botanical search backed by SQLite FTS5/BM25 with filter chips (`All`, `In Bloom Now`, `Spring`, `Summer`, `Autumn`, `Winter`, `My Region`), bloom-season ranges, region names, and archive thumbnail or specimen-plate indicators.
- **Native Share**: Built-in `Share.share(...)` actions on the home specimen card, detail screen, and Herbarium (common name, Latin name, region, and botanical note — zero extra native dependencies).
- **14-Entry Offline LRU Cache**: Per-`(region, date)` 14-entry LRU cache in `AsyncStorage` (`getCachedDailyFlower` / `saveCachedDailyFlower`) with seamless legacy single-slot migration for upgrades from v1.3.0.
- **Botanical Specimen Plate (`BotanicalSpecimenPlate`)**: Tasteful cream/ink typographic fallback plate with bloom-season bar used whenever no photo is cached or remote images fail (preventing wrong-species California Poppy misattribution).
- **Archive Lookup Helper**: `archivePhotoEntryForLatin(latin, preferredRegion?)` returns rich metadata (`{ imageUrl, alternateImageUrl?, date, region }`) across the 3,215-entry manifest while preserving legacy `archivePhotoForLatin` (`string | null`).
- **R2-Ready Off-Git CDN Support**: `CDN_BASE_URL` reads `EXPO_PUBLIC_CDN_BASE_URL` with fallback to the GitHub Pages CDN URL so future deploys can switch to Cloudflare R2 / S3 without breaking shipped binaries.
- **Pipeline Cost & Integrity Safeguards**: JPEG-direct daily image generation (85% quality, no rolling PNG buffer), accurate per-model cost logging (`gemini-3.1-flash-lite-image` / `gemini-3.1-flash-image`), `MAX_IMAGES` circuit breaker, fail-fast billing/quota stop, and `scripts/build-daily-manifest.mjs --check` drift verification.
- **v2.0.0 Test Coverage**: Added `tests/unit/v2-*.test.mjs` covering the 14-entry LRU cache, `archivePhotoEntryForLatin`, `herbarium.db` CRUD/notes/limit enforcement, Region Atlas 112-key parity, manifest `--check`, and pipeline circuit breakers.

### Changed
- **Home Screen Decomposition**: Broke `app/index.tsx` into focused components and hooks (`SpecimenCard`, `BotanicalSpecimenPlate`, `RegionAtlasModal`, `FieldIndexModal`, `HerbariumSheet`, `DevDiagnosticsModal`, `useDailySpecimen`).
- **Voice & Brand Token Polish**: Aligned styles in `home.styles.ts` and `flower-detail.styles.ts` with `shared/constants/brand.ts` (`PALETTE`, `TYPE`, `RADIUS`, `EYEBROW`), removed off-voice emojis from buttons/headers per `meta/VOICE.md`, and updated `"iTunes Account"` to `"Apple Account"` in `PremiumModal.tsx` and `docs/terms.html`.
- **Deep-Link Safe Navigation**: Guarded close/back navigation in `app/flower-detail.tsx` with `router.canGoBack() ? router.back() : router.replace("/")`.
- **CI Gates & iOS Deployment Target**: Expanded `.github/workflows/ci.yml` with `node scripts/build-daily-manifest.mjs --check` and `pnpm exec expo export --platform web`; reconciled `plugins/withPodsDeploymentTarget.js` to iOS `16.4` (matching local `ios/Podfile`).
- **Version & Store Metadata**: Bumped `package.json`, `app.json` (`version` & `runtimeVersion`), and `app-store-config.json` to `2.0.0`, and `android.versionCode` to `3`.

---

## [1.3.0] - 2026-12-23

Apple approved iOS v1.3.0 (build 38, Submission ID `1c99f0c9-f0c4-4c90-b6d9-4b6a51940f25`, `Pending Developer Release`) on 2026-12-23.

### Added
- **App Review 2.1 Archive Fallback (PR #19)**: Always displays a real flower photo using a 3,215-entry manifest (`docs/daily/manifest.json` + bundled `lib/data/dailyArchive.ts`) across 112 regions, cascading from region-matched cache → live/bundled archive photo → offline SQLite species → California Poppy default.
- **100% Offline Botanical Search (FTS5/BM25)**: Pre-compiled `assets/species.db` (`DB_VERSION = 2`, 396 species across 112 regions, `float[3072]` embeddings) with SQLite FTS5/BM25 full-text ranking, synonym/trait scoring, and in-memory Web fallback.
- **Premium Pass & Founders Edition**: Added RevenueCat-backed optional IAPs — Monthly (`$4.99/mo`), Annual (`$29.99/yr`), and Founders Edition Lifetime VIP (`$99.99`, reduced from `$599.99`).
- **350-Test Automated Suite**: Added 100 unit tests (`tests/unit/`) and 250 requirement-driven E2E verification tests (`tests/e2e/`), including hermetic App Store Connect kit stubs for CI (`tests/e2e/helpers/sandbox.mjs`).

### Changed
- **Preserved 672 Unique Historical Blooms**: Batch-converted 672 unique `.webp` blooms (`2026-04-19`–`2026-05-16`) that lacked `.jpg` counterparts to 85% quality `.jpg` before removing legacy `.webp` files, bringing the archive to 3,215 `.jpg` entries across 112 regions.
- **RevenueCat Hardening**: Added singleton `initPurchases()` with safe retry, `isConfigured` gating, `subscribeToPremiumUpdates()`, `checkPremiumStatusWithVerification()`, serialized `withQuotaLock()`, and disabled paywall CTA on `offeringsError`.
- **Daily Pipeline Guardrail**: Added `--us-only` default guardrail (51 US states) to `.github/workflows/generate-daily.yml` (overridable via `us_only: false` or explicit `states`).
- **EAS & Xcode Alignment**: Pinned iOS build image in `eas.json` to `"sdk-56"` and added `./plugins/withPodsDeploymentTarget`. Upgraded runtime baseline to Expo SDK 56, React Native `0.85.3`, and React `19.2.3`.

### Fixed
- **Client Gemini Key Removal**: Removed all client-side `EXPO_PUBLIC_GEMINI_API_KEY` reads and outbound Gemini API calls from `lib/speciesDb.ts` (zero client API keys in app code).
- **Embedding Dimension Mismatch**: Corrected `EMBEDDING_DIM` from `768` to `3072` to match `assets/species.db` (`12,288`-byte Float32 vectors).
- **Compliance & Image Extension Resolution**: Fixed `app.json` compliance doc paths (`./meta/ENCRYPTION_NOTICE.md`, `./meta/DSA_COMPLIANCE.md`), added `imageExt` sidecar preference and alternate `.png`/`.jpg` retry, and fixed UTC day-cutoff math.
- **CI Hygiene**: Removed unconditional `EXPO_PUBLIC_SCREENSHOT_MODE` render log in `app/_layout.tsx` and eliminated cross-platform `filter: "blur(80px)"` warning in `PremiumModal.tsx`.

### Removed
- **Repository Bloat Cleanup**: Removed tracked `shared/design-assets/` (844 `.png` files) and legacy `docs/daily/**/*.webp` (828 files, after converting the 672 unique blooms to `.jpg`), and added `docs/daily/**/*.webp` to `.gitignore`.
- **Unused Dependency**: Removed `react-native-flip-card` and its ambient type shim in favor of `ModernFlipCard.tsx`.

---

## [1.2.0] - 2026-05-22

### Added
- **Offline SQLite Vector Database**: Compiled the species dataset into a local SQLite database (`assets/species.db`) with pre-calculated Float32 vector embeddings.
- **Semantic Search**: Added a search modal on the home screen for vibe-based/semantic queries (e.g., "yellow desert bloom") with similarity scoring.
- **Hybrid Search Engine**: Supported native JSI `sqlite-vec` search with a high-performance JavaScript dot-product scanner fallback for Expo Go.
- **Developer Controls**: Added a hidden coordinator override panel (triggered by double-tapping the region header) to simplify testing.
- **Expanded Regional Support**: Added geocoding and coordinates resolution support for Canada (`CAN`), Iceland (`ISL`), and subdivided regions of Russia, China, Mexico, and Brazil.
- **WebAssembly Support**: Added `.wasm` configuration to Metro for web-based `expo-sqlite` support.

### Changed
- **Rebrand**: Renamed the application to "Specimen Sandbox" across the package manifests and configuration screens (preserving EAS schemes/slugs).
- **WebP Image Compression**: Integrated `sharp` WebP compression at 85% quality in the daily generator cron, reducing asset storage size by ~93% (from 1.26 GB to 90 MB).
- **Consolidated Shared Constants**: Moved brand styling tokens and colors to a unified `/workspace/shared/constants/` directory, resolving pathing using local workspace symlinks.
- **Asset Relocation**: Relocated heavy App Store screenshots out of the runtime bundles.
- **Package Manager Update**: Upgraded pnpm to version `11.2.2` and migrated package settings to `.npmrc`.

### Removed
- **Purged Expo Boilerplate**: Deleted orphaned template files `ThemedText.tsx`, `ThemedView.tsx`, `useThemeColor.ts`, and `Colors.ts`.
- **Legacy PNG Assets**: Removed raw daily PNGs from Git history, replacing them with optimized WebP equivalents.

---

## [1.1.1] - 2026-04-25

### Fixed
- Fixed UTC-vs-local date mismatches causing daily flower fetch failures for US users after 5 p.m. Pacific.
- Anchored `offsetDate` navigation calculations at noon to prevent DST offset drift.
- Regenerated `pnpm-lock.yaml` to ensure `expo-location` matches SDK requirements.
- Replaced generic connection error messages with structured three-tier UX (unpublished, service trouble, and network offline).

### Changed
- Hardened daily generator script with exponential retry backoff, blurb preamble stripping, and zero-byte image guards.
- Ensured daily generator does not exit on partial errors, preserving successfully compiled assets.
- Simplified `_layout.tsx` by removing redundant font loader and splash screen boilerplate.
- Added region change shortcuts to the home card metadata and error screens.

### Infrastructure
- Cleared Expo configuration validation warnings in `app.json` and adjusted package exclusions to silence version mismatch notices.
- Added automated EAS Workflows for OTA updates.

### Tests & Docs
- Replaced Jest snapshot tests with Maestro E2E flows (`smoke.yml`, `flowers.yml`, `change-region.yml`).
- Added Play Store listing metadata copy and updated the project setup documentation.

---

## [1.1.0] - 2026-04-25

### Changed
- **Product Pivot**: Replaced the default tab-based gallery layout with a single-screen daily flower experience.
- Resolved user coordinates to regional state codes using one-shot location queries, caching results in `AsyncStorage`.

### Added
- Localized species dataset (`data/species.json`) supporting 51 regional buckets with 4 native species each.
- Daily Node generator cron to select daily seasonal flowers and retrieve AI-generated webp images.
- Location-data disclosures and privacy policy.

### Removed
- Unused tab screens and default template assets/hooks.

### Infrastructure
- Upgraded project base to Expo SDK 55, React Native 0.83.6, and React 19.2.0.
- Implemented Reanimated 4 and configured web support.

---

## [1.0.0] - 2025-04-11

### Features
- Added Flowers gallery with flip-card animations.
- Implemented client-side image caching.
- Setup app configuration metadata and store assets.

---

## [0.9.0] - 2025-03-28

### Added
- Initial project setup with standard tab layout.
- Native iOS blur styling and light/dark theme support.
