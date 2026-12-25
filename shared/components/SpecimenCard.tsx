import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BotanicalSpecimenPlate } from "@/components/BotanicalSpecimenPlate";
import { IridescentOverlay } from "@/components/IridescentOverlay";
import FlipCard from "@/components/ModernFlipCard";
import {
	formatBloomRange,
	formatDateLabel,
	shareSpecimen,
} from "@/components/specimenUtils";
import { PALETTE } from "@/constants/brand";
import {
	alternateImageUrlFor,
	archivePhotoEntryForLatin,
	type DailyFlower,
} from "@/lib/dailyFlower";
import { styles } from "@/styles/home.styles";

interface SpecimenCardProps {
	flower: DailyFlower;
	width: number;
	height: number;
	isPressed: boolean;
	onTogglePress: (activeImageUrl: string | null) => void;
}

/**
 * Interactive front/back specimen card with multi-stage image recovery:
 * primary URI -> alternate ext (.png <-> .jpg) -> archivePhotoEntryForLatin -> BotanicalSpecimenPlate.
 */
export function SpecimenCard({
	flower,
	width,
	height,
	isPressed,
	onTogglePress,
}: SpecimenCardProps) {
	const [fallbackImageUri, setFallbackImageUri] = useState<string | null>(null);
	const [imageLoadFailed, setImageLoadFailed] = useState(false);
	const triedUrisRef = useRef<Set<string>>(new Set());

	const extractedImageUri =
		flower.imageSource != null &&
		typeof flower.imageSource === "object" &&
		"uri" in (flower.imageSource as Record<string, unknown>)
			? (flower.imageSource as { uri: string }).uri
			: null;

	const flowerIdentity = `${flower.state}:${flower.date}:${flower.common}:${extractedImageUri ?? ""}:${Boolean(flower.isDefault)}`;

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset image error chain when specimen changes
	useEffect(() => {
		setFallbackImageUri(null);
		setImageLoadFailed(false);
		triedUrisRef.current = new Set(
			extractedImageUri ? [extractedImageUri] : [],
		);
	}, [flowerIdentity]);

	const detailImageUri = fallbackImageUri ?? extractedImageUri;
	const activeImageSource = fallbackImageUri
		? { uri: fallbackImageUri }
		: (flower.imageSource ?? null);

	function handleCardImageError() {
		const tried = triedUrisRef.current;
		const currentUri = detailImageUri;
		if (currentUri) {
			tried.add(currentUri);
			const alt = alternateImageUrlFor(currentUri);
			if (alt && !tried.has(alt)) {
				tried.add(alt);
				setFallbackImageUri(alt);
				return;
			}
		}

		const archiveEntry = archivePhotoEntryForLatin(flower.latin, flower.state);
		if (archiveEntry) {
			if (archiveEntry.imageUrl && !tried.has(archiveEntry.imageUrl)) {
				tried.add(archiveEntry.imageUrl);
				setFallbackImageUri(archiveEntry.imageUrl);
				return;
			}
			if (
				archiveEntry.alternateImageUrl &&
				!tried.has(archiveEntry.alternateImageUrl)
			) {
				tried.add(archiveEntry.alternateImageUrl);
				setFallbackImageUri(archiveEntry.alternateImageUrl);
				return;
			}
		}

		setImageLoadFailed(true);
	}

	const bloomRange = formatBloomRange(flower.bloomMonths);
	const isSpecimenPlate = activeImageSource == null || imageLoadFailed;
	const showExpandBtn =
		detailImageUri != null ||
		Boolean(flower.isPlaceholder) ||
		imageLoadFailed ||
		Boolean(flower.isDefault);

	return (
		<View style={styles.cardWrap}>
			<View style={styles.glow} />
			<FlipCard
				key={`${flower.date}:${flower.state}`}
				style={{ width, height }}
			>
				{/* Front: photograph or cream archival specimen plate */}
				<View style={styles.face}>
					{!isSpecimenPlate ? (
						<Image
							source={activeImageSource}
							onError={handleCardImageError}
							style={[StyleSheet.absoluteFill, styles.imageRadius]}
							contentFit="cover"
							cachePolicy="memory-disk"
							transition={400}
							preferHighDynamicRange
							accessibilityLabel={flower.common}
						/>
					) : (
						<BotanicalSpecimenPlate
							common={flower.common}
							latin={flower.latin}
							region={flower.state}
							bloomMonths={flower.bloomMonths}
							note={flower.blurb}
							stock="cream"
						/>
					)}
					{__DEV__ && (
						<View style={styles.sandboxBadge}>
							<Text style={styles.sandboxBadgeText}>SANDBOX</Text>
						</View>
					)}
					{flower.archivedFrom && !flower.isDefault && (
						<View
							style={[styles.fallbackBadge, showExpandBtn && { right: 56 }]}
						>
							<Text style={styles.fallbackBadgeText}>
								FROM THE ARCHIVE · {formatDateLabel(flower.archivedFrom)}
							</Text>
						</View>
					)}
					{flower.isDefault && !isSpecimenPlate && (
						<View
							style={[styles.fallbackBadge, showExpandBtn && { right: 56 }]}
						>
							<Text style={styles.fallbackBadgeText}>OFFLINE · ARCHIVE</Text>
						</View>
					)}
					{!isSpecimenPlate && (
						<>
							<IridescentOverlay subtle />
							<LinearGradient
								pointerEvents="none"
								colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.55)"]}
								style={styles.hintScrim}
							/>
							<Text style={styles.hint}>TAP TO READ</Text>
						</>
					)}

					{showExpandBtn && (
						<Link
							href={{
								pathname: "/flower-detail",
								params: {
									imageUri: imageLoadFailed ? "" : (detailImageUri ?? ""),
									source:
										flower.isPlaceholder || imageLoadFailed
											? "offline"
											: flower.isDefault
												? "default"
												: "daily",
									isPlaceholder:
										flower.isPlaceholder || imageLoadFailed ? "1" : "0",
									common: flower.common,
									latin: flower.latin,
									blurb: flower.blurb,
									bloomMonths: flower.bloomMonths
										? JSON.stringify(flower.bloomMonths)
										: "",
									timeOfDay: flower.timeOfDay ?? "",
									state: flower.state,
									date: flower.date,
								},
							}}
							asChild
						>
							<Link.Trigger withAppleZoom>
								<Pressable
									style={styles.expandBtn}
									accessibilityLabel="View full screen"
									accessibilityRole="button"
								>
									<Text style={styles.expandIcon}>↗</Text>
								</Pressable>
							</Link.Trigger>
						</Link>
					)}
				</View>

				{/* Back: serif specimen note panel */}
				<View style={styles.face}>
					<LinearGradient
						colors={[PALETTE.inkSoft, PALETTE.ink]}
						start={{ x: 0, y: 0 }}
						end={{ x: 0, y: 1 }}
						style={[styles.back, styles.imageRadius]}
					>
						<IridescentOverlay />
						<Text style={styles.backEyebrow}>SPECIES</Text>
						<Text style={styles.common} selectable>
							{flower.common}
						</Text>
						<Text style={styles.latin} selectable>
							{flower.latin}
						</Text>
						{bloomRange !== "" && (
							<Text style={styles.backBloom}>BLOOM SEASON: {bloomRange}</Text>
						)}
						<View style={styles.rule} />
						<Text style={styles.blurb} selectable>
							{flower.blurb?.trim() ||
								"Native regional specimen. Connect to fetch today's botanical photography and notes."}
						</Text>

						<View style={styles.cardActionsRow}>
							<Pressable
								style={[
									styles.cardActionBtn,
									isPressed && styles.cardActionBtnActive,
								]}
								onPress={() =>
									onTogglePress(imageLoadFailed ? null : detailImageUri)
								}
								accessibilityRole="button"
								accessibilityLabel={
									isPressed ? "Remove from Herbarium" : "Press specimen"
								}
							>
								<Text
									style={[
										styles.cardActionLabel,
										isPressed && styles.cardActionLabelActive,
									]}
								>
									{isPressed ? "PRESSED" : "PRESS"}
								</Text>
							</Pressable>

							<Pressable
								style={styles.cardActionBtn}
								onPress={() =>
									void shareSpecimen({
										common: flower.common,
										latin: flower.latin,
										region: flower.state,
										blurb: flower.blurb,
										date: flower.date,
									})
								}
								accessibilityRole="button"
								accessibilityLabel="Share specimen"
							>
								<Text style={styles.cardActionLabel}>SHARE</Text>
							</Pressable>
						</View>

						<Text style={styles.hintBack} selectable={false}>
							TAP TO FLIP BACK
						</Text>
					</LinearGradient>
				</View>
			</FlipCard>
		</View>
	);
}
