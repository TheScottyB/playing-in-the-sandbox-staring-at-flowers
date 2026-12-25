import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	type ImageSourcePropType,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BotanicalSpecimenPlate } from "@/components/BotanicalSpecimenPlate";
import {
	buildSpeciesKey,
	formatBloomRange,
	formatDateLabel,
	formatRegionLabel,
	shareSpecimen,
} from "@/components/specimenUtils";
import { DEFAULT_FLOWER, pickVariant } from "@/data/defaults";
import {
	alternateImageUrlFor,
	archivePhotoEntryForLatin,
	todayLocalIso,
} from "@/lib/dailyFlower";
import {
	isSpecimenPressed,
	pressSpecimen,
	unpressSpecimen,
} from "@/lib/herbarium";
import { isPremiumUser } from "@/lib/premium";
import PremiumModal from "@/shared/components/PremiumModal";
import { PALETTE } from "@/shared/constants/brand";
import { styles } from "@/styles/flower-detail.styles";

function parseBloomMonthsParam(raw?: string): number[] {
	if (!raw) return [];
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

function pickPoppyVariant(timeOfDay?: string): ImageSourcePropType {
	if (timeOfDay) {
		const found = DEFAULT_FLOWER.variants.find((v) => v.time === timeOfDay);
		if (found) return found.image;
	}
	return pickVariant().image;
}

export default function FlowerDetailScreen() {
	const router = useRouter();
	const {
		imageUri,
		source,
		isPlaceholder,
		bloomMonths: bloomMonthsParam,
		timeOfDay,
		common,
		latin,
		blurb,
		state: flowerState,
		date,
	} = useLocalSearchParams<{
		imageUri?: string;
		source?: string;
		isPlaceholder?: string;
		bloomMonths?: string;
		timeOfDay?: string;
		common?: string;
		latin?: string;
		blurb?: string;
		state?: string;
		date?: string;
	}>();

	const [activeUri, setActiveUri] = useState<string>(imageUri ?? "");
	const [imageFailed, setImageFailed] = useState(false);
	const triedUrisRef = useRef<Set<string>>(new Set(imageUri ? [imageUri] : []));
	const [pressed, setPressed] = useState(false);
	const [premiumModalVisible, setPremiumModalVisible] = useState(false);

	useEffect(() => {
		setActiveUri(imageUri ?? "");
		setImageFailed(false);
		triedUrisRef.current = new Set(imageUri ? [imageUri] : []);
	}, [imageUri]);

	const regionLabel =
		!flowerState || flowerState === "default"
			? "YOUR AREA"
			: formatRegionLabel(flowerState);
	const speciesKey =
		latin && flowerState ? buildSpeciesKey(flowerState, latin) : null;

	useEffect(() => {
		if (!speciesKey) {
			setPressed(false);
			return;
		}
		let cancelled = false;
		void isSpecimenPressed(speciesKey).then((val) => {
			if (!cancelled) setPressed(val);
		});
		return () => {
			cancelled = true;
		};
	}, [speciesKey]);

	const parsedBloomMonths = useMemo(
		() => parseBloomMonthsParam(bloomMonthsParam),
		[bloomMonthsParam],
	);
	const bloomSeasonLabel = useMemo(
		() => formatBloomRange(parsedBloomMonths),
		[parsedBloomMonths],
	);

	const isCaliforniaPoppy =
		latin === DEFAULT_FLOWER.latin || common === DEFAULT_FLOWER.common;

	const showRemoteImage = Boolean(activeUri) && !imageFailed;
	const showPoppyFallbackImage =
		!showRemoteImage && isCaliforniaPoppy && isPlaceholder !== "1";
	const isSpecimenPlaceholder = !showRemoteImage && !showPoppyFallbackImage;

	function handleClose() {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/");
		}
	}

	function handleImageError() {
		const tried = triedUrisRef.current;
		if (activeUri) {
			tried.add(activeUri);
			const alt = alternateImageUrlFor(activeUri);
			if (alt && !tried.has(alt)) {
				tried.add(alt);
				setActiveUri(alt);
				return;
			}
		}
		if (latin) {
			const entry = archivePhotoEntryForLatin(latin, flowerState);
			if (entry) {
				if (entry.imageUrl && !tried.has(entry.imageUrl)) {
					tried.add(entry.imageUrl);
					setActiveUri(entry.imageUrl);
					return;
				}
				if (entry.alternateImageUrl && !tried.has(entry.alternateImageUrl)) {
					tried.add(entry.alternateImageUrl);
					setActiveUri(entry.alternateImageUrl);
					return;
				}
			}
		}
		setImageFailed(true);
	}

	async function handleTogglePress() {
		if (!speciesKey || !common || !latin || !flowerState) return;
		if (pressed) {
			await unpressSpecimen(speciesKey);
			setPressed(false);
			return;
		}
		const prem = await isPremiumUser();
		const res = await pressSpecimen(
			{
				speciesKey,
				common,
				latin,
				region: flowerState,
				observedDate: date ?? todayLocalIso(),
				imageUrl: showRemoteImage ? activeUri : null,
				note: "",
			},
			prem,
		);
		if (!res.ok && res.reason === "limit_reached") {
			setPremiumModalVisible(true);
			return;
		}
		setPressed(true);
	}

	const eyebrowText =
		source === "search"
			? `${regionLabel} · SPECIMEN RECORD`
			: source === "herbarium"
				? `${regionLabel} · HERBARIUM · ${formatDateLabel(date ?? "")}`
				: `${regionLabel} · ${formatDateLabel(date ?? "")}`;

	const displayBlurb = blurb?.trim()
		? blurb
		: isCaliforniaPoppy
			? DEFAULT_FLOWER.blurb
			: "Botanical photography is not cached for this specimen. Daily regional photography is fetched automatically when published for your area.";

	return (
		<View style={styles.root}>
			<Stack.Screen options={{ headerShown: false }} />

			{showRemoteImage ? (
				<Image
					source={{ uri: activeUri }}
					onError={handleImageError}
					style={StyleSheet.absoluteFill}
					contentFit="cover"
					cachePolicy="memory-disk"
					preferHighDynamicRange
					accessibilityLabel={common ?? "Botanical flower"}
				/>
			) : showPoppyFallbackImage ? (
				<Image
					source={pickPoppyVariant(timeOfDay)}
					style={StyleSheet.absoluteFill}
					contentFit="cover"
					cachePolicy="memory-disk"
					preferHighDynamicRange
					accessibilityLabel={common ?? DEFAULT_FLOWER.common}
				/>
			) : (
				<View style={StyleSheet.absoluteFill}>
					<LinearGradient
						colors={["#1a1a22", "#0d0d11", PALETTE.ink]}
						start={{ x: 0, y: 0 }}
						end={{ x: 0, y: 1 }}
						style={StyleSheet.absoluteFill}
					/>
				</View>
			)}

			{!isSpecimenPlaceholder && (
				<LinearGradient
					colors={[
						"rgba(0,0,0,0)",
						"rgba(0,0,0,0)",
						"rgba(0,0,0,0.65)",
						"rgba(0,0,0,0.97)",
					]}
					locations={[0, 0.38, 0.62, 1]}
					style={StyleSheet.absoluteFill}
					pointerEvents="none"
				/>
			)}

			<SafeAreaView
				style={styles.fill}
				edges={["bottom", "left", "right", "top"]}
			>
				<View style={styles.inner}>
					<View style={styles.topRow}>
						<Pressable
							style={styles.closeBtn}
							onPress={handleClose}
							accessibilityLabel="Close"
							accessibilityRole="button"
							hitSlop={12}
						>
							<Text style={styles.closeIcon}>✕</Text>
						</Pressable>

						{isSpecimenPlaceholder && (
							<View style={styles.specimenBadge}>
								<Text style={styles.specimenBadgeText}>
									NO PHOTO CACHED · SPECIMEN
								</Text>
							</View>
						)}
					</View>

					{isSpecimenPlaceholder ? (
						<View style={styles.plateCenterWrap}>
							<BotanicalSpecimenPlate
								common={common ?? "Unknown Specimen"}
								latin={latin ?? ""}
								region={flowerState}
								bloomMonths={parsedBloomMonths}
								note={displayBlurb}
								stock="cream"
								eyebrow={eyebrowText}
							/>
						</View>
					) : (
						<View style={styles.spacer} />
					)}

					<View style={styles.info}>
						{!isSpecimenPlaceholder && (
							<>
								<Text style={styles.eyebrow}>{eyebrowText}</Text>
								<Text
									style={styles.common}
									numberOfLines={2}
									adjustsFontSizeToFit
									selectable
								>
									{common}
								</Text>
								<Text style={styles.latin} selectable>
									{latin}
								</Text>
								{bloomSeasonLabel !== "" && (
									<Text style={styles.bloomSeason}>
										BLOOM SEASON: {bloomSeasonLabel}
									</Text>
								)}
								<View style={styles.rule} />
								<ScrollView
									showsVerticalScrollIndicator={false}
									bounces
									style={styles.blurbScroll}
								>
									<Text style={styles.blurb} selectable>
										{displayBlurb}
									</Text>
									<View style={{ height: 12 }} />
								</ScrollView>
							</>
						)}

						<View style={styles.actionRow}>
							{speciesKey && (
								<Pressable
									style={[styles.actionBtn, pressed && styles.actionBtnActive]}
									onPress={() => void handleTogglePress()}
									accessibilityRole="button"
									accessibilityLabel={
										pressed ? "Remove from Herbarium" : "Press specimen"
									}
								>
									<Text
										style={[
											styles.actionLabel,
											pressed && styles.actionLabelActive,
										]}
									>
										{pressed ? "PRESSED" : "PRESS"}
									</Text>
								</Pressable>
							)}
							<Pressable
								style={styles.actionBtn}
								onPress={() =>
									void shareSpecimen({
										common: common ?? "Botanical Specimen",
										latin: latin ?? "",
										region: flowerState,
										blurb: displayBlurb,
										date,
									})
								}
								accessibilityRole="button"
								accessibilityLabel="Share specimen"
							>
								<Text style={styles.actionLabel}>SHARE</Text>
							</Pressable>
						</View>
					</View>
				</View>
			</SafeAreaView>

			<PremiumModal
				visible={premiumModalVisible}
				onClose={() => setPremiumModalVisible(false)}
				onSuccess={() => {
					setPremiumModalVisible(false);
				}}
			/>
		</View>
	);
}
