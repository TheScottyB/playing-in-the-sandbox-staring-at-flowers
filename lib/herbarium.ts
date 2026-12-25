import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

export const FREE_HERBARIUM_LIMIT = 10;
export const HERBARIUM_DB_NAME = "herbarium.db";
export const HERBARIUM_DB_VERSION = 1;
export const HERBARIUM_STORAGE_KEY = "herbarium.specimens.v1";

export interface PressedSpecimen {
	id: number;
	speciesKey: string;
	common: string;
	latin: string;
	region: string;
	observedDate: string;
	imageUrl: string | null;
	note: string;
	pressedAt: string;
}

export type PressSpecimenInput = Omit<PressedSpecimen, "id" | "pressedAt">;

export type PressSpecimenResult =
	| { ok: true; specimen: PressedSpecimen }
	| { ok: false; reason: "limit_reached"; limit: number };

interface HerbariumRow {
	id: number;
	species_key: string;
	common: string;
	latin: string;
	region: string;
	observed_date: string;
	image_url: string | null;
	note: string;
	pressed_at: string;
}

interface HerbariumStoreState {
	nextId: number;
	items: PressedSpecimen[];
}

export const HERBARIUM_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS herbarium (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	species_key TEXT NOT NULL UNIQUE,
	common TEXT NOT NULL,
	latin TEXT NOT NULL,
	region TEXT NOT NULL,
	observed_date TEXT NOT NULL,
	image_url TEXT,
	note TEXT NOT NULL DEFAULT '',
	pressed_at TEXT NOT NULL
);
`;

let herbariumDbInstance: SQLite.SQLiteDatabase | null = null;
let herbariumInitPromise: Promise<SQLite.SQLiteDatabase | null> | null = null;

function rowToSpecimen(row: HerbariumRow): PressedSpecimen {
	return {
		id: row.id,
		speciesKey: row.species_key,
		common: row.common,
		latin: row.latin,
		region: row.region,
		observedDate: row.observed_date,
		imageUrl: row.image_url ?? null,
		note: row.note ?? "",
		pressedAt: row.pressed_at,
	};
}

function sortNewestFirst(items: PressedSpecimen[]): PressedSpecimen[] {
	return [...items].sort((a, b) => {
		if (a.pressedAt !== b.pressedAt) {
			return a.pressedAt < b.pressedAt ? 1 : -1;
		}
		return b.id - a.id;
	});
}

/**
 * Opens the dedicated `herbarium.db` SQLite database (isolated from the
 * bundled read-only `species.db` catalog so future catalog upgrades can never
 * wipe user pressed specimens). Returns null on Web or when SQLite/FileSystem
 * is unavailable, allowing callers to fall back to AsyncStorage cleanly.
 */
export async function initHerbariumDb(): Promise<SQLite.SQLiteDatabase | null> {
	if (Platform.OS === "web") return null;
	const documentDirectory = FileSystem.documentDirectory;
	if (!documentDirectory) return null;
	if (herbariumDbInstance) return herbariumDbInstance;
	if (herbariumInitPromise) return herbariumInitPromise;

	let currentPromise: Promise<SQLite.SQLiteDatabase | null> | null = null;
	currentPromise = (async () => {
		await Promise.resolve();
		try {
			if (herbariumDbInstance) return herbariumDbInstance;
			const dbDir = `${documentDirectory}SQLite`;
			const dirInfo = await FileSystem.getInfoAsync(dbDir);
			if (!dirInfo.exists) {
				await FileSystem.makeDirectoryAsync(dbDir, { intermediates: true });
			}
			const db = await SQLite.openDatabaseAsync(HERBARIUM_DB_NAME);
			await db.execAsync(HERBARIUM_TABLE_SQL);
			const verRow = await db.getFirstAsync<{ user_version: number }>(
				"PRAGMA user_version;",
			);
			if ((verRow?.user_version ?? 0) < HERBARIUM_DB_VERSION) {
				await db.execAsync(`PRAGMA user_version = ${HERBARIUM_DB_VERSION};`);
			}
			herbariumDbInstance = db;
			return db;
		} catch (err) {
			console.warn(
				"[herbarium] SQLite unavailable; falling back to AsyncStorage:",
				err,
			);
			return null;
		} finally {
			if (herbariumInitPromise === currentPromise) {
				herbariumInitPromise = null;
			}
		}
	})();

	herbariumInitPromise = currentPromise;
	return currentPromise;
}

async function readFallbackStore(): Promise<HerbariumStoreState> {
	try {
		const raw = await AsyncStorage.getItem(HERBARIUM_STORAGE_KEY);
		if (!raw) return { nextId: 1, items: [] };
		const parsed = JSON.parse(raw) as Partial<HerbariumStoreState>;
		const items = Array.isArray(parsed.items) ? parsed.items : [];
		const maxId = items.reduce(
			(max, item) =>
				typeof item.id === "number" && item.id > max ? item.id : max,
			0,
		);
		const nextId =
			typeof parsed.nextId === "number" && parsed.nextId > maxId
				? parsed.nextId
				: maxId + 1;
		return { nextId, items };
	} catch {
		return { nextId: 1, items: [] };
	}
}

async function writeFallbackStore(state: HerbariumStoreState): Promise<void> {
	await AsyncStorage.setItem(HERBARIUM_STORAGE_KEY, JSON.stringify(state));
}

export async function listPressedSpecimens(): Promise<PressedSpecimen[]> {
	const db = await initHerbariumDb();
	if (db) {
		const rows = await db.getAllAsync<HerbariumRow>(
			`SELECT id, species_key, common, latin, region, observed_date, image_url, note, pressed_at
			 FROM herbarium
			 ORDER BY pressed_at DESC, id DESC;`,
		);
		return rows.map(rowToSpecimen);
	}
	const store = await readFallbackStore();
	return sortNewestFirst(store.items);
}

export async function getPressedSpecimen(
	speciesKey: string,
): Promise<PressedSpecimen | null> {
	const db = await initHerbariumDb();
	if (db) {
		const row = await db.getFirstAsync<HerbariumRow>(
			`SELECT id, species_key, common, latin, region, observed_date, image_url, note, pressed_at
			 FROM herbarium
			 WHERE species_key = ?;`,
			[speciesKey],
		);
		return row ? rowToSpecimen(row) : null;
	}
	const store = await readFallbackStore();
	return store.items.find((item) => item.speciesKey === speciesKey) ?? null;
}

export async function isSpecimenPressed(speciesKey: string): Promise<boolean> {
	return (await getPressedSpecimen(speciesKey)) !== null;
}

export async function getPressedCount(): Promise<number> {
	const db = await initHerbariumDb();
	if (db) {
		const row = await db.getFirstAsync<{ count: number }>(
			"SELECT count(*) AS count FROM herbarium;",
		);
		return row?.count ?? 0;
	}
	const store = await readFallbackStore();
	return store.items.length;
}

export async function pressSpecimen(
	input: PressSpecimenInput,
	isPremium: boolean,
): Promise<PressSpecimenResult> {
	const pressedAt = new Date().toISOString();
	const db = await initHerbariumDb();
	if (db) {
		const existing = await db.getFirstAsync<HerbariumRow>(
			`SELECT id, species_key, common, latin, region, observed_date, image_url, note, pressed_at
			 FROM herbarium
			 WHERE species_key = ?;`,
			[input.speciesKey],
		);
		if (existing) {
			await db.runAsync(
				`UPDATE herbarium
				 SET common = ?, latin = ?, region = ?, observed_date = ?, image_url = ?, note = ?, pressed_at = ?
				 WHERE species_key = ?;`,
				[
					input.common,
					input.latin,
					input.region,
					input.observedDate,
					input.imageUrl ?? null,
					input.note,
					pressedAt,
					input.speciesKey,
				],
			);
			return {
				ok: true,
				specimen: {
					id: existing.id,
					speciesKey: input.speciesKey,
					common: input.common,
					latin: input.latin,
					region: input.region,
					observedDate: input.observedDate,
					imageUrl: input.imageUrl ?? null,
					note: input.note,
					pressedAt,
				},
			};
		}

		if (!isPremium) {
			const countRow = await db.getFirstAsync<{ count: number }>(
				"SELECT count(*) AS count FROM herbarium;",
			);
			if ((countRow?.count ?? 0) >= FREE_HERBARIUM_LIMIT) {
				return {
					ok: false,
					reason: "limit_reached",
					limit: FREE_HERBARIUM_LIMIT,
				};
			}
		}

		await db.runAsync(
			`INSERT INTO herbarium (species_key, common, latin, region, observed_date, image_url, note, pressed_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
			[
				input.speciesKey,
				input.common,
				input.latin,
				input.region,
				input.observedDate,
				input.imageUrl ?? null,
				input.note,
				pressedAt,
			],
		);
		const inserted = await db.getFirstAsync<HerbariumRow>(
			`SELECT id, species_key, common, latin, region, observed_date, image_url, note, pressed_at
			 FROM herbarium
			 WHERE species_key = ?;`,
			[input.speciesKey],
		);
		if (!inserted) {
			throw new Error(
				`Failed to read back pressed specimen "${input.speciesKey}"`,
			);
		}
		return { ok: true, specimen: rowToSpecimen(inserted) };
	}

	const store = await readFallbackStore();
	const existingIndex = store.items.findIndex(
		(item) => item.speciesKey === input.speciesKey,
	);
	if (existingIndex !== -1) {
		const updated: PressedSpecimen = {
			id: store.items[existingIndex].id,
			speciesKey: input.speciesKey,
			common: input.common,
			latin: input.latin,
			region: input.region,
			observedDate: input.observedDate,
			imageUrl: input.imageUrl ?? null,
			note: input.note,
			pressedAt,
		};
		store.items[existingIndex] = updated;
		await writeFallbackStore(store);
		return { ok: true, specimen: updated };
	}

	if (!isPremium && store.items.length >= FREE_HERBARIUM_LIMIT) {
		return {
			ok: false,
			reason: "limit_reached",
			limit: FREE_HERBARIUM_LIMIT,
		};
	}

	const specimen: PressedSpecimen = {
		id: store.nextId,
		speciesKey: input.speciesKey,
		common: input.common,
		latin: input.latin,
		region: input.region,
		observedDate: input.observedDate,
		imageUrl: input.imageUrl ?? null,
		note: input.note,
		pressedAt,
	};
	store.nextId += 1;
	store.items.push(specimen);
	await writeFallbackStore(store);
	return { ok: true, specimen };
}

export async function updateSpecimenNote(
	speciesKey: string,
	note: string,
): Promise<void> {
	const db = await initHerbariumDb();
	if (db) {
		await db.runAsync("UPDATE herbarium SET note = ? WHERE species_key = ?;", [
			note,
			speciesKey,
		]);
		return;
	}
	const store = await readFallbackStore();
	const existing = store.items.find((item) => item.speciesKey === speciesKey);
	if (!existing) return;
	existing.note = note;
	await writeFallbackStore(store);
}

export async function unpressSpecimen(speciesKey: string): Promise<void> {
	const db = await initHerbariumDb();
	if (db) {
		await db.runAsync("DELETE FROM herbarium WHERE species_key = ?;", [
			speciesKey,
		]);
		return;
	}
	const store = await readFallbackStore();
	const nextItems = store.items.filter(
		(item) => item.speciesKey !== speciesKey,
	);
	if (nextItems.length === store.items.length) return;
	store.items = nextItems;
	await writeFallbackStore(store);
}
