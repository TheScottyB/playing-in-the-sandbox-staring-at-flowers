import "./helpers/m1-rn-loader.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

const dailyFlower = await import("../../lib/dailyFlower.ts");
const herbarium = await import("../../lib/herbarium.ts");
const { buildManifest, checkManifestUpToDate, formatBundledArchiveTs } =
	await import("../../scripts/build-daily-manifest.mjs");
const {
	MODEL_COSTS_USD,
	estimateImageCost,
	parseCliArgs,
	run: runGenerateDaily,
} = await import("../../scripts/generate-daily.mjs");
const { patchPodfile } = require("../../plugins/withPodsDeploymentTarget.js");

function makeFlower(state, date, extra = {}) {
	return {
		imageSource: {
			uri: `${dailyFlower.CDN_BASE_URL}/${state}/${date}.jpg`,
		},
		common: `Bloom ${state}`,
		latin: `Genus ${state.toLowerCase()}`,
		blurb: `Field note for ${state} on ${date}.`,
		state,
		date,
		...extra,
	};
}

describe("v2 dailyFlower: CDN_BASE_URL, 14-entry LRU cache & archivePhotoEntryForLatin", () => {
	beforeEach(() => {
		globalThis.__mockAsyncStorage.clear();
		globalThis.__mockPlatform.OS = "ios";
		mock.timers.reset();
	});

	it("exports CDN_BASE_URL with GitHub Pages default and trimmed EXPO_PUBLIC_CDN_BASE_URL override", async () => {
		assert.equal(
			dailyFlower.CDN_BASE_URL,
			"https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/daily",
		);
		const prev = process.env.EXPO_PUBLIC_CDN_BASE_URL;
		process.env.EXPO_PUBLIC_CDN_BASE_URL =
			"  https://cdn.example.com/flowers///  ";
		try {
			const fresh = await import("../../lib/dailyFlower.ts?v2cdn=1");
			assert.equal(fresh.CDN_BASE_URL, "https://cdn.example.com/flowers");
		} finally {
			if (prev === undefined) {
				delete process.env.EXPO_PUBLIC_CDN_BASE_URL;
			} else {
				process.env.EXPO_PUBLIC_CDN_BASE_URL = prev;
			}
		}
	});

	it("enforces 14-entry LRU cap, promotes reads to MRU, and isolates (region, date) keys", async () => {
		assert.equal(dailyFlower.DAILY_CACHE_MAX_ENTRIES, 14);

		for (let i = 1; i <= 14; i++) {
			const date = `2026-12-${String(i).padStart(2, "0")}`;
			await dailyFlower.saveCachedDailyFlower(
				"CA",
				date,
				makeFlower("CA", date),
			);
		}

		// Touch day 01 so it moves to MRU; day 02 becomes LRU
		const touched = await dailyFlower.getCachedDailyFlower("CA", "2026-12-01");
		assert.ok(touched);
		assert.equal(touched.date, "2026-12-01");

		// Allow best-effort MRU promotion write to settle
		await new Promise((r) => setTimeout(r, 10));

		// Insert 15th entry -> day 02 should be evicted, day 01 should survive
		await dailyFlower.saveCachedDailyFlower(
			"TX",
			"2026-12-15",
			makeFlower("TX", "2026-12-15"),
		);

		assert.ok(await dailyFlower.getCachedDailyFlower("CA", "2026-12-01"));
		assert.equal(
			await dailyFlower.getCachedDailyFlower("CA", "2026-12-02"),
			null,
		);
		assert.ok(await dailyFlower.getCachedDailyFlower("TX", "2026-12-15"));
		assert.equal(
			await dailyFlower.getCachedDailyFlower("TX", "2026-12-01"),
			null,
		);

		const stored = JSON.parse(
			globalThis.__mockAsyncStorage.get(dailyFlower.DAILY_CACHE_KEY_V2),
		);
		assert.equal(stored.length, 14);
	});

	it("migrates matching legacy dailyFlower.lastSuccess.v1 entry into LRU and ignores mismatch", async () => {
		mock.timers.enable({
			apis: ["Date"],
			now: new Date("2026-11-26T12:00:00Z"),
		});
		const legacyFlower = {
			imageSource: {
				uri: `${dailyFlower.CDN_BASE_URL}/IL/2026-11-18.png`,
			},
			common: "Wild Bergamot",
			latin: "Monarda fistulosa",
			blurb: "Legacy entry.",
			state: "IL",
			date: "2026-11-18",
		};
		globalThis.__mockAsyncStorage.set(
			"dailyFlower.lastSuccess.v1",
			JSON.stringify(legacyFlower),
		);

		assert.equal(
			await dailyFlower.getCachedDailyFlower("CA", "2026-11-18"),
			null,
		);
		assert.equal(
			await dailyFlower.getCachedDailyFlower("IL", "2026-11-19"),
			null,
		);

		const migrated = await dailyFlower.getCachedDailyFlower("IL", "2026-11-18");
		assert.ok(migrated);
		assert.equal(migrated.common, "Wild Bergamot");
		assert.match(migrated.imageSource.uri, /\/IL\/2026-11-18\.jpg$/);

		await new Promise((r) => setTimeout(r, 10));
		assert.ok(
			globalThis.__mockAsyncStorage.has(dailyFlower.DAILY_CACHE_KEY_V2),
			"Legacy hit must migrate entry into dailyFlower.lru.v2",
		);
	});

	it("returns rich archivePhotoEntryForLatin metadata, prefers preferredRegion, and preserves string archivePhotoForLatin", () => {
		const entry = dailyFlower.archivePhotoEntryForLatin("monarda fistulosa");
		assert.ok(entry);
		assert.match(entry.imageUrl, /\.(jpg|png)$/);
		assert.match(entry.alternateImageUrl, /\.(jpg|png)$/);
		assert.notEqual(entry.imageUrl, entry.alternateImageUrl);
		assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
		assert.ok(entry.region.length > 0);

		// Preserves string return on archivePhotoForLatin
		assert.equal(
			dailyFlower.archivePhotoForLatin("Monarda fistulosa"),
			entry.imageUrl,
		);

		// Respects preferredRegion when present in bundled archive
		const preferred = dailyFlower.archivePhotoEntryForLatin(
			"Monarda fistulosa",
			entry.region,
		);
		assert.equal(preferred?.region, entry.region);

		// Falls back cleanly if preferredRegion lacks the species or does not exist
		const fallback = dailyFlower.archivePhotoEntryForLatin(
			"Monarda fistulosa",
			"ZZ-NONEXISTENT",
		);
		assert.ok(fallback);
		assert.equal(fallback.imageUrl, entry.imageUrl);

		assert.equal(dailyFlower.archivePhotoEntryForLatin("   "), null);
		assert.equal(
			dailyFlower.archivePhotoEntryForLatin("Nonexistent plantus"),
			null,
		);
	});
});

describe("v2 herbarium: CRUD, free limit, re-press at limit & dedicated herbarium.db", () => {
	beforeEach(() => {
		globalThis.__mockAsyncStorage.clear();
		globalThis.__mockPlatform.OS = "web";
	});

	function sampleInput(i, overrides = {}) {
		return {
			speciesKey: `sp-${i}`,
			common: `Flower ${i}`,
			latin: `Flora speciosa ${i}`,
			region: "CA",
			observedDate: `2026-12-${String((i % 28) + 1).padStart(2, "0")}`,
			imageUrl: `https://example.com/${i}.jpg`,
			note: `Note ${i}`,
			...overrides,
		};
	}

	it("supports full CRUD, newest-first ordering, free 10-specimen limit, re-press at limit, and premium bypass (Web/AsyncStorage fallback)", async () => {
		assert.equal(herbarium.FREE_HERBARIUM_LIMIT, 10);
		assert.equal(await herbarium.getPressedCount(), 0);
		assert.deepEqual(await herbarium.listPressedSpecimens(), []);

		for (let i = 1; i <= 10; i++) {
			const res = await herbarium.pressSpecimen(sampleInput(i), false);
			assert.equal(res.ok, true);
			if (res.ok) {
				assert.equal(res.specimen.speciesKey, `sp-${i}`);
			}
			await new Promise((r) => setTimeout(r, 2));
		}

		assert.equal(await herbarium.getPressedCount(), 10);
		assert.equal(await herbarium.isSpecimenPressed("sp-1"), true);
		assert.equal(await herbarium.isSpecimenPressed("sp-99"), false);

		const list = await herbarium.listPressedSpecimens();
		assert.equal(list.length, 10);
		assert.equal(list[0].speciesKey, "sp-10");
		assert.equal(list[9].speciesKey, "sp-1");

		// 11th new specimen blocked for free tier
		const blocked = await herbarium.pressSpecimen(sampleInput(11), false);
		assert.deepEqual(blocked, {
			ok: false,
			reason: "limit_reached",
			limit: 10,
		});
		assert.equal(await herbarium.getPressedCount(), 10);

		// Re-pressing an existing specimen at limit MUST succeed and keep count at 10
		const repressed = await herbarium.pressSpecimen(
			sampleInput(1, { note: "Updated while at limit" }),
			false,
		);
		assert.equal(repressed.ok, true);
		if (repressed.ok) {
			assert.equal(repressed.specimen.note, "Updated while at limit");
		}
		assert.equal(await herbarium.getPressedCount(), 10);

		// Note update
		await herbarium.updateSpecimenNote("sp-1", "Sunny bluff trail");
		const fetched = await herbarium.getPressedSpecimen("sp-1");
		assert.equal(fetched?.note, "Sunny bluff trail");

		// Premium allows 11th specimen
		const premiumRes = await herbarium.pressSpecimen(sampleInput(11), true);
		assert.equal(premiumRes.ok, true);
		assert.equal(await herbarium.getPressedCount(), 11);

		// Unpress deletes cleanly
		await herbarium.unpressSpecimen("sp-11");
		assert.equal(await herbarium.isSpecimenPressed("sp-11"), false);
		assert.equal(await herbarium.getPressedCount(), 10);
	});
});

describe("v2 build-daily-manifest.mjs --check", () => {
	it("passes on matching regions regardless of generatedAt and fails without writing when either file drifts", () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "manifest-check-"));
		try {
			const dailyDir = path.join(tmp, "daily");
			const regionDir = path.join(dailyDir, "CA");
			fs.mkdirSync(regionDir, { recursive: true });
			fs.writeFileSync(path.join(regionDir, "2026-12-01.jpg"), "fakejpg");
			fs.writeFileSync(
				path.join(regionDir, "2026-12-01.json"),
				JSON.stringify({
					common: "California Poppy",
					latin: "Eschscholzia californica",
				}),
			);

			const manifest = buildManifest(dailyDir);
			manifest.generatedAt = "2020-01-01T00:00:00.000Z";
			const liveOut = path.join(dailyDir, "manifest.json");
			const bundledOut = path.join(tmp, "dailyArchive.ts");
			fs.writeFileSync(liveOut, JSON.stringify(manifest));
			fs.writeFileSync(bundledOut, formatBundledArchiveTs(manifest));

			const okRes = checkManifestUpToDate({ dailyDir, liveOut, bundledOut });
			assert.equal(okRes.ok, true);
			assert.equal(okRes.liveCount, 1);

			// Drift manifest.json only -> check fails without modifying file
			const staleContent = JSON.stringify({
				generatedAt: "2020-01-01T00:00:00.000Z",
				regions: {},
			});
			fs.writeFileSync(liveOut, staleContent);
			const staleLive = checkManifestUpToDate({
				dailyDir,
				liveOut,
				bundledOut,
			});
			assert.equal(staleLive.ok, false);
			assert.ok(staleLive.reasons.some((r) => r.includes("manifest.json")));
			assert.equal(fs.readFileSync(liveOut, "utf8"), staleContent);

			// Fix manifest.json, drift dailyArchive.ts -> check fails without modifying file
			fs.writeFileSync(liveOut, JSON.stringify(manifest));
			const staleBundledContent = formatBundledArchiveTs({
				generatedAt: "2020-01-01T00:00:00.000Z",
				regions: {},
			});
			fs.writeFileSync(bundledOut, staleBundledContent);
			const staleBundled = checkManifestUpToDate({
				dailyDir,
				liveOut,
				bundledOut,
			});
			assert.equal(staleBundled.ok, false);
			assert.ok(
				staleBundled.reasons.some((r) => r.includes("dailyArchive.ts")),
			);
			assert.equal(fs.readFileSync(bundledOut, "utf8"), staleBundledContent);
		} finally {
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("v2 generate-daily.mjs: JPEG-direct, cost constants, MAX_IMAGES & fail-fast circuit breaker", () => {
	it("uses accurate per-model cost constants and parses --max-images", () => {
		assert.equal(MODEL_COSTS_USD["gemini-3.1-flash-lite-image"], 0.034);
		assert.equal(MODEL_COSTS_USD["gemini-3.1-flash-image"], 0.067);
		assert.equal(estimateImageCost("gemini-3.1-flash-lite-image"), 0.034);
		assert.equal(estimateImageCost("gemini-3.1-flash-image"), 0.067);
		assert.equal(parseCliArgs(["--max-images", "12"]).maxImages, "12");
	});

	it("stops generation when MAX_IMAGES circuit breaker is reached", async () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daily-max-"));
		try {
			const res = await runGenerateDaily({
				targetDate: "2026-12-20",
				targetStates: ["AL", "AK", "AZ", "AR", "CA"],
				dryRun: true,
				maxImages: 2,
				docsDir: tmp,
				warehouseDir: "",
			});
			assert.equal(res.ok, 2);
			assert.equal(res.aborted, true);
			assert.match(res.abortReason, /MAX_IMAGES/);
		} finally {
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("fails fast across remaining regions on billing depletion without trying second model or all 10 states", async () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daily-billing-"));
		const prevExitCode = process.exitCode;
		let fetchCalls = 0;
		try {
			const states = [
				"AL",
				"AK",
				"AZ",
				"AR",
				"CA",
				"CO",
				"CT",
				"DE",
				"FL",
				"GA",
			];
			const res = await runGenerateDaily({
				targetDate: "2026-12-20",
				targetStates: states,
				docsDir: tmp,
				warehouseDir: "",
				apiKey: "test-key",
				backoffBaseMs: 1,
				sleepImpl: async () => {},
				fetchImpl: async () => {
					fetchCalls++;
					return new Response(
						JSON.stringify({
							error: {
								message: "You must add prepayment credits to continue.",
							},
						}),
						{ status: 403 },
					);
				},
			});
			assert.equal(res.aborted, true);
			assert.match(res.abortReason, /billing\/auth error/i);
			// Concurrency is 5; must stop immediately on first batch without retrying second model or queued states 6-10
			assert.ok(
				fetchCalls <= 5,
				`Expected fail-fast billing abort (<=5 calls), got ${fetchCalls}`,
			);
		} finally {
			process.exitCode = prevExitCode;
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});

	it("fails fast across remaining queued regions after quota exhaustion", async () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daily-quota-"));
		const prevExitCode = process.exitCode;
		let fetchCalls = 0;
		try {
			const states = Array.from(
				{ length: 12 },
				(_, i) =>
					[
						"AL",
						"AK",
						"AZ",
						"AR",
						"CA",
						"CO",
						"CT",
						"DE",
						"FL",
						"GA",
						"HI",
						"ID",
					][i],
			);
			const res = await runGenerateDaily({
				targetDate: "2026-12-20",
				targetStates: states,
				docsDir: tmp,
				warehouseDir: "",
				apiKey: "test-key",
				maxAttempts: 1,
				backoffBaseMs: 1,
				sleepImpl: async () => {},
				fetchImpl: async () => {
					fetchCalls++;
					return new Response(
						JSON.stringify({
							error: {
								status: "RESOURCE_EXHAUSTED",
								message: "Quota exhausted",
							},
						}),
						{ status: 429 },
					);
				},
			});
			assert.equal(res.aborted, true);
			assert.match(res.abortReason, /Quota Exhausted/i);
			// First batch of 5 workers × 2 models = max 10 calls; must NOT process all 12×2=24
			assert.ok(
				fetchCalls <= 10,
				`Expected fail-fast quota stop (<=10 calls), got ${fetchCalls}`,
			);
		} finally {
			process.exitCode = prevExitCode;
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});
});

describe("v2 Pods deployment target & CI workflow checks", () => {
	it("patches Podfile minimum deployment target to 16.4", () => {
		const sample = "post_install do |installer|\nend\n";
		const patched = patchPodfile(sample);
		assert.match(patched, /current\.to_f < 16\.4/);
		assert.match(patched, /IPHONEOS_DEPLOYMENT_TARGET'\] = '16\.4'/);
		assert.equal(patched.includes("15.1"), false);
	});

	it("wires manifest --check and web export in ci.yml and keeps --us-only default in generate-daily.yml", () => {
		const ci = fs.readFileSync(
			path.join(ROOT, ".github/workflows/ci.yml"),
			"utf8",
		);
		assert.match(ci, /node scripts\/build-daily-manifest\.mjs --check/);
		assert.match(ci, /pnpm exec expo export --platform web/);

		const gen = fs.readFileSync(
			path.join(ROOT, ".github/workflows/generate-daily.yml"),
			"utf8",
		);
		assert.match(gen, /--us-only/);
		assert.match(gen, /--max-images/);
	});
});
