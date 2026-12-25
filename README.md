# Specimen Sandbox

A quiet daily ritual app: every morning, a native flower blooming near you today is delivered to your device, matched to the season and your region across 112 supported regional buckets (US states, Canadian provinces, and international regions).

**v2.0.0 — Field Journal & Herbarium** adds a personal on-device Herbarium for pressing specimens with field notes, a dedicated 112-region Atlas, a seasonal Field Index Explorer, native Share, a 14-entry offline LRU cache, a typographic `BotanicalSpecimenPlate` fallback, and an R2-ready off-git CDN pipeline.

---

## Core Architecture & Flow

The app operates on a privacy-first, offline-first model with zero client-side AI API keys:

```mermaid
graph TD
    A[One-Shot Location Prompt] -->|On-Device Reverse Geocode| B[Cache Region Code locally]
    B --> C{Online?}
    C -->|Yes| D[Fetch Daily JPG/PNG & JSON from CDN_BASE_URL]
    C -->|No| E[14-Entry Per-Region/Date LRU Cache]
    E -->|Cache Miss| F[Archive Manifest / 3,215 Archived Photos]
    F -->|No Photo| G[Offline SQLite Species + BotanicalSpecimenPlate]
    G -->|Field Index Search| H[100% Offline SQLite FTS5/BM25 & Seasonal Filters]
    G -->|Herbarium| I[100% Local On-Device SQLite Pressed Specimens]
```

### 1. Privacy-First Location Resolution
On first launch, the app requests approximate location permission **once** to resolve your location on-device to a coarse region code (e.g., `CA`, `CA-ON`, `MX-MEX`, `RU-MOW`, or `default`). This code is cached locally in `AsyncStorage`; coordinates never leave the device.

### 2. Static CDN & Daily Automation Pipeline
A scheduled GitHub Actions workflow runs at **04:00 PT** (`0 11 * * *` UTC, gated by the `--us-only` default cost guardrail unless explicitly overridden):
* Selects one in-season native species per region from [lib/data/species.json](lib/data/species.json).
* Generates a botanical illustration server-side via Gemini (`gemini-3.1-flash-lite-image` / `gemini-3.1-flash-image`).
* Encodes **JPEG-direct** at 85% quality (no rolling PNG buffer) alongside sidecar JSON (`imageExt`) and enforces `MAX_IMAGES` and fail-fast billing/quota circuit breakers.
* Publishes daily assets at `{CDN_BASE_URL}/{region}/{YYYY-MM-DD}.{jpg,png,json}`. Set `EXPO_PUBLIC_CDN_BASE_URL` to point builds at a Cloudflare R2 / S3 bucket; when unset, `CDN_BASE_URL` falls back to the GitHub Pages URL (`https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/daily`).
* Keeps [docs/daily/manifest.json](docs/daily/manifest.json) and [lib/data/dailyArchive.ts](lib/data/dailyArchive.ts) in sync (**3,215 archive entries across 112 regions**), verified in CI with `node scripts/build-daily-manifest.mjs --check`.

### 3. 100% Offline Botanical Search, Herbarium & Species Database
The app ships a pre-compiled SQLite database ([assets/species.db](assets/species.db)) covering **396 species across 112 regions** with zero client-side Gemini API keys or outbound search calls:
* **Build-time compilation:** Built via [scripts/compile_species_db.mjs](scripts/compile_species_db.mjs) with `3072`-dimension vectors (`float[3072]`) and FTS5 botanical metadata.
* **Field Index Search (100% Offline):** Reads the bundled database via `expo-sqlite` and executes **100% offline** on-device using SQLite FTS5/BM25 full-text ranking, trait/synonym scoring, and seasonal filter chips (`All`, `In Bloom Now`, `Spring`, `Summer`, `Autumn`, `Winter`, `My Region`), with an in-memory fallback over [lib/data/species.json](lib/data/species.json) on Web.
* **Personal Herbarium (100% Local):** Pressed specimens, observation dates, and one-line field notes are stored locally on-device in a dedicated `herbarium.db` SQLite database (AsyncStorage fallback on Web), isolated from `assets/species.db` so seed upgrades never wipe user data. Free tier supports up to 10 pressed specimens; Premium Pass unlocks unlimited specimens, unlimited Field Index searches, the 7-day archive, and Travel Mode.
* **112-Region Atlas:** Dedicated, searchable atlas (`lib/regionAtlas.ts` + `RegionAtlasModal`) grouped by continent/country across all 112 supported keys, fully separated from `__DEV__` developer diagnostics.
* **Offline Fallbacks & Sharing:** 14-entry per-`(region, date)` LRU cache in `AsyncStorage` (with legacy single-slot migration), `archivePhotoEntryForLatin` lookup, typographic `BotanicalSpecimenPlate` fallback when no photo is cached, deep-link safe navigation, and built-in native `Share.share(...)`.

---

## Repository Layout

```
├── app/
│   ├── _layout.tsx                  # Navigation stack & RevenueCat init
│   ├── index.tsx                    # Home screen (decomposed into shared/components & hooks)
│   ├── flower-detail.tsx            # Detail view, Share & deep-link safe back navigation
│   └── +not-found.tsx
├── lib/                             # Core Application Logic
│   ├── data/
│   │   ├── dailyArchive.ts          # Bundled 3,215-entry archive manifest (112 regions)
│   │   ├── defaults.ts              # Bundled California Poppy daylight variants
│   │   └── species.json             # Curated 396-species catalog across 112 regions
│   ├── dailyFlower.ts               # CDN_BASE_URL, 14-entry LRU cache & archive fallback
│   ├── herbarium.ts                 # Dedicated herbarium.db CRUD & free limit (v2.0.0)
│   ├── premium.ts                   # Daily free search quota & entitlement checks
│   ├── purchases.ts                 # RevenueCat initialization, offerings & listeners
│   ├── region.ts                    # One-shot geocoding, caching & region mapping
│   ├── regionAtlas.ts               # 112-region grouped/searchable Atlas (v2.0.0)
│   └── speciesDb.ts                 # SQLite sandbox (DB_VERSION=2) & offline FTS5 search
├── shared/                          # Shared UI Components, Constants, Hooks & Styles
│   ├── components/                  # SpecimenCard, BotanicalSpecimenPlate, RegionAtlasModal,
│   │                                # FieldIndexModal, HerbariumSheet, DevDiagnosticsModal,
│   │                                # ModernFlipCard, PremiumModal, IridescentOverlay
│   ├── constants/brand.ts           # PALETTE, TYPE, RADIUS & EYEBROW design tokens
│   ├── hooks/                       # Including useDailySpecimen (v2.0.0)
│   └── styles/
├── assets/
│   ├── defaults/                    # Bundled California Poppy daylight PNGs
│   ├── icons/                       # App icon assets
│   ├── locales/                     # Localization metadata
│   ├── species.db                   # Pre-compiled SQLite DB (396 species, float[3072] vectors)
│   └── images/favicon.png           # Web environment asset
├── scripts/                         # Developer & Pipeline Automation (ES Modules)
│   ├── agent-squash-popups.mjs      # Simulator popup dismissal helper
│   ├── build-daily-manifest.mjs     # Archive manifest builder (`--check` CI mode)
│   ├── capture_screenshots.mjs      # App Store screenshot capture script
│   ├── capture_screenshots_auto.mjs # Automated Maestro-driven screenshot capture
│   ├── compile_species_db.mjs       # Build-time SQLite generator & 3072-dim embedder
│   ├── db-smoke.mjs                 # SQLite schema & embedding dimension smoke test
│   ├── delete-draft-submission.mjs  # App Store Connect draft submission cleanup
│   ├── generate-daily.mjs           # Daily JPEG-direct generator & cost circuit breaker
│   ├── manage-subscriptions.mjs     # App Store Connect subscription management
│   ├── remove-version-from-submission.mjs # App Store Connect submission helper
│   └── verify_screenshots.mjs       # Screenshot alpha-stripping and validation QC
├── tests/
│   ├── unit/                        # Node 22 unit tests (`pnpm test:unit`)
│   └── e2e/                         # Requirement-driven verification tests (`pnpm test:e2e`)
├── .eas/workflows/
│   └── update-on-push.yml           # EAS Update CI workflow
├── .github/workflows/
│   ├── ci.yml                       # Typecheck, lint, db:smoke, manifest --check, tests & web export
│   └── generate-daily.yml           # Daily cron (0 11 * * * UTC, --us-only default)
├── .maestro/                        # Maestro mobile E2E flows
├── docs/                            # GitHub Pages site (privacy, terms, index & daily archive)
└── meta/                            # Operations, compliance, voice & store submission docs
```

---

## Getting Started

### Prerequisites

The project targets **Expo SDK 56**, **React Native 0.85.3**, **React 19.2.3**, **iOS 16.4+** (local Xcode 27.2), **Node 22.18.0**, and **pnpm 11.2.2**.

```bash
# Install dependencies
pnpm install

# Full local verification gates (mirrors CI)
pnpm typecheck
pnpm run lint
pnpm db:smoke
node scripts/build-daily-manifest.mjs --check
pnpm test                                # unit + E2E (`pnpm test:unit` / `pnpm test:e2e`)
pnpm exec expo export --platform web     # static web export check

# Start the development server
pnpm exec expo start
```

*Note: Expo SDK 56+ requires a custom development build (not Expo Go) on iOS/Android.*

### Environment Variables

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `EXPO_PUBLIC_CDN_BASE_URL` | Client (optional) | Overrides the daily flower CDN root URL (e.g., Cloudflare R2 custom domain). Trailing slash is trimmed automatically. Defaults to the GitHub Pages `/daily` URL. |
| `EXPO_PUBLIC_USE_MOCK_PURCHASES` | Client (optional) | Set `"true"` to force mock RevenueCat offerings/purchases locally (Web uses mock mode automatically). |
| `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY` | Client (build-time) | RevenueCat iOS public SDK key. |
| `GEMINI_API_KEY` | Server / CI only | Used exclusively by [scripts/generate-daily.mjs](scripts/generate-daily.mjs) and [scripts/compile_species_db.mjs](scripts/compile_species_db.mjs). Never shipped in the client bundle. |
| `MAX_IMAGES` | Server / CI (optional) | Hard cap on generated images per daily cron run. |

### Native Pre-Release Builds

```bash
# iOS Simulator (no signing credentials required)
pnpm exec eas build --profile development-simulator --platform ios --local

# Physical iOS device
pnpm exec eas build --profile development --platform ios --local

# Android
pnpm exec eas build --profile development --platform android --local
```

---

## Operations & Cron Management

### 1. Initial Setup Checklist

> [!IMPORTANT]
> To configure the automated Daily Content Generator, the following repository configurations are required:

1. **Actions Secret:** Add `GEMINI_API_KEY` under **Settings** → **Secrets and variables** → **Actions** with a funded Google AI Studio key.
2. **GitHub Pages Deployment:** Under **Settings** → **Pages**, deploy from branch `main` and directory `/docs` (keeps `privacy.html`, `terms.html`, and legacy `/daily` fallback online).
3. **Dry-Run Validation:** Run **Actions** → **Generate Daily Flowers** with `dry_run: true` before enabling scheduled runs.

### 2. Manual Workflow Controls

Run workflows manually from **Actions** → **Generate Daily Flowers**:

| Input Parameter | Default Value | Description / Use Case |
| :--- | :--- | :--- |
| `date` | Today (UTC) | Force generate content for a specific date (`YYYY-MM-DD`). |
| `states` | *all in scope* | Restrict execution to explicit region codes (e.g. `CA,NY,TX,MX-JAL`). Overrides `us_only`. |
| `us_only` | `true` | Cost-spike guardrail limiting scheduled/default runs to the 51 US states unless explicitly set `false`. |
| `missing_only` | `false` | Conservative backfill: skips regions that already have files. |
| `dry_run` | `false` | Runs generation logic without committing changes. |

### 3. Content Backfill Procedures

```bash
# Targeted local backfill (skips existing regional assets)
GEMINI_API_KEY=your_key_here node scripts/generate-daily.mjs --date 2026-12-24 --missing-only --us-only

# Rebuild and verify the archive manifest after asset updates
node scripts/build-daily-manifest.mjs
node scripts/build-daily-manifest.mjs --check
```

---

## Project Documentation Index

Refer to the canonical docs under [meta/](meta/):

* **[CHANGELOG.md](CHANGELOG.md)**: Release history including v1.3.0 (App Store approved) and v2.0.0 (Field Journal & Herbarium).
* **[FEATURES.md](meta/FEATURES.md)**: Daily ritual, Herbarium, Region Atlas, Field Index, Share, and Travel Mode UX.
* **[VOICE.md](meta/VOICE.md)**: Copy register, eyebrow typography, and accessibility labels.
* **[DEVELOPMENT.md](meta/DEVELOPMENT.md)**: Expo SDK 56 development, local builders, and simulator setup.
* **[DEPLOYMENT.md](meta/DEPLOYMENT.md)**: TestFlight, Play Store internal tracks, EAS Update, and v2.0.0 release checklist.
* **[SUBMISSION.md](meta/SUBMISSION.md)**: App Store metadata, IAP pricing, content rights, and legal questionnaires.
* **[SUBMISSION_CHECKLIST.md](meta/SUBMISSION_CHECKLIST.md)**: Pre-submission verification checklist.
* **[ERROR_STATES.md](meta/ERROR_STATES.md)**: Offline LRU cache, archive cascade, `BotanicalSpecimenPlate`, and deep-link guards.
* **[GITHUB_SETUP.md](meta/GITHUB_SETUP.md)**: Branch model, CI workflows, credential rotation, and `.git` bloat offload runbook.
* **[PRIVACY.md](meta/PRIVACY.md)**: Official Privacy Policy (mirrors `docs/privacy.html`, including 100% local Herbarium & offline search).
