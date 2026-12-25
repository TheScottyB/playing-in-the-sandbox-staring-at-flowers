import { StyleSheet, Text, View } from "react-native";
import { EYEBROW, PALETTE, RADIUS, TYPE } from "@/constants/brand";
import {
	formatBloomRange,
	formatRegionLabel,
	MONTH_SHORT,
} from "./specimenUtils";

interface BotanicalSpecimenPlateProps {
	common: string;
	latin: string;
	region?: string;
	bloomMonths?: number[];
	note?: string;
	eyebrow?: string;
	stock?: "cream" | "ink";
	compact?: boolean;
}

/**
 * Archival typographic plate rendered whenever a species has no cached
 * photograph. Never substitutes an unrelated species photograph.
 */
export function BotanicalSpecimenPlate({
	common,
	latin,
	region,
	bloomMonths,
	note,
	eyebrow,
	stock = "cream",
	compact = false,
}: BotanicalSpecimenPlateProps) {
	const isCream = stock === "cream";
	const activeSet = new Set(
		(bloomMonths ?? []).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12),
	);
	const bloomRange = formatBloomRange(bloomMonths);
	const headerText =
		eyebrow ?? `NO PHOTO CACHED · ${formatRegionLabel(region)}`;

	return (
		<View
			style={[
				styles.plate,
				isCream ? styles.plateCream : styles.plateInk,
				compact && styles.plateCompact,
			]}
		>
			<View
				style={[
					styles.innerFrame,
					isCream ? styles.frameCream : styles.frameInk,
					compact && styles.innerFrameCompact,
				]}
			>
				<Text
					style={[
						styles.eyebrow,
						isCream ? styles.eyebrowCream : styles.eyebrowInk,
					]}
					numberOfLines={1}
				>
					{headerText}
				</Text>

				<View style={styles.titleBlock}>
					<Text
						style={[
							styles.common,
							isCream ? styles.textInk : styles.textPaper,
							compact && styles.commonCompact,
						]}
						numberOfLines={compact ? 2 : 3}
						adjustsFontSizeToFit
					>
						{common}
					</Text>
					<Text
						style={[
							styles.latin,
							isCream ? styles.latinCream : styles.latinInk,
							compact && styles.latinCompact,
						]}
						numberOfLines={2}
					>
						{latin}
					</Text>
				</View>

				<View
					style={[styles.rule, isCream ? styles.ruleCream : styles.ruleInk]}
				/>

				{!compact && note?.trim() ? (
					<Text
						style={[styles.note, isCream ? styles.noteCream : styles.noteInk]}
						numberOfLines={4}
					>
						{note.trim()}
					</Text>
				) : !compact ? (
					<Text
						style={[styles.note, isCream ? styles.noteCream : styles.noteInk]}
					>
						Regional specimen record from your offline botanical archive.
					</Text>
				) : null}

				{activeSet.size > 0 && (
					<View style={styles.bloomWrap}>
						<View style={styles.bloomHeader}>
							<Text
								style={[
									styles.bloomCaption,
									isCream ? styles.eyebrowCream : styles.eyebrowInk,
								]}
							>
								BLOOM SEASON
							</Text>
							<Text
								style={[
									styles.bloomRange,
									isCream ? styles.textInk : styles.bloomRangeInk,
								]}
							>
								{bloomRange}
							</Text>
						</View>
						<View style={styles.monthBar}>
							{MONTH_SHORT.map((label, idx) => {
								const month = idx + 1;
								const active = activeSet.has(month);
								return (
									<View key={label} style={styles.monthCol}>
										<View
											style={[
												styles.monthTick,
												active
													? isCream
														? styles.tickActiveCream
														: styles.tickActiveInk
													: isCream
														? styles.tickIdleCream
														: styles.tickIdleInk,
											]}
										/>
										{!compact && (
											<Text
												style={[
													styles.monthLetter,
													isCream
														? active
															? styles.textInk
															: styles.eyebrowCream
														: active
															? styles.textPaper
															: styles.eyebrowInk,
												]}
											>
												{label[0]}
											</Text>
										)}
									</View>
								);
							})}
						</View>
					</View>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	plate: {
		flex: 1,
		width: "100%",
		borderRadius: RADIUS.card,
		borderCurve: "continuous",
		padding: 14,
		justifyContent: "center",
	},
	plateCompact: {
		padding: 8,
		borderRadius: 12,
	},
	plateCream: {
		backgroundColor: PALETTE.cream,
	},
	plateInk: {
		backgroundColor: "#141419",
	},
	innerFrame: {
		flex: 1,
		borderWidth: StyleSheet.hairlineWidth,
		borderRadius: RADIUS.card - 6,
		padding: 20,
		justifyContent: "center",
	},
	innerFrameCompact: {
		padding: 12,
		borderRadius: 8,
	},
	frameCream: {
		borderColor: PALETTE.hairlineInk,
		backgroundColor: PALETTE.creamHi,
	},
	frameInk: {
		borderColor: PALETTE.hairline,
		backgroundColor: "rgba(255,255,255,0.02)",
	},
	eyebrow: {
		...EYEBROW.tiny,
		marginBottom: 14,
	},
	eyebrowCream: {
		color: "rgba(10,10,12,0.55)",
	},
	eyebrowInk: {
		color: PALETTE.paperLow,
	},
	titleBlock: {
		marginBottom: 4,
	},
	common: {
		fontFamily: TYPE.serif,
		fontSize: 30,
		lineHeight: 35,
		letterSpacing: 0.2,
	},
	commonCompact: {
		fontSize: 18,
		lineHeight: 22,
	},
	textInk: {
		color: PALETTE.ink,
	},
	textPaper: {
		color: PALETTE.paper,
	},
	latin: {
		fontFamily: TYPE.serif,
		fontStyle: "italic",
		fontSize: 15,
		marginTop: 6,
		letterSpacing: 0.3,
	},
	latinCompact: {
		fontSize: 12,
		marginTop: 2,
	},
	latinCream: {
		color: "rgba(10,10,12,0.68)",
	},
	latinInk: {
		color: PALETTE.paperDim,
	},
	rule: {
		height: StyleSheet.hairlineWidth,
		width: 48,
		marginVertical: 16,
	},
	ruleCream: {
		backgroundColor: PALETTE.hairlineInk,
	},
	ruleInk: {
		backgroundColor: PALETTE.hairline,
	},
	note: {
		fontFamily: TYPE.serif,
		fontSize: 14,
		lineHeight: 21,
	},
	noteCream: {
		color: "rgba(10,10,12,0.78)",
	},
	noteInk: {
		color: PALETTE.paperMid,
	},
	bloomWrap: {
		marginTop: 20,
	},
	bloomHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "baseline",
		marginBottom: 8,
	},
	bloomCaption: {
		...EYEBROW.tiny,
	},
	bloomRange: {
		...EYEBROW.tiny,
	},
	bloomRangeInk: {
		color: PALETTE.accent,
	},
	monthBar: {
		flexDirection: "row",
		gap: 4,
	},
	monthCol: {
		flex: 1,
		alignItems: "center",
		gap: 4,
	},
	monthTick: {
		width: "100%",
		height: 5,
		borderRadius: 2,
	},
	tickActiveCream: {
		backgroundColor: PALETTE.ink,
	},
	tickIdleCream: {
		backgroundColor: PALETTE.creamLo,
	},
	tickActiveInk: {
		backgroundColor: PALETTE.accent,
	},
	tickIdleInk: {
		backgroundColor: "rgba(255,255,255,0.12)",
	},
	monthLetter: {
		fontSize: 8,
		fontWeight: "600",
		letterSpacing: 0.4,
	},
});
