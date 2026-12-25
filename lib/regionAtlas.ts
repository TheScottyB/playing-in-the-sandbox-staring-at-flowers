import speciesCatalog from "./data/species.json";

export type AtlasGroupName =
	| "United States"
	| "Canada"
	| "Latin America"
	| "Europe"
	| "Asia"
	| "Africa"
	| "Global";

export interface AtlasRegion {
	code: string;
	name: string;
	country: string;
	group: AtlasGroupName;
	speciesCount: number;
}

const ATLAS_GROUP_ORDER: AtlasGroupName[] = [
	"United States",
	"Canada",
	"Latin America",
	"Europe",
	"Asia",
	"Africa",
	"Global",
];

const REGION_META: Record<
	string,
	{ name: string; country: string; group: AtlasGroupName }
> = {
	// United States (50 states + DC)
	AL: { name: "Alabama", country: "United States", group: "United States" },
	AK: { name: "Alaska", country: "United States", group: "United States" },
	AZ: { name: "Arizona", country: "United States", group: "United States" },
	AR: { name: "Arkansas", country: "United States", group: "United States" },
	CA: { name: "California", country: "United States", group: "United States" },
	CO: { name: "Colorado", country: "United States", group: "United States" },
	CT: { name: "Connecticut", country: "United States", group: "United States" },
	DE: { name: "Delaware", country: "United States", group: "United States" },
	FL: { name: "Florida", country: "United States", group: "United States" },
	GA: { name: "Georgia", country: "United States", group: "United States" },
	HI: { name: "Hawaii", country: "United States", group: "United States" },
	ID: { name: "Idaho", country: "United States", group: "United States" },
	IL: { name: "Illinois", country: "United States", group: "United States" },
	IN: { name: "Indiana", country: "United States", group: "United States" },
	IA: { name: "Iowa", country: "United States", group: "United States" },
	KS: { name: "Kansas", country: "United States", group: "United States" },
	KY: { name: "Kentucky", country: "United States", group: "United States" },
	LA: { name: "Louisiana", country: "United States", group: "United States" },
	ME: { name: "Maine", country: "United States", group: "United States" },
	MD: { name: "Maryland", country: "United States", group: "United States" },
	MA: {
		name: "Massachusetts",
		country: "United States",
		group: "United States",
	},
	MI: { name: "Michigan", country: "United States", group: "United States" },
	MN: { name: "Minnesota", country: "United States", group: "United States" },
	MS: { name: "Mississippi", country: "United States", group: "United States" },
	MO: { name: "Missouri", country: "United States", group: "United States" },
	MT: { name: "Montana", country: "United States", group: "United States" },
	NE: { name: "Nebraska", country: "United States", group: "United States" },
	NV: { name: "Nevada", country: "United States", group: "United States" },
	NH: {
		name: "New Hampshire",
		country: "United States",
		group: "United States",
	},
	NJ: { name: "New Jersey", country: "United States", group: "United States" },
	NM: { name: "New Mexico", country: "United States", group: "United States" },
	NY: { name: "New York", country: "United States", group: "United States" },
	NC: {
		name: "North Carolina",
		country: "United States",
		group: "United States",
	},
	ND: {
		name: "North Dakota",
		country: "United States",
		group: "United States",
	},
	OH: { name: "Ohio", country: "United States", group: "United States" },
	OK: { name: "Oklahoma", country: "United States", group: "United States" },
	OR: { name: "Oregon", country: "United States", group: "United States" },
	PA: {
		name: "Pennsylvania",
		country: "United States",
		group: "United States",
	},
	RI: {
		name: "Rhode Island",
		country: "United States",
		group: "United States",
	},
	SC: {
		name: "South Carolina",
		country: "United States",
		group: "United States",
	},
	SD: {
		name: "South Dakota",
		country: "United States",
		group: "United States",
	},
	TN: { name: "Tennessee", country: "United States", group: "United States" },
	TX: { name: "Texas", country: "United States", group: "United States" },
	UT: { name: "Utah", country: "United States", group: "United States" },
	VT: { name: "Vermont", country: "United States", group: "United States" },
	VA: { name: "Virginia", country: "United States", group: "United States" },
	WA: { name: "Washington", country: "United States", group: "United States" },
	WV: {
		name: "West Virginia",
		country: "United States",
		group: "United States",
	},
	WI: { name: "Wisconsin", country: "United States", group: "United States" },
	WY: { name: "Wyoming", country: "United States", group: "United States" },
	DC: {
		name: "District of Columbia",
		country: "United States",
		group: "United States",
	},

	// Canada (13 provinces & territories)
	"CA-AB": { name: "Alberta", country: "Canada", group: "Canada" },
	"CA-BC": { name: "British Columbia", country: "Canada", group: "Canada" },
	"CA-MB": { name: "Manitoba", country: "Canada", group: "Canada" },
	"CA-NB": { name: "New Brunswick", country: "Canada", group: "Canada" },
	"CA-NL": {
		name: "Newfoundland & Labrador",
		country: "Canada",
		group: "Canada",
	},
	"CA-NS": { name: "Nova Scotia", country: "Canada", group: "Canada" },
	"CA-ON": { name: "Ontario", country: "Canada", group: "Canada" },
	"CA-PE": { name: "Prince Edward Island", country: "Canada", group: "Canada" },
	"CA-QC": { name: "Quebec", country: "Canada", group: "Canada" },
	"CA-SK": { name: "Saskatchewan", country: "Canada", group: "Canada" },
	"CA-NT": {
		name: "Northwest Territories",
		country: "Canada",
		group: "Canada",
	},
	"CA-NU": { name: "Nunavut", country: "Canada", group: "Canada" },
	"CA-YT": { name: "Yukon", country: "Canada", group: "Canada" },

	// Latin America (Mexico, Brazil, Central & South America)
	"MX-MEX": {
		name: "Central Mexico",
		country: "Mexico",
		group: "Latin America",
	},
	"MX-JAL": { name: "Jalisco", country: "Mexico", group: "Latin America" },
	"MX-NLE": { name: "Nuevo León", country: "Mexico", group: "Latin America" },
	"MX-OAX": { name: "Oaxaca", country: "Mexico", group: "Latin America" },
	"MX-YUC": {
		name: "Yucatán Peninsula",
		country: "Mexico",
		group: "Latin America",
	},
	"BR-SP": { name: "São Paulo", country: "Brazil", group: "Latin America" },
	"BR-AM": { name: "Amazonas", country: "Brazil", group: "Latin America" },
	"BR-BA": { name: "Bahia", country: "Brazil", group: "Latin America" },
	"BR-RS": {
		name: "Rio Grande do Sul",
		country: "Brazil",
		group: "Latin America",
	},
	GTM: { name: "Guatemala", country: "Guatemala", group: "Latin America" },
	BLZ: { name: "Belize", country: "Belize", group: "Latin America" },
	SLV: { name: "El Salvador", country: "El Salvador", group: "Latin America" },
	HND: { name: "Honduras", country: "Honduras", group: "Latin America" },
	NIC: { name: "Nicaragua", country: "Nicaragua", group: "Latin America" },
	CRI: { name: "Costa Rica", country: "Costa Rica", group: "Latin America" },
	PAN: { name: "Panama", country: "Panama", group: "Latin America" },
	COL: { name: "Colombia", country: "Colombia", group: "Latin America" },
	VEN: { name: "Venezuela", country: "Venezuela", group: "Latin America" },
	GUY: { name: "Guyana", country: "Guyana", group: "Latin America" },
	SUR: { name: "Suriname", country: "Suriname", group: "Latin America" },
	ECU: { name: "Ecuador", country: "Ecuador", group: "Latin America" },
	PER: { name: "Peru", country: "Peru", group: "Latin America" },
	BOL: { name: "Bolivia", country: "Bolivia", group: "Latin America" },
	PRY: { name: "Paraguay", country: "Paraguay", group: "Latin America" },
	CHL: { name: "Chile", country: "Chile", group: "Latin America" },
	URY: { name: "Uruguay", country: "Uruguay", group: "Latin America" },
	ARG: { name: "Argentina", country: "Argentina", group: "Latin America" },

	// Europe
	IS: { name: "Iceland", country: "Iceland", group: "Europe" },
	"RU-MOW": { name: "Moscow", country: "Russia", group: "Europe" },
	"RU-SPE": { name: "Saint Petersburg", country: "Russia", group: "Europe" },
	"RU-URA": { name: "Urals", country: "Russia", group: "Europe" },
	"EU-NORTH": {
		name: "Northern Europe",
		country: "Europe",
		group: "Europe",
	},
	"EU-WEST": {
		name: "Western Europe",
		country: "Europe",
		group: "Europe",
	},
	"EU-EAST": {
		name: "Eastern Europe",
		country: "Europe",
		group: "Europe",
	},
	"EU-SOUTH": {
		name: "Southern Europe",
		country: "Europe",
		group: "Europe",
	},

	// Asia
	"RU-SIB": { name: "Siberia", country: "Russia", group: "Asia" },
	"RU-FE": { name: "Russian Far East", country: "Russia", group: "Asia" },
	"CN-GD": { name: "Guangdong", country: "China", group: "Asia" },
	"CN-SC": { name: "Sichuan", country: "China", group: "Asia" },
	"CN-BJ": { name: "Beijing", country: "China", group: "Asia" },
	"CN-ZJ": { name: "Zhejiang", country: "China", group: "Asia" },
	"CN-XZ": { name: "Tibet (Xizang)", country: "China", group: "Asia" },

	// Africa
	"AF-NORTH": { name: "North Africa", country: "Africa", group: "Africa" },
	"AF-SOUTH": { name: "Southern Africa", country: "Africa", group: "Africa" },
	"AF-EAST": { name: "East Africa", country: "Africa", group: "Africa" },
	"AF-WEST": { name: "West Africa", country: "Africa", group: "Africa" },
	"AF-CENTRAL": { name: "Central Africa", country: "Africa", group: "Africa" },

	// Global fallback
	default: { name: "Global Default", country: "Global", group: "Global" },
};

function normalizeText(value: string): string {
	return value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.trim();
}

let cachedRegions: AtlasRegion[] | null = null;

/** Returns every region in `lib/data/species.json` (112 buckets) with human-readable labels. */
export function getAllAtlasRegions(): AtlasRegion[] {
	if (cachedRegions) return cachedRegions.slice();

	const catalog = speciesCatalog as Record<string, unknown[]>;
	const regions: AtlasRegion[] = Object.keys(catalog).map((code) => {
		const entries = catalog[code];
		const meta = REGION_META[code] ?? {
			name: code,
			country: "Global",
			group: "Global" as AtlasGroupName,
		};
		return {
			code,
			name: meta.name,
			country: meta.country,
			group: meta.group,
			speciesCount: Array.isArray(entries) ? entries.length : 0,
		};
	});

	regions.sort((a, b) => {
		const ga = ATLAS_GROUP_ORDER.indexOf(a.group);
		const gb = ATLAS_GROUP_ORDER.indexOf(b.group);
		if (ga !== gb) return ga - gb;
		if (a.country !== b.country) return a.country.localeCompare(b.country);
		return a.name.localeCompare(b.name);
	});

	cachedRegions = regions;
	return regions.slice();
}

/** Case- and diacritic-insensitive search across region code, name, country, and group. */
export function searchAtlasRegions(query: string): AtlasRegion[] {
	const needle = normalizeText(query);
	const all = getAllAtlasRegions();
	if (!needle) return all;

	return all.filter((region) => {
		const haystack = normalizeText(
			`${region.code} ${region.name} ${region.country} ${region.group}`,
		);
		return haystack.includes(needle);
	});
}

/** Returns all atlas regions grouped in canonical continent/country order. */
export function getAtlasGroups(): {
	group: AtlasRegion["group"];
	regions: AtlasRegion[];
}[] {
	const byGroup = new Map<AtlasGroupName, AtlasRegion[]>();
	for (const group of ATLAS_GROUP_ORDER) {
		byGroup.set(group, []);
	}
	for (const region of getAllAtlasRegions()) {
		byGroup.get(region.group)?.push(region);
	}
	return ATLAS_GROUP_ORDER.map((group) => ({
		group,
		regions: byGroup.get(group) ?? [],
	})).filter((entry) => entry.regions.length > 0);
}
