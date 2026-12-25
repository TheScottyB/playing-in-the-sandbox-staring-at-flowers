# Error states

Every place the app can fail, the expected user-facing behavior, and the v2.0.0 implementation status. Use this as the spec when verifying offline and degraded behavior during QA.

## Inventory

| Failure | Surface | v2.0.0 Behavior | Status |
|---|---|---|---|
| Daily JSON 404 (`FlowerFetchError.status === 404`) | Home | Falls through offline cascade: 14-entry per-`(region, date)` LRU cache → 3,215-entry archive photo (`FROM THE ARCHIVE`) → offline SQLite species + `BotanicalSpecimenPlate` | Shipped |
| Daily JSON 5xx (`FlowerFetchError.status >= 500`) | Home | Same graceful fallback cascade — never blocks the home screen with a dead error card | Shipped |
| Network unreachable / offline cold launch | Home | Serves matching entry from 14-entry LRU cache (`OFFLINE · ARCHIVE` badge) or bundled archive photo / offline SQLite species with `BotanicalSpecimenPlate` | Shipped |
| Location permission denied | Home → Update location | `Alert.alert` explaining one-shot local region lookup with an `Open Settings` shortcut; falls back to `default` bucket | Shipped |
| Region not in `STATE_NAME_TO_CODE` | Home (region resolve) | Falls back cleanly to `default` regional bucket | Shipped |
| Image fails to load — primary extension 404 | Home / Detail | Retries alternate `.jpg`/`.png` extension (`alternateImageUrlFor`) | Shipped |
| Image fails to load — both extensions fail or unphotographed species | Home (`SpecimenCard`) / Detail | Looks up `archivePhotoEntryForLatin(latin, preferredRegion?)`; if still unavailable, renders typographic **`BotanicalSpecimenPlate`** (cream/ink plate + bloom-season bar) — never misattributes a wrong-species California Poppy image | Shipped |
| Deep link / cold open to `/flower-detail` without prior history | Detail close button | Guarded with `router.canGoBack() ? router.back() : router.replace("/")` | Shipped |
| Herbarium free limit reached (`limit_reached`) | Herbarium / Home / Detail | `pressSpecimen()` returns `{ ok: false, reason: "limit_reached", limit: 10 }` and surfaces a quiet upgrade prompt. Re-pressing or editing notes on an already-saved specimen always succeeds even at the limit. | Shipped |
| RevenueCat offerings unavailable (`offeringsError`) | Paywall (`PremiumModal`) | Displays error copy and disables purchase CTA to avoid silent no-ops | Shipped |
| Client Gemini key / outbound search | Field Index | Eliminated — Field Index runs 100% offline via SQLite FTS5/BM25 (Web: in-memory `species.json`) | Shipped |

## Implementation Pointers

- **14-Entry Per-`(region, date)` LRU Cache**: `lib/dailyFlower.ts` (`getCachedDailyFlower`, `saveCachedDailyFlower`), wired through `useDailySpecimen`. Migrates the legacy single-slot cache automatically on upgrades from v1.3.0.
- **Archive & Latin Fallback**: `lib/dailyFlower.ts` (`loadArchiveManifest`, `pickArchiveEntry`, `fetchArchiveFlower`, `alternateImageUrlFor`, `archivePhotoForLatin`, `archivePhotoEntryForLatin`) backed by `docs/daily/manifest.json` + bundled `lib/data/dailyArchive.ts` (**3,215 entries across 112 regions**).
- **CDN Base URL**: `CDN_BASE_URL` reads `process.env.EXPO_PUBLIC_CDN_BASE_URL` (trailing slash trimmed), defaulting to the GitHub Pages `/daily` URL.
- **Typographic Plate**: `BotanicalSpecimenPlate` renders species common name, Latin name, region, and bloom-season bar when no photograph is cached.
- **Herbarium Error Result**: `lib/herbarium.ts` (`FREE_HERBARIUM_LIMIT = 10`) uses a dedicated `herbarium.db` SQLite database (`PRAGMA user_version = 1`, isolated from `assets/species.db` `DB_VERSION = 2`) with an `AsyncStorage` fallback on Web.
- **Deep-Link Guard**: `app/flower-detail.tsx` checks `router.canGoBack()` before calling `router.back()`.

## QA Tester Checklist (v2.0.0)

Before shipping to TestFlight / Play Internal, verify:

- [ ] Cold start in airplane mode → loads LRU cache or archive photo immediately with no infinite spinner
- [ ] Reconnect from airplane mode → refresh pulls live daily bloom and updates the 14-entry LRU cache
- [ ] Browse >14 `(region, date)` combinations → oldest entry evicts cleanly; legacy v1.3.0 single-slot cache migrates on upgrade
- [ ] Missing remote image / unphotographed Field Index species → retries alternate ext, tries `archivePhotoEntryForLatin`, falls back to `BotanicalSpecimenPlate` (never shows wrong-species California Poppy)
- [ ] Cold deep link to `/flower-detail` → Close/Back routes cleanly to `/`
- [ ] Location permission denied → alert shows `Open Settings` and app uses `default` bucket
- [ ] Herbarium at 10 pressed specimens (free) → 11th triggers upgrade prompt; editing notes / re-pressing an existing specimen still succeeds
- [ ] Field Index search offline → FTS5/BM25 query + seasonal filter chips return accurate results with zero network calls

---

Last Updated: December 24, 2026
