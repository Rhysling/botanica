import { getDb } from '../db/index.ts';
import { cleanHtml } from '../sanitize.ts';
import { todayPacific } from '../time.ts';

export type AdminCalendarItem = {
	itemId: number;
	/** 'YYYY-MM-DD' */
	beginDate: string;
	endDate: string;
	eventTime: string;
	title: string;
	location: string;
	/** As entered (HTML allowed). */
	description: string;
	descriptionHtml: string;
	isSpecial: boolean;
	beginDateFormatted: string;
	endDateFormatted: string;
};

type Row = {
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

function fmt(d: string): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
	const p = Object.fromEntries(dateFmt.formatToParts(new Date(d + 'T00:00:00Z')).map((x) => [x.type, x.value]));
	return `${p.weekday} ${p.month} ${p.day}, ${p.year}`;
}

function toItem(r: Row): AdminCalendarItem {
	const begin = r.BeginDate.slice(0, 10);
	const end = r.EndDate ? r.EndDate.slice(0, 10) : '';
	return {
		itemId: r.ItemId,
		beginDate: begin,
		endDate: end,
		eventTime: r.EventTime ?? '',
		title: r.Title,
		location: r.Location ?? '',
		description: r.Description ?? '',
		descriptionHtml: cleanHtml(r.Description),
		isSpecial: r.IsSpecial === 1,
		beginDateFormatted: fmt(begin),
		endDateFormatted: fmt(end)
	};
}

/** All events, newest first; with futureOnly, those starting yesterday or later. */
export function listCalendar(futureOnly: boolean): AdminCalendarItem[] {
	const db = getDb();
	const rows = futureOnly
		? (db
				.prepare(`SELECT * FROM Calendar WHERE BeginDate >= date(?, '-1 day') ORDER BY BeginDate DESC`)
				.all(todayPacific()) as Row[])
		: (db.prepare('SELECT * FROM Calendar ORDER BY BeginDate DESC').all() as Row[]);
	return rows.map(toItem);
}

export function getCalendarItem(itemId: number): AdminCalendarItem | undefined {
	const row = getDb().prepare('SELECT * FROM Calendar WHERE ItemId = ?').get(itemId) as Row | undefined;
	return row && toItem(row);
}

export type CalendarInput = {
	beginDate: string;
	endDate: string;
	eventTime: string;
	title: string;
	location: string;
	description: string;
	isSpecial: boolean;
};

function dateProblem(s: string): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'Not a valid date.';
	const d = new Date(s + 'T00:00:00Z');
	if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return 'Not a valid date.';
	if (s < '2000-01-01' || s > '2050-01-01') return 'Not a valid date.';
	return '';
}

export function readCalendarForm(form: FormData): { values: CalendarInput; errors: Record<string, string> } {
	const s = (k: string, max: number) =>
		String(form.get(k) ?? '')
			.trim()
			.slice(0, max);
	const values: CalendarInput = {
		beginDate: s('beginDate', 10),
		endDate: s('endDate', 10),
		eventTime: s('eventTime', 200),
		title: s('title', 300),
		location: s('location', 500),
		description: s('description', 10000),
		isSpecial: form.get('isSpecial') === 'on'
	};
	const errors: Record<string, string> = {};
	if (!values.beginDate) errors.beginDate = 'Required.';
	else if (dateProblem(values.beginDate)) errors.beginDate = dateProblem(values.beginDate);
	if (values.endDate) {
		if (dateProblem(values.endDate)) errors.endDate = dateProblem(values.endDate);
		else if (!errors.beginDate && values.endDate <= values.beginDate) errors.endDate = 'Must be later than first date.';
	}
	if (!values.title) errors.title = 'Required.';
	return { values, errors };
}

export function saveCalendarItem(itemId: number, v: CalendarInput): number {
	const db = getDb();
	const params = {
		begin: `${v.beginDate} 00:00:00`,
		end: v.endDate ? `${v.endDate} 00:00:00` : null,
		beginStr: v.beginDate,
		endStr: v.endDate || null,
		time: v.eventTime || null,
		title: v.title,
		location: v.location || null,
		description: v.description || null,
		special: v.isSpecial ? 1 : 0
	};
	if (itemId > 0) {
		db.prepare(
			`UPDATE Calendar SET BeginDate=@begin, EndDate=@end, BeginDateStr=@beginStr, EndDateStr=@endStr, EventTime=@time,
			 Title=@title, Location=@location, Description=@description, IsSpecial=@special WHERE ItemId=@id`
		).run({ ...params, id: itemId });
		return itemId;
	}
	const r = db
		.prepare(
			`INSERT INTO Calendar (BeginDate, EndDate, BeginDateStr, EndDateStr, EventTime, Title, Location, Description, IsSpecial)
			 VALUES (@begin, @end, @beginStr, @endStr, @time, @title, @location, @description, @special)`
		)
		.run(params);
	return Number(r.lastInsertRowid);
}
