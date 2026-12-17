import { getDb } from './db/index.ts';
import { cleanHtml } from './sanitize.ts';
import { todayPacific } from './time.ts';
import type { CalendarItem } from '#lib/types.ts';

export type { CalendarItem };

type CalendarRow = {
	ItemId: number;
	BeginDate: string;
	EndDate: string | null;
	EventTime: string | null;
	Title: string;
	Location: string | null;
	Description: string | null;
	IsSpecial: number;
};

const dateFmt = new Intl.DateTimeFormat('en-US', {
	timeZone: 'UTC',
	weekday: 'long',
	month: 'long',
	day: 'numeric',
	year: 'numeric'
});

/** '2026-09-05 00:00:00' -> 'Saturday September 5, 2026' */
function formatDate(dbDate: string | null): string {
	const m = dbDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
	if (!m) return '';
	const p = Object.fromEntries(
		dateFmt.formatToParts(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))).map((x) => [x.type, x.value])
	);
	return `${p.weekday} ${p.month} ${p.day}, ${p.year}`;
}

function toItem(r: CalendarRow): CalendarItem {
	return {
		itemId: r.ItemId,
		beginDate: r.BeginDate,
		endDate: r.EndDate,
		beginDateFormatted: formatDate(r.BeginDate),
		endDateFormatted: formatDate(r.EndDate),
		eventTime: r.EventTime ?? '',
		title: r.Title,
		location: r.Location ?? '',
		descriptionHtml: cleanHtml(r.Description),
		isSpecial: r.IsSpecial === 1
	};
}

/** Events that start or end today or later (Pacific time), soonest first. */
export function futureEvents(): CalendarItem[] {
	const today = todayPacific();
	const rows = getDb()
		.prepare(
			`SELECT * FROM Calendar WHERE (BeginDate >= @today) OR (EndDate >= @today) ORDER BY BeginDate`
		)
		.all({ today }) as CalendarRow[];
	return rows.map(toItem);
}

/** The next upcoming event, if any. */
export function nextEvent(): CalendarItem | undefined {
	return futureEvents()[0];
}
