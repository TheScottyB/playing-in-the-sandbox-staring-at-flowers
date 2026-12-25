import { StyleSheet } from "react-native";
import { EYEBROW, PALETTE, RADIUS, TYPE } from "@/constants/brand";

export const SERIF = TYPE.serif;

export const styles = StyleSheet.create({
	root: {
		flex: 1,
		backgroundColor: PALETTE.ink,
	},
	fill: {
		flex: 1,
	},
	inner: {
		flex: 1,
	},
	topRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingRight: 16,
	},
	topRight: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	spacer: {
		flex: 1,
	},
	info: {
		paddingHorizontal: 28,
		paddingBottom: 12,
	},
	eyebrow: {
		...EYEBROW.base,
		color: PALETTE.paperFaint,
		marginBottom: 10,
	},
	common: {
		fontFamily: TYPE.serif,
		fontSize: 40,
		lineHeight: 46,
		color: PALETTE.paper,
		letterSpacing: 0.2,
	},
	latin: {
		fontFamily: TYPE.serif,
		fontStyle: "italic",
		fontSize: 17,
		color: PALETTE.paperDim,
		marginTop: 4,
		letterSpacing: 0.3,
	},
	bloomSeason: {
		...EYEBROW.tiny,
		marginTop: 10,
		color: PALETTE.accent,
	},
	rule: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: PALETTE.hairline,
		marginTop: 18,
		marginBottom: 16,
		width: 56,
	},
	blurbScroll: {
		maxHeight: 190,
	},
	blurb: {
		fontSize: 16,
		lineHeight: 26,
		color: PALETTE.paperBright,
	},
	actionRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		marginTop: 16,
		marginBottom: 8,
	},
	actionBtn: {
		paddingVertical: 8,
		paddingHorizontal: 16,
		borderRadius: RADIUS.pill,
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: PALETTE.hairline,
		backgroundColor: "rgba(255,255,255,0.06)",
	},
	actionBtnActive: {
		borderColor: PALETTE.accent,
		backgroundColor: "rgba(242,184,218,0.14)",
	},
	actionLabel: {
		...EYEBROW.tiny,
		color: PALETTE.paperBright,
	},
	actionLabelActive: {
		color: PALETTE.accent,
	},
	closeBtn: {
		alignSelf: "flex-start",
		margin: 16,
		width: 34,
		height: 34,
		borderRadius: RADIUS.button,
		borderCurve: "continuous",
		backgroundColor: "rgba(10,10,12,0.48)",
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: PALETTE.hairline,
		alignItems: "center",
		justifyContent: "center",
	},
	closeIcon: {
		color: PALETTE.paperStrong,
		fontSize: 14,
		fontWeight: "600",
	},
	specimenBadge: {
		paddingVertical: 6,
		paddingHorizontal: 10,
		borderRadius: RADIUS.pill,
		backgroundColor: "rgba(10,10,12,0.58)",
		borderWidth: StyleSheet.hairlineWidth,
		borderColor: "rgba(242, 184, 218, 0.35)",
	},
	specimenBadgeText: {
		...EYEBROW.tiny,
		color: PALETTE.accent,
	},
	plateCenterWrap: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 28,
		paddingTop: 4,
		paddingBottom: 8,
	},
});
