# App Store Submission Reference for Specimen Sandbox

## Critical App Information
| Field | Value |
|-------|-------|
| App Name | Specimen Sandbox |
| Bundle ID | com.djscottyb.playinginthesandoxlookingatflowers |
| SKU | EX1744334003092 |
| Apple ID | 6744488642 |
| Version | 2.0.0 |
| Runtime Version | 2.0.0 |
| Build Number | Next EAS auto-incremented build (prior approved v1.3.0 was build 38, Submission `1c99f0c9-f0c4-4c90-b6d9-4b6a51940f25`, approved 2026-12-23) |
| Android `versionCode` | 3 |
| SDK / Toolchain | Expo SDK 56, React Native 0.85.3, React 19.2.3, iOS 16.4+ / Xcode 27.2 |

## Required URLs
| URL Type | Value |
|----------|-------|
| Privacy Policy URL | https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/privacy.html |
| Terms of Use (EULA) URL | https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/terms.html |
| Support URL | https://github.com/TheScottyB/playing-in-the-sandbox-staring-at-flowers/issues |
| Marketing URL (Optional) | https://github.com/TheScottyB/playing-in-the-sandbox-staring-at-flowers |
| User Privacy Choices URL (Optional) | - |

## App Store Metadata
| Field | Value |
|-------|-------|
| Primary Category | Entertainment |
| Secondary Category | Lifestyle |
| Age Rating | 4+ |
| Content Rights | Original content + AI-generated imagery (`gemini-3.1-flash-lite-image` / `gemini-3.1-flash-image`, server-side only) |
| Features | Daily native flower blooms across 112 regions, 100% local Personal Herbarium (pressed specimens + field notes), dedicated 112-region Atlas (Travel Mode), 396-species Field Index with 100% offline FTS5/BM25 search & seasonal filters, native Share, 14-entry per-`(region, date)` LRU offline cache, 3,215-entry archive fallback, `BotanicalSpecimenPlate` typographic fallback, 7-day archive, one-shot coarse location |

## App Review Information
| Field | Value |
|-------|-------|
| Contact Email | Configured via `APP_REVIEW_CONTACT_EMAIL` env / App Store Connect UI (not stored in git) |
| Contact Phone | Configured via `APP_REVIEW_CONTACT_PHONE` env / App Store Connect UI (not stored in git) |
| Demo Account | Not required |
| Notes | What's new in v2.0.0 ("Field Journal & Herbarium"): personal on-device Herbarium with editable field notes (10 free, unlimited with Premium Pass), dedicated 112-region Atlas (decoupled from dev diagnostics), seasonal Field Index filters, native Share, 14-entry offline LRU cache, typographic `BotanicalSpecimenPlate` fallback, and deep-link safe navigation. --- Prior Guideline 3.0 (Business) note: the price of the Founders Lifetime VIP non-consumable (`com.djscottyb.playinginthesandoxlookingatflowers.premium_founders`) was reduced from $599.99 to $99.99 (approx. 3.3x the $29.99 Premium Annual Pass) reflecting permanent access to Premium Pass features versus recurring plans ($4.99/month, $29.99/year). --- Location & Privacy note: the app requests location permission once on first launch to resolve the user's region via on-device reverse-geocoding. The region code is cached locally and never transmitted off-device. Daily flower images are pre-generated server-side via GitHub Actions (default `--us-only` guardrail) and served from static HTTPS CDN (`EXPO_PUBLIC_CDN_BASE_URL` R2-ready, GitHub Pages fallback) — no user data is sent with these requests. Field Index search and Herbarium storage run 100% offline on-device using bundled SQLite FTS5/BM25 (zero queries sent off-device). Optional In-App Purchases are handled by Apple App Store / Google Play Billing and synced anonymously via RevenueCat. |

## In-App Purchases (v2.0.0)
Optional Premium Pass unlocks unlimited Herbarium specimens (free tier: 10), unlimited offline Field Index searches, the full 7-day history archive, and the 112-region Atlas / Travel Mode (processed via Apple App Store / Google Play Billing and synced anonymously via RevenueCat):
- **Premium Monthly Pass** (`$4.99/month`, auto-renewable; ASC product `com.djscottyb.playinginthesandoxlookingatflowers.premium_monthly`, RevenueCat package `$rc_monthly`)
- **Premium Annual Pass** (`$29.99/year`, auto-renewable; ASC product `com.djscottyb.playinginthesandoxlookingatflowers.premium_annual` — overridable via `ASC_ANNUAL_PRODUCT_ID`, RevenueCat package `$rc_yearly`)
- **Founders Edition (Lifetime VIP)** (`$99.99` one-time non-consumable; ASC product `com.djscottyb.playinginthesandoxlookingatflowers.premium_founders`, RevenueCat package `$rc_lifetime`)

## App Store Screenshots Requirements
| Device | Size | Minimum Required | Key Features to Showcase |
|--------|------|------------------|--------------------------|
| iPhone 6.5"+ | 1290 × 2796 pixels | 3–5 screenshots | Today's bloom, Herbarium sheet, 112-region Atlas, Field Index seasonal search, Yesterday's bloom |
| iPad 12.9" | 2048 × 2732 pixels | 3–5 screenshots | Same flow, tablet layout |

See [SCREENSHOTS.md](SCREENSHOTS.md) for capture guidelines. Recapture screenshots against the v2.0.0 Field Journal & Herbarium UI before submission.

## App Store Legal Questionnaire Responses

### Age Rating Questionnaire
All categories: None

### Export Compliance
- Encryption: Standard HTTPS for network calls only
- ITSAppUsesNonExemptEncryption: false (configured in `app.json`)
- Reference: [ENCRYPTION_NOTICE.md](ENCRYPTION_NOTICE.md)

### Content Rights
- Third-party Content: No
- Licensed Content: No
- AI-Generated Content: Yes — flower images generated daily server-side via Google Gemini (`gemini-3.1-flash-lite-image` / `gemini-3.1-flash-image`). Images are owned by the developer per Google AI Studio terms. No search queries, Herbarium notes, or user inputs are sent to Gemini.

### Data Collection
- Analytics: None
- Advertising: None
- User Data Collection: None transmitted off-device for search, Herbarium, or location; optional IAP receipts/entitlements are processed directly by Apple App Store / Google Play Billing and synced anonymously via RevenueCat
- Location: Requested once, resolved locally to region code, cached on-device only

### Digital Services Act (EU Compliance)
- Developer Identity: Verified
- Content Type: Entertainment / Lifestyle
- Target Audience: All ages
- No commercial communication
- Reference: [DSA_COMPLIANCE.md](DSA_COMPLIANCE.md)

## Submission Checklist (v2.0.0)
- [x] App icon uploaded (1024×1024 px)
- [x] Privacy policy URL updated (`docs/privacy.html` & `meta/PRIVACY.md`)
- [x] Support URL valid
- [x] Pricing: Free (with optional Premium Pass IAPs)
- [x] Manual release configured (`automaticRelease: false`)
- [x] Archive fallback verified (3,215 entries across 112 regions)
- [ ] v2.0.0 screenshots recaptured (Herbarium, Region Atlas, Field Index, Share)
- [ ] App Store Connect "What's New" synced from `app-store-config.json`
- [ ] App Privacy questionnaire reviewed (note Herbarium & search are 100% on-device)
- [ ] Production EAS build selected & 24h TestFlight soak complete
- [ ] Daily cron credits/off-git R2 CDN verified before promoting

## Additional Notes
- Privacy policy hosted at `docs/privacy.html` via GitHub Pages
- No user data transmitted off-device for search, Herbarium, or location; external calls are limited to static CDN fetches (GitHub Pages fallback or `EXPO_PUBLIC_CDN_BASE_URL` R2 bucket) and RevenueCat / store IAP entitlement verification
- No login or account creation
- Daily generation runs via GitHub Actions cron at 04:00 PT (`--us-only` default guardrail, JPEG-direct output)
- See [BUILD_CONFIG.md](BUILD_CONFIG.md) for build details
