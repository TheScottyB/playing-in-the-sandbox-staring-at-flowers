import { useEffect, useRef, useState } from "react";
import { offsetDate } from "@/components/specimenUtils";
import { DEFAULT_FLOWER } from "@/data/defaults";
import {
	type DailyFlower,
	FlowerFetchError,
	fetchArchiveFlower,
	fetchDailyFlower,
	getCachedDailyFlower,
	getCachedFlower,
	getDefaultFlower,
	saveCachedDailyFlower,
	todayLocalIso,
} from "@/lib/dailyFlower";
import { isPremiumUserWithVerification } from "@/lib/premium";
import { getRegion, getRegionOverride, setRegionOverride } from "@/lib/region";
import { getDailyFlowerOffline, type SpeciesRecord } from "@/lib/speciesDb";

export type DailySpecimenErrorKind = "unpublished" | "service" | "network";

export type DailySpecimenState =
	| { status: "loading" }
	| { status: "ok"; flower: DailyFlower }
	| { status: "error"; kind: DailySpecimenErrorKind; message: string };

export const ERROR_COPY: Record<
	DailySpecimenErrorKind,
	{ title: string; sub: string }
> = {
	unpublished: {
		title: "Coming soon to your area",
		sub: "No flower has been published for this date yet. It usually arrives by 4 a.m. Pacific.",
	},
	service: {
		title: "The flower service is having trouble",
		sub: "Please try again in a moment.",
	},
	network: {
		title: "Couldn't reach the flower service",
		sub: "Check your connection, then tap Try again.",
	},
};

export function offlineSpeciesToDailyFlower(
	dbFlower: SpeciesRecord,
	date: string,
): DailyFlower {
	const isCaliforniaPoppy =
		dbFlower.latin === DEFAULT_FLOWER.latin ||
		dbFlower.common === DEFAULT_FLOWER.common;
	if (isCaliforniaPoppy) {
		const fallback = getDefaultFlower(date);
		return {
			imageSource: fallback.imageSource,
			common: dbFlower.common,
			latin: dbFlower.latin,
			blurb: dbFlower.blurb || fallback.blurb,
			state: dbFlower.region,
			date,
			isDefault: true,
			isPlaceholder: false,
			bloomMonths: dbFlower.bloomMonths,
			timeOfDay: fallback.timeOfDay,
		};
	}
	return {
		imageSource: null,
		common: dbFlower.common,
		latin: dbFlower.latin,
		blurb: dbFlower.blurb,
		state: dbFlower.region,
		date,
		isDefault: true,
		isPlaceholder: true,
		bloomMonths: dbFlower.bloomMonths,
	};
}

export async function resolveOfflineFallbackFlower(
	region: string,
	date: string,
	includeCached: boolean,
): Promise<DailyFlower> {
	if (includeCached) {
		const lruCached = await getCachedDailyFlower(region, date);
		if (lruCached && lruCached.state === region && lruCached.date === date) {
			return { ...lruCached, isDefault: true };
		}
		const legacyCached = await getCachedFlower(region);
		if (
			legacyCached &&
			legacyCached.state === region &&
			legacyCached.date === date
		) {
			return { ...legacyCached, isDefault: true };
		}
	}
	// A real photograph from the published archive beats a text-only plate.
	const archived = await fetchArchiveFlower(region, date);
	if (archived) return archived;
	const dbFlower =
		(await getDailyFlowerOffline(region, date)) ??
		(region !== "default"
			? await getDailyFlowerOffline("default", date)
			: null);
	if (dbFlower) {
		return offlineSpeciesToDailyFlower(dbFlower, date);
	}
	return { ...getDefaultFlower(date), isDefault: true };
}

interface UseDailySpecimenOptions {
	dayOffset: number;
	reloadKey: number;
	online: boolean;
	onOverrideRevoked?: () => void;
}

export function useDailySpecimen({
	dayOffset,
	reloadKey,
	online,
	onOverrideRevoked,
}: UseDailySpecimenOptions) {
	const [state, setState] = useState<DailySpecimenState>({ status: "loading" });
	const loadedDateRef = useRef<string>(todayLocalIso());
	const onOverrideRevokedRef = useRef(onOverrideRevoked);
	onOverrideRevokedRef.current = onOverrideRevoked;

	// biome-ignore lint/correctness/useExhaustiveDependencies: reloadKey triggers manual refresh
	useEffect(() => {
		let cancelled = false;

		async function resolveEffectiveRegion(): Promise<string> {
			if (process.env.EXPO_PUBLIC_SCREENSHOT_MODE === "true") {
				return "CA";
			}
			if (!__DEV__) {
				const existingOverride = await getRegionOverride();
				if (existingOverride !== null) {
					const { isPremium: prem, verified } =
						await isPremiumUserWithVerification();
					if (verified && !prem) {
						await setRegionOverride(null);
						if (!cancelled) onOverrideRevokedRef.current?.();
					}
				}
			}
			return getRegion();
		}

		async function fetchAndCache(
			targetRegion: string,
			targetDate: string,
		): Promise<DailyFlower> {
			const flower = await fetchDailyFlower(targetRegion, targetDate);
			void saveCachedDailyFlower(targetRegion, targetDate, flower).catch(
				() => {},
			);
			return flower;
		}

		async function load() {
			setState({ status: "loading" });
			const today = todayLocalIso();
			loadedDateRef.current = today;
			const date = offsetDate(today, dayOffset);
			let region = "default";
			try {
				region = await resolveEffectiveRegion();
				if (cancelled) return;
				const flower = await fetchAndCache(region, date);
				if (!cancelled) setState({ status: "ok", flower });
			} catch (e) {
				if (cancelled) return;
				console.error("Flower fetch failed:", e);

				if (e instanceof FlowerFetchError && e.status === 404) {
					if (region !== "default") {
						try {
							const defaultFlower = await fetchAndCache("default", date);
							if (!cancelled) setState({ status: "ok", flower: defaultFlower });
							return;
						} catch (defaultErr) {
							if (cancelled) return;
							const includeCached = !(
								defaultErr instanceof FlowerFetchError &&
								defaultErr.status === 404
							);
							const fallback = await resolveOfflineFallbackFlower(
								region,
								date,
								includeCached,
							);
							if (!cancelled) setState({ status: "ok", flower: fallback });
							return;
						}
					}
					const fallback = await resolveOfflineFallbackFlower(
						region,
						date,
						false,
					);
					if (!cancelled) setState({ status: "ok", flower: fallback });
				} else if (!online) {
					const fallback = await resolveOfflineFallbackFlower(
						region,
						date,
						true,
					);
					if (!cancelled) setState({ status: "ok", flower: fallback });
				} else {
					await new Promise((r) => setTimeout(r, 1500));
					if (cancelled) return;
					try {
						region = await resolveEffectiveRegion();
						if (cancelled) return;
						const flower = await fetchAndCache(region, date);
						if (!cancelled) setState({ status: "ok", flower });
					} catch (retryErr) {
						if (cancelled) return;
						if (
							retryErr instanceof FlowerFetchError &&
							retryErr.status === 404 &&
							region !== "default"
						) {
							try {
								const defaultFlower = await fetchAndCache("default", date);
								if (!cancelled) {
									setState({ status: "ok", flower: defaultFlower });
								}
								return;
							} catch {
								if (cancelled) return;
							}
						}
						const is404 =
							retryErr instanceof FlowerFetchError && retryErr.status === 404;
						const fallback = await resolveOfflineFallbackFlower(
							region,
							date,
							!is404,
						);
						if (!cancelled) setState({ status: "ok", flower: fallback });
					}
				}
			}
		}

		void load();
		return () => {
			cancelled = true;
		};
	}, [dayOffset, reloadKey, online]);

	return { state, loadedDateRef };
}
