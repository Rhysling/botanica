// Types shared by server code and components.

export type ListedPlant = {
	plantId: number;
	genus: string;
	species: string;
	family: string | null;
	description: string;
	plantSize: string | null;
	plantType: string | null;
	plantZone: string | null;
	isNwNative: boolean;
	slug: string;
	/** Price list text, e.g. '4"-$4.00 / 6" sq-$5.00'; '' when nothing is available. */
	availability: string;
	smallPic: string;
	largePics: string[];
};

export type CalendarItem = {
	itemId: number;
	beginDate: string;
	endDate: string | null;
	/** e.g. 'Saturday September 5, 2026' (same format as the .NET app). */
	beginDateFormatted: string;
	endDateFormatted: string;
	eventTime: string;
	title: string;
	location: string;
	/** Sanitized HTML. */
	descriptionHtml: string;
	isSpecial: boolean;
};

export type LinkItem = { linkId: number; title: string; url: string; description: string };
