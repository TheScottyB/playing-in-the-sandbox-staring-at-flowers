# Specimen Sandbox: UX Features & Architecture

This document describes the design, implementation, and UX flow for the core interactive features of **Specimen Sandbox v2.0.0** (*Field Journal & Herbarium*).

---

## 1. Daily Ritual, Archive Fallback & 14-Entry LRU Cache

### User Flow
* **Today's Bloom**: Opens directly to today's native flower for the user's resolved region, rendered on `SpecimenCard` (front/back flip card with `ModernFlipCard`).
* **Yesterday's Flower**: Tapping `← Yesterday` shifts `dayOffset` backward up to `-6` days (7-day archive). Tapping `Today →` returns to the current day.
* **Native Share**: Users can tap `Share` on the home specimen card, detail screen, or Herbarium to share the specimen's common name, Latin name, region, and botanical note via React Native's built-in `Share.share(...)` (zero extra native dependencies).

### Architectural Flow
```mermaid
sequenceDiagram
    participant User as User Tap
    participant UI as HomeScreen / useDailySpecimen
    participant CDN as CDN_BASE_URL (R2 or GH Pages)
    participant LRU as AsyncStorage (14-entry LRU)
    participant Arch as Archive Manifest (3,215 entries)
    participant DB as SQLite Species DB (Offline)

    User->>UI: Opens Today / Taps "← Yesterday"
    UI->>CDN: fetchDailyFlower(region, targetDate)
    alt Network Success
        CDN-->>UI: Return flower metadata + JPG/PNG image
        UI->>LRU: saveCachedDailyFlower(region, targetDate, flower)
    else Network Failure / 404 / Offline
        UI->>LRU: getCachedDailyFlower(region, targetDate)
        alt Cache Hit (matching region + date)
            LRU-->>UI: Return cached flower
        else Cache Miss
            UI->>Arch: pickArchiveEntry / archivePhotoEntryForLatin
            alt Archived Photo Available
                Arch-->>UI: Return real archived specimen photo
            else No Photo
                UI->>DB: getDailyFlowerOffline(region, targetDate)
                DB-->>UI: Render species with BotanicalSpecimenPlate
            end
        end
    end
```

### Key Considerations
* **Per-`(region, date)` 14-Entry LRU Cache**: Stored in `AsyncStorage` (migrating the legacy single-slot cache automatically for v1.3.0 upgrades) so toggling across recent days and Travel Mode regions stays fast offline.
* **Image Error Chain**: `SpecimenCard` and `flower-detail.tsx` retry alternate `.png`/`.jpg` extensions, then fall back to `archivePhotoEntryForLatin(latin, region)`, then render the cream/ink typographic **`BotanicalSpecimenPlate`** (with bloom-season bar) so the UI never misattributes a wrong-species California Poppy image.
* **Deep-Link Safe Navigation**: Closing `/flower-detail` guards with `router.canGoBack() ? router.back() : router.replace("/")`.

---

## 2. Personal Herbarium (New in v2.0.0)

### User Flow
* **Press a Specimen**: From the daily card, detail view, or Field Index, users tap **Press** to save the specimen (common name, Latin name, region, observed date, image URL, and editable one-line field note) into their personal Herbarium.
* **Herbarium Sheet (`HerbariumSheet`)**: Lists all pressed specimens newest-first, supports editing the one-line field note, sharing via native `Share.share(...)`, and unpressing.
* **Free Tier & Limit**: Free users can press up to **10 specimens** (`FREE_HERBARIUM_LIMIT = 10`). Re-pressing or editing notes on an already-saved specimen always succeeds even at the limit; adding an 11th triggers a quiet upgrade prompt for Premium Pass (unlimited Herbarium).

### Architecture (`lib/herbarium.ts`)
* **100% Local On-Device Storage**: Stored in a dedicated SQLite database (`herbarium.db`, `PRAGMA user_version = 1`), isolated from read-only `assets/species.db` (`DB_VERSION = 2`) so future seed upgrades never wipe user pressed specimens, with an automatic `AsyncStorage` fallback on Web. Zero Herbarium notes or pressed records ever leave the device.

---

## 3. Update Location UX

### User Flow
* **Access**: Bottom-right navigation control when viewing **Today** (and no Travel Mode override is active).
* **Location Request**: Resets the cached region and performs a one-shot GPS lookup using coarse accuracy (`Accuracy.Lowest`).
* **Permissions Handling**: If denied, displays a system alert explaining privacy-first regional matching with a direct shortcut to **Open Settings**, and gracefully uses the `default` bucket.

---

## 4. Field Index Explorer (100% Offline Search)

### User Flow
* **Access**: Opens `FieldIndexModal` from the home top bar.
* **Search Input**: Search by common name, Latin name, region, season, or botanical traits (e.g., *"purple spring poppy"*, *"desert cactus"*, *"yellow autumn bloom"*).
* **Seasonal & Regional Filters**: Filter chips narrow results cleanly: `All`, `In Bloom Now`, `Spring`, `Summer`, `Autumn`, `Winter`, and `My Region`.
* **Results**: Shows bloom range (e.g., `APR – JUN`), region name, and either an archive thumbnail or a specimen-plate indicator across the **396-species / 112-region** catalog. Tapping a result opens `/flower-detail` with the exact species.

### Under-the-Hood Architecture
* **100% Offline Search Engine (Zero Client API Key)**:
  * **Native (`expo-sqlite`)**: Queries `assets/species.db` (396 species across 112 regions, `float[3072]` embeddings stored at build time) using **SQLite FTS5/BM25** full-text ranking paired with tokenized, prefix, and botanical trait/vibe scoring. Zero outbound requests or client-side Gemini API keys exist in the app.
  * **Web Fallback**: Queries `lib/data/species.json` in memory with the same scoring and filters.
  * **DB Versioning & Concurrency Lock**: `initSpeciesDb()` uses a singleton lock and `DB_VERSION = 2` on read-only `assets/species.db` (user Herbarium data lives separately in `herbarium.db`).

---

## 5. 112-Region Atlas (Travel Mode) & `__DEV__` Diagnostics

In v2.0.0, paid **Travel Mode** is fully decoupled from developer diagnostics:

* **Region Atlas (`lib/regionAtlas.ts`, `RegionAtlasModal`)**:
  * Subscribers and Lifetime VIP pass holders open the dedicated **Region Atlas** to search and browse all **112 regions** derived directly from `lib/data/species.json`, grouped across **United States**, **Canada**, **Latin America**, **Europe**, **Asia**, **Africa**, and **Global**.
  * Selecting a region resets `dayOffset` and loads that region's daily bloom locally without altering device GPS permissions.
* **Developer Diagnostics (`DevDiagnosticsModal`, `__DEV__` Only)**:
  * Strictly isolated behind the 5-tap diagnostic trigger on the top-left eyebrow in `__DEV__` builds only — never shown in production and never opened by Travel Mode users.
