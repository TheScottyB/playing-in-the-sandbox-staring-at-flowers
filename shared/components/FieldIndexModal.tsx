import { Image } from "expo-image";
import { useMemo, useRef, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import {
	formatBloomRange,
	formatRegionLabel,
	MONTH_SHORT,
} from "@/components/specimenUtils";
import { EYEBROW, PALETTE, TYPE } from "@/constants/brand";
import { archivePhotoEntryForLatin, todayLocalIso } from "@/lib/dailyFlower";
import {
	FREE_SEARCH_LIMIT,
	getSearchQuotaRemaining,
	incrementSearchQuotaUsed,
} from "@/lib/premium";
import {
	isSearchQueryEligible,
	MAX_QUERY_CHARS,
	type SpeciesRecord,
	searchSpeciesVector,
} from "@/lib/speciesDb";
import { modalStyles } from "@/styles/modals.styles";

export type FieldIndexFilter =
	| "all"
	| "bloom_now"
	| "spring"
	| "summer"
	| "autumn"
	| "winter"
	| "my_region";

const FILTER_OPTIONS: { id: FieldIndexFilter; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "bloom_now", label: "In Bloom Now" },
	{ id: "spring", label: "Spring" },
	{ id: "summer", label: "Summer" },
	{ id: "autumn", label: "Autumn" },
	{ id: "winter", label: "Winter" },
	{ id: "my_region", label: "My Region" },
];

const SEASON_MONTHS: Record<
	Exclude<FieldIndexFilter, "all" | "bloom_now" | "my_region">,
	number[]
> = {
	spring: [3, 4, 5],
	summer: [6, 7, 8],
	autumn: [9, 10, 11],
	winter: [12, 1, 2],
};

const SEARCH_SUGGESTIONS = [
	"poppy",
	"sunflower",
	"lupine",
	"orchid",
	"lily",
	"violet",
	"cactus",
	"yellow autumn",
];

const SPECIES_TOTAL_LABEL = "396";

interface FieldIndexModalProps {
	visible: boolean;
	isPremium: boolean;
	searchQuota: number;
	userRegion: string;
	onQuotaChange: (remaining: number) => void;
	onSelectSpecies: (
		species: SpeciesRecord,
		photoUri: string | null,
		date: string,
	) => void;
	onRequestUpgrade: () => void;
	onClose: () => void;
}

function matchesFilter(
	record: SpeciesRecord,
	filter: FieldIndexFilter,
	currentMonth: number,
	userRegion: string,
): boolean {
	if (filter === "all") return true;
	if (filter === "my_region") {
		if (!userRegion || userRegion === "default") return true;
		return record.region.toUpperCase() === userRegion.toUpperCase();
	}
	const months = record.bloomMonths ?? [];
	if (filter === "bloom_now") {
		return months.includes(currentMonth);
	}
	return months.some((m) => SEASON_MONTHS[filter].includes(m));
}

function queryForFilter(
	filter: FieldIndexFilter,
	currentMonth: number,
	userRegion: string,
): string | null {
	switch (filter) {
		case "all":
			return null;
		case "bloom_now":
			return MONTH_SHORT[currentMonth - 1].toLowerCase();
		case "spring":
			return "spring";
		case "summer":
			return "summer";
		case "autumn":
			return "autumn";
		case "winter":
			return "winter";
		case "my_region":
			return userRegion && userRegion !== "default" ? userRegion : null;
	}
}

function ResultThumbnail({ latin, region }: { latin: string; region: string }) {
	const [failed, setFailed] = useState(false);
	const entry = useMemo(
		() => archivePhotoEntryForLatin(latin, region),
		[latin, region],
	);

	if (!entry || failed) {
		return (
			<View style={styles.plateThumb}>
				<Text style={styles.plateThumbText}>PLATE</Text>
			</View>
		);
	}

	return (
		<Image
			source={{ uri: entry.imageUrl }}
			onError={() => setFailed(true)}
			style={styles.photoThumb}
			contentFit="cover"
			cachePolicy="memory-disk"
			accessibilityLabel={latin}
		/>
	);
}

/**
 * Upgraded offline Field Index powered by `species_fts` (via `searchSpeciesVector`)
 * with bloom-season and region filter chips.
 */
export function FieldIndexModal({
	visible,
	isPremium,
	searchQuota,
	userRegion,
	onQuotaChange,
	onSelectSpecies,
	onRequestUpgrade,
	onClose,
}: FieldIndexModalProps) {
	const [searchQuery, setSearchQuery] = useState("");
	const [searchResults, setSearchResults] = useState<SpeciesRecord[]>([]);
	const [searching, setSearching] = useState(false);
	const [searchHint, setSearchHint] = useState<string | null>(null);
	const [activeFilter, setActiveFilter] = useState<FieldIndexFilter>("all");
	const searchingRef = useRef(false);

	const currentMonth = new Date().getMonth() + 1;

	function resetAndClose() {
		setSearchQuery("");
		setSearchResults([]);
		setSearchHint(null);
		setActiveFilter("all");
		onClose();
	}

	function closeForUpgrade() {
		setSearchResults([]);
		setSearchHint(null);
		setActiveFilter("all");
		onClose();
	}

	async function handleSearch(overrideQuery?: string) {
		if (searchingRef.current) return;
		const trimmed = (overrideQuery ?? searchQuery)
			.trim()
			.slice(0, MAX_QUERY_CHARS);
		if (!isSearchQueryEligible(trimmed)) {
			setSearchResults([]);
			setSearchHint(
				"Enter at least 2 characters with a flower name, color, season, or region.",
			);
			return;
		}
		setSearchHint(null);
		searchingRef.current = true;
		setSearching(true);
		try {
			if (!isPremium) {
				const currentQuota = await getSearchQuotaRemaining();
				onQuotaChange(currentQuota);
				if (currentQuota <= 0) {
					closeForUpgrade();
					onRequestUpgrade();
					return;
				}
			}
			const results = await searchSpeciesVector(trimmed);
			setSearchResults(results);
			if (!isPremium) {
				const remaining = await incrementSearchQuotaUsed();
				onQuotaChange(remaining);
			}
		} catch (e) {
			console.error("Search failed:", e);
			Alert.alert("Search Error", "Unable to complete search.");
		} finally {
			searchingRef.current = false;
			setSearching(false);
		}
	}

	function handleFilterPress(filter: FieldIndexFilter) {
		setActiveFilter(filter);
		if (filter === "all" || searchResults.length > 0) return;
		const suggested = queryForFilter(filter, currentMonth, userRegion);
		if (suggested) {
			setSearchQuery(suggested);
			void handleSearch(suggested);
		}
	}

	const filteredResults = useMemo(
		() =>
			searchResults.filter((r) =>
				matchesFilter(r, activeFilter, currentMonth, userRegion),
			),
		[searchResults, activeFilter, currentMonth, userRegion],
	);

	return (
		<Modal
			visible={visible}
			animationType="fade"
			transparent
			onRequestClose={resetAndClose}
		>
			<View style={modalStyles.overlay}>
				<View style={[modalStyles.sheet, styles.sheetTall]}>
					<Text style={modalStyles.headerCentered}>Botanical Search</Text>
					{!isPremium && (
						<Text style={modalStyles.quotaText}>
							Free quota: {searchQuota} of {FREE_SEARCH_LIMIT} searches left
							today
						</Text>
					)}

					<View style={modalStyles.inputRow}>
						<TextInput
							style={modalStyles.textInput}
							placeholder="e.g. purple spring poppy or desert cactus..."
							placeholderTextColor={PALETTE.paperLow}
							value={searchQuery}
							onChangeText={(text) => {
								setSearchQuery(text);
								if (searchHint) setSearchHint(null);
							}}
							onSubmitEditing={() => void handleSearch()}
							maxLength={MAX_QUERY_CHARS}
							autoCorrect={false}
						/>
						<Pressable
							style={modalStyles.applyBtn}
							onPress={() => void handleSearch()}
							disabled={searching}
						>
							{searching ? (
								<ActivityIndicator size="small" color={PALETTE.ink} />
							) : (
								<Text style={modalStyles.applyBtnText}>Search</Text>
							)}
						</Pressable>
					</View>

					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						style={modalStyles.filterScroll}
						contentContainerStyle={modalStyles.filterRow}
					>
						{FILTER_OPTIONS.map((opt) => {
							const selected = activeFilter === opt.id;
							return (
								<Pressable
									key={opt.id}
									style={[
										modalStyles.chip,
										selected && modalStyles.chipSelected,
									]}
									onPress={() => handleFilterPress(opt.id)}
									accessibilityRole="button"
									accessibilityLabel={`Filter by ${opt.label}`}
								>
									<Text
										style={[
											modalStyles.chipText,
											selected && modalStyles.chipTextSelected,
										]}
									>
										{opt.label}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>

					{searchQuota <= 0 && !isPremium && searchResults.length === 0 ? (
						<View style={styles.limitWrap}>
							<Text style={modalStyles.noticeTitle}>Search Limit Reached</Text>
							<Text style={modalStyles.noticeDesc}>
								You have used your {FREE_SEARCH_LIMIT} free daily searches.
								Upgrade to Premium for unlimited offline botanical searches.
							</Text>
							<Pressable
								style={modalStyles.accentBtn}
								onPress={() => {
									closeForUpgrade();
									onRequestUpgrade();
								}}
							>
								<Text style={modalStyles.accentBtnText}>
									UNLOCK UNLIMITED SEARCH
								</Text>
							</Pressable>
						</View>
					) : (
						<ScrollView
							style={styles.resultsScroll}
							showsVerticalScrollIndicator={false}
							keyboardShouldPersistTaps="handled"
						>
							{searchResults.length === 0 && !searching && (
								<>
									<Text style={modalStyles.emptyText}>
										{searchHint ??
											`Search ${SPECIES_TOTAL_LABEL} native wildflowers by name, color, season, or region. Works offline.`}
									</Text>
									<Text style={modalStyles.suggestionHeader}>TRY</Text>
									<View style={modalStyles.suggestionRow}>
										{SEARCH_SUGGESTIONS.map((term) => (
											<Pressable
												key={term}
												style={modalStyles.chip}
												accessibilityRole="button"
												accessibilityLabel={`Search for ${term}`}
												onPress={() => {
													setSearchQuery(term);
													void handleSearch(term);
												}}
											>
												<Text style={modalStyles.chipText}>{term}</Text>
											</Pressable>
										))}
									</View>
								</>
							)}

							{searchResults.length > 0 && filteredResults.length === 0 && (
								<Text style={modalStyles.emptyText}>
									No matches under this filter. Select All to view all{" "}
									{searchResults.length} results.
								</Text>
							)}

							{filteredResults.map((result) => {
								const bloomRange = formatBloomRange(result.bloomMonths);
								const regionLabel = formatRegionLabel(result.region);
								return (
									<Pressable
										key={result.id}
										style={styles.resultItem}
										onPress={() => {
											const photoEntry = archivePhotoEntryForLatin(
												result.latin,
												result.region,
											);
											resetAndClose();
											onSelectSpecies(
												result,
												photoEntry?.imageUrl ?? null,
												todayLocalIso(),
											);
										}}
									>
										<ResultThumbnail
											latin={result.latin}
											region={result.region}
										/>
										<View style={styles.resultBody}>
											<Text style={modalStyles.rowTitle} numberOfLines={1}>
												{result.common}
											</Text>
											<Text style={modalStyles.rowLatin} numberOfLines={1}>
												{result.latin}
											</Text>
											<Text style={modalStyles.rowMeta} numberOfLines={1}>
												{regionLabel}
												{bloomRange ? ` · ${bloomRange}` : ""}
											</Text>
										</View>
									</Pressable>
								);
							})}

							{searchQuota <= 0 && !isPremium && searchResults.length > 0 && (
								<Pressable
									style={modalStyles.noticeBox}
									onPress={() => {
										closeForUpgrade();
										onRequestUpgrade();
									}}
								>
									<Text style={modalStyles.quotaText}>
										0 free searches left today
									</Text>
									<Text style={modalStyles.accentBtnText}>
										UNLOCK UNLIMITED SEARCH
									</Text>
								</Pressable>
							)}
						</ScrollView>
					)}

					<Pressable
						style={modalStyles.dismissBtn}
						onPress={resetAndClose}
						accessibilityRole="button"
						accessibilityLabel="Close"
					>
						<Text style={modalStyles.dismissBtnText}>Close</Text>
					</Pressable>
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	sheetTall: {
		height: "84%",
	},
	resultsScroll: {
		flex: 1,
	},
	limitWrap: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		paddingVertical: 32,
	},
	resultItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 11,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: "rgba(255,255,255,0.08)",
	},
	resultBody: {
		flex: 1,
	},
	photoThumb: {
		width: 48,
		height: 48,
		borderRadius: 8,
		backgroundColor: PALETTE.inkSoft,
	},
	plateThumb: {
		width: 48,
		height: 48,
		borderRadius: 8,
		backgroundColor: PALETTE.cream,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: PALETTE.hairlineInk,
		alignItems: "center",
		justifyContent: "center",
	},
	plateThumbText: {
		...EYEBROW.tiny,
		fontSize: 7,
		letterSpacing: 1.2,
		color: PALETTE.ink,
		fontFamily: TYPE.serif,
	},
});
