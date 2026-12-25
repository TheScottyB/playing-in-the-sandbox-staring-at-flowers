import { useMemo, useState } from "react";
import {
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { EYEBROW, PALETTE } from "@/constants/brand";
import {
	type AtlasRegion,
	getAtlasGroups,
	searchAtlasRegions,
} from "@/lib/regionAtlas";
import { modalStyles } from "@/styles/modals.styles";

interface RegionAtlasModalProps {
	visible: boolean;
	activeOverride: string | null;
	onSelect: (regionCode: string | null) => void;
	onClose: () => void;
}

/**
 * Dedicated searchable 112-region Atlas for Premium Travel Mode.
 * Strictly separated from Dev Diagnostics.
 */
export function RegionAtlasModal({
	visible,
	activeOverride,
	onSelect,
	onClose,
}: RegionAtlasModalProps) {
	const [query, setQuery] = useState("");

	const groups = useMemo(() => {
		const trimmed = query.trim();
		if (!trimmed) return getAtlasGroups();
		const matches = searchAtlasRegions(trimmed);
		const byGroup = new Map<AtlasRegion["group"], AtlasRegion[]>();
		for (const region of matches) {
			const list = byGroup.get(region.group);
			if (list) {
				list.push(region);
			} else {
				byGroup.set(region.group, [region]);
			}
		}
		return Array.from(byGroup.entries()).map(([group, regions]) => ({
			group,
			regions,
		}));
	}, [query]);

	const totalRegions = useMemo(
		() => groups.reduce((sum, g) => sum + g.regions.length, 0),
		[groups],
	);

	function handleClose() {
		setQuery("");
		onClose();
	}

	function handlePick(code: string | null) {
		setQuery("");
		onSelect(code);
	}

	return (
		<Modal
			visible={visible}
			animationType="slide"
			transparent
			onRequestClose={handleClose}
		>
			<View style={modalStyles.overlay}>
				<View style={[modalStyles.sheet, styles.sheetTall]}>
					<View style={modalStyles.headerRow}>
						<Text style={modalStyles.header}>Region Atlas</Text>
						<Text style={modalStyles.eyebrow}>{totalRegions} REGIONS</Text>
					</View>

					<Text style={modalStyles.eyebrow}>ACTIVE DESTINATION</Text>
					<View style={styles.activeRow}>
						<Text style={styles.activeText}>
							{activeOverride ? activeOverride : "My Location"}
						</Text>
						{activeOverride !== null && (
							<Pressable
								style={modalStyles.chip}
								onPress={() => handlePick(null)}
								accessibilityRole="button"
								accessibilityLabel="Return to my location"
							>
								<Text style={modalStyles.chipText}>Reset</Text>
							</Pressable>
						)}
					</View>

					<View style={modalStyles.inputRow}>
						<TextInput
							style={modalStyles.textInput}
							placeholder="Search state, country, or code..."
							placeholderTextColor={PALETTE.paperLow}
							value={query}
							onChangeText={setQuery}
							autoCapitalize="none"
							autoCorrect={false}
							clearButtonMode="while-editing"
						/>
						{query.length > 0 && (
							<Pressable
								style={modalStyles.chip}
								onPress={() => setQuery("")}
								accessibilityRole="button"
								accessibilityLabel="Clear search"
							>
								<Text style={modalStyles.chipText}>Clear</Text>
							</Pressable>
						)}
					</View>

					<ScrollView
						style={styles.scroll}
						showsVerticalScrollIndicator={false}
						keyboardShouldPersistTaps="handled"
					>
						{!query.trim() && (
							<Pressable
								style={[
									styles.regionRow,
									activeOverride === null && styles.regionRowSelected,
								]}
								onPress={() => handlePick(null)}
								accessibilityRole="button"
								accessibilityLabel="Use my location"
							>
								<View style={styles.regionMain}>
									<Text style={styles.regionName}>My Location</Text>
									<Text style={styles.regionCountry}>
										Follow device location automatically
									</Text>
								</View>
								<Text style={styles.regionCode}>AUTO</Text>
							</Pressable>
						)}

						{groups.length === 0 ? (
							<Text style={modalStyles.emptyText}>
								No regions match "{query.trim()}".
							</Text>
						) : (
							groups.map((section) => (
								<View key={section.group} style={styles.groupBlock}>
									<Text style={modalStyles.sectionTitle}>
										{section.group.toUpperCase()}
									</Text>
									{section.regions.map((region) => {
										const isSelected = activeOverride === region.code;
										return (
											<Pressable
												key={region.code}
												style={[
													styles.regionRow,
													isSelected && styles.regionRowSelected,
												]}
												onPress={() => handlePick(region.code)}
												accessibilityRole="button"
												accessibilityLabel={`${region.name}, ${region.country}`}
											>
												<View style={styles.regionMain}>
													<Text
														style={[
															styles.regionName,
															isSelected && styles.regionNameSelected,
														]}
														numberOfLines={1}
													>
														{region.name}
													</Text>
													<Text style={styles.regionCountry} numberOfLines={1}>
														{region.country} · {region.speciesCount}{" "}
														{region.speciesCount === 1 ? "species" : "species"}
													</Text>
												</View>
												<Text
													style={[
														styles.regionCode,
														isSelected && styles.regionNameSelected,
													]}
												>
													{region.code}
												</Text>
											</Pressable>
										);
									})}
								</View>
							))
						)}
					</ScrollView>

					<Pressable
						style={modalStyles.dismissBtn}
						onPress={handleClose}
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
		height: "82%",
	},
	activeRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 14,
	},
	activeText: {
		color: PALETTE.paper,
		fontSize: 15,
		fontWeight: "600",
	},
	scroll: {
		flex: 1,
	},
	groupBlock: {
		marginBottom: 6,
	},
	regionRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 11,
		paddingHorizontal: 10,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: "rgba(255,255,255,0.08)",
		borderRadius: 8,
	},
	regionRowSelected: {
		backgroundColor: "rgba(242,184,218,0.12)",
		borderBottomColor: "rgba(242,184,218,0.35)",
	},
	regionMain: {
		flex: 1,
		paddingRight: 12,
	},
	regionName: {
		color: PALETTE.paper,
		fontSize: 14,
		fontWeight: "600",
	},
	regionNameSelected: {
		color: PALETTE.accent,
	},
	regionCountry: {
		color: PALETTE.paperLow,
		fontSize: 12,
		marginTop: 2,
	},
	regionCode: {
		...EYEBROW.tiny,
		color: PALETTE.paperSoft,
	},
});
