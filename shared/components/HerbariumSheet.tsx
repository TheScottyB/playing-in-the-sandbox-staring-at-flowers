import { Image } from "expo-image";
import { useEffect, useState } from "react";
import {
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import {
	formatDateLabel,
	formatRegionLabel,
	shareSpecimen,
} from "@/components/specimenUtils";
import { EYEBROW, PALETTE, RADIUS, TYPE } from "@/constants/brand";
import {
	FREE_HERBARIUM_LIMIT,
	listPressedSpecimens,
	type PressedSpecimen,
	unpressSpecimen,
	updateSpecimenNote,
} from "@/lib/herbarium";
import { modalStyles } from "@/styles/modals.styles";

interface HerbariumSheetProps {
	visible: boolean;
	isPremium: boolean;
	refreshToken: number;
	onOpenSpecimen: (specimen: PressedSpecimen) => void;
	onCountChange?: (count: number) => void;
	onRequestUpgrade: () => void;
	onClose: () => void;
}

/**
 * Pressed specimen journal sheet: lists saved specimens, supports inline
 * 1-line field notes, Share, unpressing, and shows the free 10-specimen limit.
 */
export function HerbariumSheet({
	visible,
	isPremium,
	refreshToken,
	onOpenSpecimen,
	onCountChange,
	onRequestUpgrade,
	onClose,
}: HerbariumSheetProps) {
	const [specimens, setSpecimens] = useState<PressedSpecimen[]>([]);
	const [editingKey, setEditingKey] = useState<string | null>(null);
	const [draftNote, setDraftNote] = useState("");
	const [loading, setLoading] = useState(false);

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload pressed list when sheet opens or token bumps
	useEffect(() => {
		if (!visible) return;
		let cancelled = false;
		async function load() {
			setLoading(true);
			try {
				const list = await listPressedSpecimens();
				if (cancelled) return;
				setSpecimens(list);
				onCountChange?.(list.length);
			} finally {
				if (!cancelled) setLoading(false);
			}
		}
		void load();
		return () => {
			cancelled = true;
		};
	}, [visible, refreshToken]);

	async function handleSaveNote(speciesKey: string) {
		const trimmed = draftNote.trim();
		await updateSpecimenNote(speciesKey, trimmed);
		setSpecimens((prev) =>
			prev.map((item) =>
				item.speciesKey === speciesKey ? { ...item, note: trimmed } : item,
			),
		);
		setEditingKey(null);
		setDraftNote("");
	}

	async function handleUnpress(speciesKey: string) {
		await unpressSpecimen(speciesKey);
		setSpecimens((prev) => {
			const next = prev.filter((item) => item.speciesKey !== speciesKey);
			onCountChange?.(next.length);
			return next;
		});
		if (editingKey === speciesKey) {
			setEditingKey(null);
			setDraftNote("");
		}
	}

	const count = specimens.length;
	const atLimit = !isPremium && count >= FREE_HERBARIUM_LIMIT;

	return (
		<Modal
			visible={visible}
			animationType="slide"
			transparent
			onRequestClose={onClose}
		>
			<View style={modalStyles.overlay}>
				<View style={[modalStyles.sheet, styles.sheetTall]}>
					<View style={modalStyles.headerRow}>
						<Text style={modalStyles.header}>Herbarium</Text>
						<Text style={modalStyles.eyebrow}>
							{isPremium
								? `${count} PRESSED`
								: `${count} OF ${FREE_HERBARIUM_LIMIT} PRESSED`}
						</Text>
					</View>

					<ScrollView
						style={styles.scroll}
						showsVerticalScrollIndicator={false}
						keyboardShouldPersistTaps="handled"
					>
						{!loading && count === 0 && (
							<Text style={modalStyles.emptyText}>
								No specimens pressed yet. Save a bloom from today's card or
								specimen detail view to keep a personal field record.
							</Text>
						)}

						{specimens.map((item) => {
							const isEditing = editingKey === item.speciesKey;
							return (
								<View key={item.speciesKey} style={styles.itemCard}>
									<View style={styles.itemTop}>
										{item.imageUrl ? (
											<Image
												source={{ uri: item.imageUrl }}
												style={styles.thumb}
												contentFit="cover"
												cachePolicy="memory-disk"
												accessibilityLabel={item.common}
											/>
										) : (
											<View style={styles.plateThumb}>
												<Text style={styles.plateThumbText}>PLATE</Text>
											</View>
										)}

										<View style={styles.itemMeta}>
											<Text style={modalStyles.rowTitle} numberOfLines={1}>
												{item.common}
											</Text>
											<Text style={modalStyles.rowLatin} numberOfLines={1}>
												{item.latin}
											</Text>
											<Text style={modalStyles.rowMeta} numberOfLines={1}>
												{formatRegionLabel(item.region)} ·{" "}
												{formatDateLabel(item.observedDate)}
											</Text>
										</View>
									</View>

									{isEditing ? (
										<View style={styles.noteEditRow}>
											<TextInput
												style={styles.noteInput}
												placeholder="Add a field note..."
												placeholderTextColor={PALETTE.paperLow}
												value={draftNote}
												onChangeText={setDraftNote}
												maxLength={140}
												onSubmitEditing={() =>
													void handleSaveNote(item.speciesKey)
												}
												autoFocus
											/>
											<Pressable
												style={styles.smallPrimaryBtn}
												onPress={() => void handleSaveNote(item.speciesKey)}
											>
												<Text style={styles.smallPrimaryLabel}>Save</Text>
											</Pressable>
											<Pressable
												style={modalStyles.chip}
												onPress={() => {
													setEditingKey(null);
													setDraftNote("");
												}}
											>
												<Text style={modalStyles.chipText}>Cancel</Text>
											</Pressable>
										</View>
									) : item.note ? (
										<Text style={styles.noteText}>{item.note}</Text>
									) : null}

									<View style={styles.actionsRow}>
										<Pressable
											style={styles.actionPill}
											onPress={() => {
												onClose();
												onOpenSpecimen(item);
											}}
										>
											<Text style={styles.actionText}>View</Text>
										</Pressable>
										<Pressable
											style={styles.actionPill}
											onPress={() => {
												setEditingKey(item.speciesKey);
												setDraftNote(item.note ?? "");
											}}
										>
											<Text style={styles.actionText}>
												{item.note ? "Edit note" : "Add note"}
											</Text>
										</Pressable>
										<Pressable
											style={styles.actionPill}
											onPress={() =>
												void shareSpecimen({
													common: item.common,
													latin: item.latin,
													region: item.region,
													note: item.note,
													date: item.observedDate,
												})
											}
										>
											<Text style={styles.actionText}>Share</Text>
										</Pressable>
										<Pressable
											style={styles.actionPill}
											onPress={() => void handleUnpress(item.speciesKey)}
										>
											<Text style={styles.removeText}>Remove</Text>
										</Pressable>
									</View>
								</View>
							);
						})}

						{atLimit && (
							<View style={modalStyles.noticeBox}>
								<Text style={modalStyles.noticeTitle}>Herbarium Full</Text>
								<Text style={modalStyles.noticeDesc}>
									Free collections hold up to {FREE_HERBARIUM_LIMIT} pressed
									specimens. Upgrade to Premium for an unlimited Herbarium.
								</Text>
								<Pressable
									style={modalStyles.accentBtn}
									onPress={() => {
										onClose();
										onRequestUpgrade();
									}}
								>
									<Text style={modalStyles.accentBtnText}>UNLOCK PREMIUM</Text>
								</Pressable>
							</View>
						)}
					</ScrollView>

					<Pressable
						style={modalStyles.dismissBtn}
						onPress={onClose}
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
	scroll: {
		flex: 1,
	},
	itemCard: {
		paddingVertical: 14,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: "rgba(255,255,255,0.1)",
	},
	itemTop: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	thumb: {
		width: 52,
		height: 52,
		borderRadius: 8,
		backgroundColor: PALETTE.inkSoft,
	},
	plateThumb: {
		width: 52,
		height: 52,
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
	itemMeta: {
		flex: 1,
	},
	noteText: {
		fontFamily: TYPE.serif,
		fontSize: 13,
		lineHeight: 19,
		color: PALETTE.paperMid,
		marginTop: 10,
	},
	noteEditRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginTop: 10,
	},
	noteInput: {
		flex: 1,
		height: 36,
		borderRadius: 8,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: PALETTE.hairline,
		backgroundColor: PALETTE.ink,
		color: PALETTE.paper,
		paddingHorizontal: 10,
		fontSize: 13,
	},
	smallPrimaryBtn: {
		height: 36,
		paddingHorizontal: 12,
		borderRadius: 8,
		backgroundColor: PALETTE.paper,
		justifyContent: "center",
		alignItems: "center",
	},
	smallPrimaryLabel: {
		color: PALETTE.ink,
		fontSize: 12,
		fontWeight: "600",
	},
	actionsRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		marginTop: 10,
	},
	actionPill: {
		paddingVertical: 5,
		paddingHorizontal: 10,
		borderRadius: RADIUS.pill,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: PALETTE.hairline,
		backgroundColor: "rgba(255,255,255,0.04)",
	},
	actionText: {
		fontSize: 11,
		color: PALETTE.paperSoft,
		letterSpacing: 0.3,
	},
	removeText: {
		fontSize: 11,
		color: PALETTE.accent,
		letterSpacing: 0.3,
	},
});
