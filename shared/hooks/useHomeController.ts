import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking } from "react-native";
import { buildSpeciesKey } from "@/components/specimenUtils";
import { useDailySpecimen } from "@/hooks/useDailySpecimen";
import { useOnline } from "@/hooks/useOnline";
import { todayLocalIso } from "@/lib/dailyFlower";
import {
	isSpecimenPressed,
	pressSpecimen,
	unpressSpecimen,
} from "@/lib/herbarium";
import {
	FREE_SEARCH_LIMIT,
	getSearchQuotaRemaining,
	isPremiumUserWithVerification,
} from "@/lib/premium";
import { subscribeToPremiumUpdates } from "@/lib/purchases";
import {
	getRegionOverride,
	getRegionWithStatus,
	resetRegion,
	setRegionOverride,
} from "@/lib/region";
import { getSpeciesCount } from "@/lib/speciesDb";

/**
 * Coordinates HomeScreen state: daily specimen fetching, entitlement sync,
 * Travel Mode override lifecycle, Herbarium press state, and location refresh.
 */
export function useHomeController() {
	const online = useOnline();
	const [dayOffset, setDayOffset] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const [devMenuVisible, setDevMenuVisible] = useState(false);
	const [atlasModalVisible, setAtlasModalVisible] = useState(false);
	const [activeOverride, setActiveOverride] = useState<string | null>(null);
	const [dbCount, setDbCount] = useState<number | null>(null);
	const [isPremium, setIsPremium] = useState(false);
	const [searchQuota, setSearchQuota] = useState(FREE_SEARCH_LIMIT);
	const [premiumModalVisible, setPremiumModalVisible] = useState(false);
	const [herbariumRefresh, setHerbariumRefresh] = useState(0);
	const [currentPressed, setCurrentPressed] = useState(false);

	const dayOffsetRef = useRef(dayOffset);
	dayOffsetRef.current = dayOffset;

	const { state, loadedDateRef } = useDailySpecimen({
		dayOffset,
		reloadKey,
		online,
		onOverrideRevoked: () => setActiveOverride(null),
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: reloadKey triggers entitlement refresh
	useEffect(() => {
		let cancelled = false;
		async function loadPremiumData() {
			const { isPremium: prem, verified } =
				await isPremiumUserWithVerification();
			if (cancelled) return;
			setIsPremium(prem);
			if (!__DEV__ && verified && !prem) {
				setDevMenuVisible(false);
				setAtlasModalVisible(false);
				const existingOverride = await getRegionOverride();
				if (cancelled) return;
				if (existingOverride !== null) {
					await setRegionOverride(null);
					if (cancelled) return;
					setActiveOverride(null);
					setReloadKey((k) => k + 1);
				}
			}
			const quota = await getSearchQuotaRemaining();
			if (!cancelled) setSearchQuota(quota);
		}
		void loadPremiumData();

		const sub = AppState.addEventListener("change", (nextState) => {
			if (nextState === "active") {
				void loadPremiumData();
				if (
					dayOffsetRef.current === 0 &&
					todayLocalIso() !== loadedDateRef.current
				) {
					setReloadKey((k) => k + 1);
				}
			}
		});
		return () => {
			cancelled = true;
			sub.remove();
		};
	}, [reloadKey]);

	useEffect(() => {
		let cancelled = false;
		const unsubscribe = subscribeToPremiumUpdates((prem) => {
			if (cancelled) return;
			setIsPremium(prem);
			if (!__DEV__ && !prem) {
				setDevMenuVisible(false);
				setAtlasModalVisible(false);
				void (async () => {
					const existingOverride = await getRegionOverride();
					if (cancelled || existingOverride === null) return;
					await setRegionOverride(null);
					if (cancelled) return;
					setActiveOverride(null);
					setReloadKey((k) => k + 1);
				})();
			}
		});
		return () => {
			cancelled = true;
			unsubscribe();
		};
	}, []);

	useEffect(() => {
		let cancelled = false;
		async function checkDevData() {
			const over = await getRegionOverride();
			if (cancelled) return;
			if (__DEV__ || isPremium) {
				setActiveOverride(over);
			} else {
				setActiveOverride(null);
			}
			if (__DEV__ && devMenuVisible) {
				const count = await getSpeciesCount();
				if (!cancelled) setDbCount(count);
			}
		}
		void checkDevData();
		return () => {
			cancelled = true;
		};
	}, [devMenuVisible, isPremium]);

	const activeSpeciesKey =
		state.status === "ok"
			? buildSpeciesKey(state.flower.state, state.flower.latin)
			: null;

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-check pressed status on herbarium updates
	useEffect(() => {
		if (!activeSpeciesKey) {
			setCurrentPressed(false);
			return;
		}
		let cancelled = false;
		void isSpecimenPressed(activeSpeciesKey).then((pressed: boolean) => {
			if (!cancelled) setCurrentPressed(pressed);
		});
		return () => {
			cancelled = true;
		};
	}, [activeSpeciesKey, herbariumRefresh]);

	async function handleTogglePressSpecimen(activeImageUrl: string | null) {
		if (state.status !== "ok" || !activeSpeciesKey) return;
		if (currentPressed) {
			await unpressSpecimen(activeSpeciesKey);
			setCurrentPressed(false);
			setHerbariumRefresh((n) => n + 1);
			return;
		}
		const result = await pressSpecimen(
			{
				speciesKey: activeSpeciesKey,
				common: state.flower.common,
				latin: state.flower.latin,
				region: state.flower.state,
				observedDate: state.flower.date,
				imageUrl: activeImageUrl,
				note: "",
			},
			isPremium,
		);
		if (!result.ok && result.reason === "limit_reached") {
			setPremiumModalVisible(true);
			return;
		}
		setCurrentPressed(true);
		setHerbariumRefresh((n) => n + 1);
	}

	async function handleUpdateLocation() {
		const hadOverride =
			activeOverride !== null || (await getRegionOverride()) !== null;
		const prevDisplayedRegion =
			state.status === "ok" ? state.flower.state : null;
		const isLoading = state.status === "loading";
		await setRegionOverride(null);
		setActiveOverride(null);
		await resetRegion();
		const { region: nextRegion, permissionDenied } =
			await getRegionWithStatus();
		if (permissionDenied) {
			if (
				hadOverride ||
				isLoading ||
				(prevDisplayedRegion !== null && nextRegion !== prevDisplayedRegion)
			) {
				setDayOffset(0);
				setReloadKey((k) => k + 1);
			}
			Alert.alert(
				"Location access is off",
				"To show flowers native to your area, enable location access in Settings.",
				[
					{ text: "Not now", style: "cancel" },
					{ text: "Open Settings", onPress: () => Linking.openSettings() },
				],
			);
			return;
		}
		setDayOffset(0);
		setReloadKey((k) => k + 1);
	}

	async function refreshSearchQuota() {
		const quota = await getSearchQuotaRemaining();
		setSearchQuota(quota);
	}

	return {
		state,
		dayOffset,
		setDayOffset,
		setReloadKey,
		devMenuVisible,
		setDevMenuVisible,
		atlasModalVisible,
		setAtlasModalVisible,
		activeOverride,
		setActiveOverride,
		dbCount,
		isPremium,
		setIsPremium,
		searchQuota,
		setSearchQuota,
		premiumModalVisible,
		setPremiumModalVisible,
		herbariumRefresh,
		currentPressed,
		handleTogglePressSpecimen,
		handleUpdateLocation,
		refreshSearchQuota,
	};
}
