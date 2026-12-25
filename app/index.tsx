import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DevDiagnosticsModal } from "@/components/DevDiagnosticsModal";
import { FieldIndexModal } from "@/components/FieldIndexModal";
import { HerbariumSheet } from "@/components/HerbariumSheet";
import { RegionAtlasModal } from "@/components/RegionAtlasModal";
import { SpecimenCard } from "@/components/SpecimenCard";
import {
	formatDateLabel,
	formatRegionLabel,
	offsetDate,
} from "@/components/specimenUtils";
import { PALETTE } from "@/constants/brand";
import { ERROR_COPY } from "@/hooks/useDailySpecimen";
import { useHomeController } from "@/hooks/useHomeController";
import { todayLocalIso } from "@/lib/dailyFlower";
import type { PressedSpecimen } from "@/lib/herbarium";
import { setRegionOverride } from "@/lib/region";
import type { SpeciesRecord } from "@/lib/speciesDb";
import PremiumModal from "@/shared/components/PremiumModal";
import { styles } from "@/styles/home.styles";

export default function HomeScreen() {
	const router = useRouter();
	const { width: winW, height: winH } = useWindowDimensions();
	const [, setEyebrowTaps] = useState(0);
	const [searchVisible, setSearchVisible] = useState(false);
	const [herbariumVisible, setHerbariumVisible] = useState(false);

	const {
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
	} = useHomeController();

	function handleEyebrowPress() {
		if (!__DEV__) return;
		setEyebrowTaps((prev) => {
			const next = prev + 1;
			if (next >= 5) {
				setDevMenuVisible(true);
				return 0;
			}
			return next;
		});
	}

	async function applyOverride(regionCode: string | null) {
		if (!__DEV__ && !isPremium) return;
		await setRegionOverride(regionCode);
		setActiveOverride(regionCode);
		setDevMenuVisible(false);
		setAtlasModalVisible(false);
		setDayOffset(0);
		setReloadKey((k) => k + 1);
	}

	function handleOpenSearchSpecies(
		species: SpeciesRecord,
		photoUri: string | null,
		date: string,
	) {
		router.push({
			pathname: "/flower-detail",
			params: {
				imageUri: photoUri ?? "",
				source: "search",
				isPlaceholder: photoUri ? "0" : "1",
				common: species.common,
				latin: species.latin,
				blurb: species.blurb ?? "",
				bloomMonths: JSON.stringify(species.bloomMonths ?? []),
				state: species.region,
				date,
			},
		});
	}

	function handleOpenPressedSpecimen(specimen: PressedSpecimen) {
		router.push({
			pathname: "/flower-detail",
			params: {
				imageUri: specimen.imageUrl ?? "",
				source: "herbarium",
				isPlaceholder: specimen.imageUrl ? "0" : "1",
				common: specimen.common,
				latin: specimen.latin,
				blurb: specimen.note ?? "",
				state: specimen.region,
				date: specimen.observedDate,
			},
		});
	}

	const isScreenshotMode = process.env.EXPO_PUBLIC_SCREENSHOT_MODE === "true";
	const cardW = Math.min(winW - 48, 440);
	const cardH = Math.min(cardW * 1.35, winH - 220);

	const dateLabel = useMemo(() => {
		if (state.status === "ok") return formatDateLabel(state.flower.date);
		return formatDateLabel(offsetDate(todayLocalIso(), dayOffset));
	}, [state, dayOffset]);

	const eyebrowRegion =
		state.status === "ok" ? formatRegionLabel(state.flower.state) : "YOUR AREA";
	const activeUserRegion =
		activeOverride ?? (state.status === "ok" ? state.flower.state : "default");

	return (
		<View style={styles.root}>
			<StatusBar style="light" />
			<SafeAreaView style={styles.fill}>
				<View
					style={[styles.topBarRow, isScreenshotMode && { paddingRight: 80 }]}
				>
					<Pressable
						onPress={__DEV__ ? handleEyebrowPress : undefined}
						disabled={!__DEV__}
						style={styles.topBar}
					>
						<Text style={styles.eyebrow} numberOfLines={1}>
							{eyebrowRegion} · {dateLabel}
						</Text>
					</Pressable>

					<View style={styles.topActions}>
						<Pressable
							onPress={() => setHerbariumVisible(true)}
							style={styles.searchBarBtn}
							accessibilityLabel="Open Herbarium"
							accessibilityRole="button"
						>
							<Text style={styles.searchBarBtnLabel}>HERBARIUM</Text>
						</Pressable>
						<Pressable
							onPress={() => {
								setSearchVisible(true);
								void refreshSearchQuota();
							}}
							style={styles.searchBarBtn}
							accessibilityLabel="Search species"
							accessibilityRole="button"
						>
							<Text style={styles.searchBarBtnLabel}>INDEX</Text>
						</Pressable>
					</View>
				</View>

				<View style={styles.stage}>
					{state.status === "loading" && (
						<View style={[styles.placeholder, { width: cardW, height: cardH }]}>
							<ActivityIndicator size="small" color={PALETTE.paperGhost} />
							<Text style={styles.loadingLabel}>
								FINDING TODAY&apos;S BLOOM
							</Text>
						</View>
					)}

					{state.status === "error" && (
						<View style={[styles.placeholder, { width: cardW, height: cardH }]}>
							<Text style={styles.errorTitle}>
								{ERROR_COPY[state.kind].title}
							</Text>
							<Text style={styles.errorSub}>{state.message}</Text>
							<Pressable
								style={styles.primaryBtn}
								onPress={() => setReloadKey((k) => k + 1)}
							>
								<Text style={styles.primaryBtnLabel}>Try again</Text>
							</Pressable>
						</View>
					)}

					{state.status === "ok" && (
						<SpecimenCard
							flower={state.flower}
							width={cardW}
							height={cardH}
							isPressed={currentPressed}
							onTogglePress={(uri) => void handleTogglePressSpecimen(uri)}
						/>
					)}
				</View>

				<View style={styles.nav}>
					<Pressable
						style={[
							styles.navBtn,
							dayOffset <= -6 && styles.navBtnDisabled,
							isScreenshotMode && {
								borderColor: "transparent",
								backgroundColor: "transparent",
							},
						]}
						onPress={() => {
							const target = dayOffset - 1;
							if (target < -2 && !isPremium) {
								setPremiumModalVisible(true);
							} else {
								setDayOffset(Math.max(target, -6));
							}
						}}
						disabled={dayOffset <= -6}
						hitSlop={8}
					>
						<Text
							style={[
								styles.navLabel,
								isScreenshotMode && { color: "transparent" },
							]}
						>
							← Yesterday
							{!isPremium && dayOffset <= -2 && (
								<Text style={styles.navRestrictedLabel}> · Plus</Text>
							)}
						</Text>
					</Pressable>

					{dayOffset === 0 && (
						<Pressable
							style={styles.travelModeBtn}
							onPress={() => {
								if (!isPremium) {
									setPremiumModalVisible(true);
								} else {
									setAtlasModalVisible(true);
								}
							}}
							hitSlop={8}
							accessibilityRole="button"
							accessibilityLabel="Travel Mode"
						>
							<Text style={styles.travelModeLabel}>Travel Mode</Text>
							{!isPremium && <Text style={styles.travelModeDot}>·</Text>}
						</Pressable>
					)}

					{dayOffset < 0 ? (
						<Pressable
							style={[
								styles.navBtn,
								isScreenshotMode && {
									borderColor: "transparent",
									backgroundColor: "transparent",
								},
							]}
							onPress={() => setDayOffset(0)}
							hitSlop={8}
						>
							<Text
								style={[
									styles.navLabel,
									isScreenshotMode && { color: "transparent" },
								]}
							>
								Today →
							</Text>
						</Pressable>
					) : (
						<Pressable onPress={() => void handleUpdateLocation()} hitSlop={8}>
							<Text
								style={[
									styles.navSubtle,
									isScreenshotMode && { color: "transparent" },
								]}
							>
								Update location
							</Text>
						</Pressable>
					)}
				</View>
			</SafeAreaView>

			<RegionAtlasModal
				visible={atlasModalVisible && isPremium}
				activeOverride={activeOverride}
				onSelect={(code) => void applyOverride(code)}
				onClose={() => setAtlasModalVisible(false)}
			/>

			<FieldIndexModal
				visible={searchVisible}
				isPremium={isPremium}
				searchQuota={searchQuota}
				userRegion={activeUserRegion}
				onQuotaChange={setSearchQuota}
				onSelectSpecies={handleOpenSearchSpecies}
				onRequestUpgrade={() => setPremiumModalVisible(true)}
				onClose={() => setSearchVisible(false)}
			/>

			<HerbariumSheet
				visible={herbariumVisible}
				isPremium={isPremium}
				refreshToken={herbariumRefresh}
				onOpenSpecimen={handleOpenPressedSpecimen}
				onRequestUpgrade={() => setPremiumModalVisible(true)}
				onClose={() => setHerbariumVisible(false)}
			/>

			{__DEV__ && (
				<DevDiagnosticsModal
					visible={devMenuVisible}
					activeOverride={activeOverride}
					dbCount={dbCount}
					onApplyOverride={(code) => void applyOverride(code)}
					onClose={() => setDevMenuVisible(false)}
				/>
			)}

			<PremiumModal
				visible={premiumModalVisible}
				onClose={() => setPremiumModalVisible(false)}
				onSuccess={() => {
					setIsPremium(true);
					setReloadKey((k) => k + 1);
				}}
			/>
		</View>
	);
}
