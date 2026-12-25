import { Share } from "react-native";

export const MONTH_SHORT = [
	"JAN",
	"FEB",
	"MAR",
	"APR",
	"MAY",
	"JUN",
	"JUL",
	"AUG",
	"SEP",
	"OCT",
	"NOV",
	"DEC",
] as const;

/**
 * Add `days` to a `YYYY-MM-DD` string in the user's local calendar (anchored
 * at noon to dodge DST shifts).
 */
export function offsetDate(base: string, days: number): string {
	const d = new Date(`${base}T12:00:00`);
	d.setDate(d.getDate() + days);
	const yyyy = d.getFullYear();
	const mm = String(d.getMonth() + 1).padStart(2, "0");
	const dd = String(d.getDate()).padStart(2, "0");
	return `${yyyy}-${mm}-${dd}`;
}

export function formatDateLabel(iso: string): string {
	const [y, m, d] = iso.split("-").map(Number);
	if (!y || !m || !d || m < 1 || m > 12) return iso;
	return `${MONTH_SHORT[m - 1]} ${d} ${y}`;
}

/**
 * Formats bloom months into compact contiguous ranges, e.g.
 * `[4, 5, 6]` -> `"APR – JUN"`, `[1..12]` -> `"YEAR-ROUND"`.
 */
export function formatBloomRange(months?: number[]): string {
	if (!Array.isArray(months) || months.length === 0) return "";
	const valid = Array.from(
		new Set(months.filter((m) => Number.isInteger(m) && m >= 1 && m <= 12)),
	).sort((a, b) => a - b);
	if (valid.length === 0) return "";
	if (valid.length === 12) return "YEAR-ROUND";

	const ranges: [number, number][] = [];
	let start = valid[0];
	let end = valid[0];
	for (let i = 1; i < valid.length; i++) {
		const m = valid[i];
		if (m === end + 1) {
			end = m;
		} else {
			ranges.push([start, end]);
			start = m;
			end = m;
		}
	}
	ranges.push([start, end]);

	return ranges
		.map(([s, e]) =>
			s === e
				? MONTH_SHORT[s - 1]
				: `${MONTH_SHORT[s - 1]} – ${MONTH_SHORT[e - 1]}`,
		)
		.join(" · ");
}

export function formatRegionLabel(region?: string): string {
	if (!region || region === "default") return "YOUR AREA";
	return region.toUpperCase();
}

export function buildSpeciesKey(region: string, latin: string): string {
	return `${region.trim().toUpperCase()}:${latin.trim().toLowerCase()}`;
}

export interface ShareSpecimenInput {
	common: string;
	latin: string;
	region?: string;
	note?: string;
	blurb?: string;
	date?: string;
}

export async function shareSpecimen(input: ShareSpecimenInput): Promise<void> {
	const regionLabel = formatRegionLabel(input.region);
	const lines = [
		input.common,
		input.latin,
		input.date
			? `${regionLabel} · ${formatDateLabel(input.date)}`
			: regionLabel,
	];
	const detail = input.note?.trim() || input.blurb?.trim();
	if (detail) {
		lines.push("", detail);
	}
	lines.push("", "Specimen Sandbox");
	try {
		await Share.share({
			title: input.common,
			message: lines.join("\n"),
		});
	} catch {
		// Dismissing or cancelling native share is a quiet no-op.
	}
}
