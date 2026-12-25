import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { Jimp } from "jimp";
import { createE2EContext } from "../e2e/helpers/rn-loader.mjs";

const ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../..",
);

const { run: runGenerateDaily } = await import(
	"../../scripts/generate-daily.mjs"
);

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

describe("v2 regionAtlas: 112-key parity, grouping & search", () => {
	it("derives all 112 keys and 396 species counts accurately from lib/data/species.json", async () => {
		const ctx = createE2EContext();
		try {
			const regionAtlas = await ctx.importFresh("lib/regionAtlas.ts");
			const catalog = JSON.parse(
				fs.readFileSync(path.join(ROOT, "lib/data/species.json"), "utf8"),
			);
			const expectedKeys = Object.keys(catalog).sort();
			const all = regionAtlas.getAllAtlasRegions();
			assert.equal(all.length, 112);
			assert.deepEqual(all.map((r) => r.code).sort(), expectedKeys);

			const totalSpecies = all.reduce((sum, r) => sum + r.speciesCount, 0);
			assert.equal(totalSpecies, 396);

			const validGroups = new Set([
				"United States",
				"Canada",
				"Latin America",
				"Europe",
				"Asia",
				"Africa",
				"Global",
			]);
			for (const r of all) {
				assert.ok(r.name.trim().length > 0, `Empty name for ${r.code}`);
				assert.ok(r.country.trim().length > 0, `Empty country for ${r.code}`);
				assert.ok(validGroups.has(r.group), `Invalid group for ${r.code}`);
				assert.equal(r.speciesCount, catalog[r.code].length);
			}
		} finally {
			ctx.cleanup();
		}
	});

	it("groups all 112 regions once and supports case/diacritic-insensitive search", async () => {
		const ctx = createE2EContext();
		try {
			const regionAtlas = await ctx.importFresh("lib/regionAtlas.ts");
			const groups = regionAtlas.getAtlasGroups();
			const flattened = groups.flatMap((g) => g.regions);
			assert.equal(flattened.length, 112);
			assert.equal(new Set(flattened.map((r) => r.code)).size, 112);

			assert.equal(regionAtlas.searchAtlasRegions("").length, 112);
			assert.ok(
				regionAtlas
					.searchAtlasRegions("yucatan")
					.some((r) => r.code === "MX-YUC"),
			);
			assert.ok(
				regionAtlas
					.searchAtlasRegions("sao paulo")
					.some((r) => r.code === "BR-SP"),
			);
			assert.ok(
				regionAtlas.searchAtlasRegions("CA-ON").some((r) => r.code === "CA-ON"),
			);
			assert.ok(
				regionAtlas
					.searchAtlasRegions("africa")
					.every((r) => r.group === "Africa"),
			);
			assert.deepEqual(regionAtlas.searchAtlasRegions("zzzz-no-match"), []);
		} finally {
			ctx.cleanup();
		}
	});
});

describe("v2 herbarium SQLite isolation (real node:sqlite)", () => {
	it("persists to isolated herbarium.db SQLite without touching species.db DB_VERSION = 2", async () => {
		const ctx = createE2EContext({ platform: "ios", dev: false });
		try {
			const speciesMod = await ctx.importFresh("lib/speciesDb.ts");
			const herbMod = await ctx.importFresh("lib/herbarium.ts");

			assert.equal(speciesMod.DB_VERSION, 2);
			assert.equal(herbMod.HERBARIUM_DB_NAME, "herbarium.db");
			assert.equal(herbMod.HERBARIUM_DB_VERSION, 1);

			for (let i = 1; i <= 10; i++) {
				const res = await herbMod.pressSpecimen(sampleInput(i), false);
				assert.equal(res.ok, true);
			}
			const blocked = await herbMod.pressSpecimen(sampleInput(11), false);
			assert.deepEqual(blocked, {
				ok: false,
				reason: "limit_reached",
				limit: 10,
			});

			const repressed = await herbMod.pressSpecimen(
				sampleInput(5, { note: "SQLite update at limit" }),
				false,
			);
			assert.equal(repressed.ok, true);

			await herbMod.updateSpecimenNote("sp-5", "Edited SQLite note");
			assert.equal(
				(await herbMod.getPressedSpecimen("sp-5"))?.note,
				"Edited SQLite note",
			);

			const allowed = await herbMod.pressSpecimen(sampleInput(11), true);
			assert.equal(allowed.ok, true);
			assert.equal(await herbMod.getPressedCount(), 11);

			await herbMod.unpressSpecimen("sp-11");
			assert.equal(await herbMod.getPressedCount(), 10);

			const herbDbPath = path.join(
				ctx.fs.documentDirectory,
				"SQLite",
				"herbarium.db",
			);
			assert.equal(fs.existsSync(herbDbPath), true);
			const rawDb = new DatabaseSync(herbDbPath, { readOnly: true });
			try {
				const ver = rawDb.prepare("PRAGMA user_version;").get();
				assert.equal(ver.user_version, 1);
				const count = rawDb
					.prepare("SELECT count(*) AS count FROM herbarium;")
					.get();
				assert.equal(count.count, 10);
			} finally {
				rawDb.close();
			}
		} finally {
			ctx.cleanup();
		}
	});
});

describe("v2 generate-daily.mjs JPEG-direct encoding", () => {
	it("encodes JPEG-direct with 0xff 0xd8 magic bytes and records accurate per-model cost", async () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "daily-jpg-"));
		try {
			const img = new Jimp({ width: 8, height: 8, color: 0xff6600ff });
			const pngB64 = (await img.getBuffer("image/png")).toString("base64");

			const res = await runGenerateDaily({
				targetDate: "2026-12-20",
				targetStates: ["CA", "TX"],
				docsDir: tmp,
				warehouseDir: "",
				apiKey: "test-key",
				backoffBaseMs: 1,
				sleepImpl: async () => {},
				fetchImpl: async () =>
					new Response(
						JSON.stringify({
							candidates: [
								{
									content: {
										parts: [
											{
												inlineData: { mimeType: "image/png", data: pngB64 },
											},
											{ text: "Vivid bloom." },
										],
									},
								},
							],
						}),
						{ status: 200 },
					),
			});

			assert.equal(res.ok, 2);
			assert.equal(res.fail, 0);
			// taskIdx=0 uses flash-image (0.067), taskIdx=1 uses flash-lite-image (0.034)
			assert.ok(Math.abs(res.totalCost - (0.067 + 0.034)) < 1e-6);

			for (const state of ["CA", "TX"]) {
				const jpgPath = path.join(tmp, state, "2026-12-20.jpg");
				const pngPath = path.join(tmp, state, "2026-12-20.png");
				assert.equal(fs.existsSync(jpgPath), true);
				assert.equal(fs.existsSync(pngPath), false);
				const bytes = fs.readFileSync(jpgPath);
				assert.equal(bytes[0], 0xff);
				assert.equal(bytes[1], 0xd8);
				const sidecar = JSON.parse(
					fs.readFileSync(path.join(tmp, state, "2026-12-20.json"), "utf8"),
				);
				assert.equal(sidecar.imageExt, "jpg");
			}
		} finally {
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});
});
