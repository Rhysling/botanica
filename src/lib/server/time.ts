// Timestamps are stored as TEXT 'YYYY-MM-DD HH:MM:SS' in UTC, as the .NET app stored them
// (it ran on Azure, where DateTime.Now is UTC). They are shown in Pacific time.
// Calendar dates are plain dates ('YYYY-MM-DD 00:00:00') with no time zone.

const PACIFIC = 'America/Los_Angeles';

/** A Date as 'YYYY-MM-DD HH:MM:SS' UTC. */
export function toDbTime(d: Date): string {
	return d.toISOString().slice(0, 19).replace('T', ' ');
}

/** Now, as 'YYYY-MM-DD HH:MM:SS' UTC. */
export function nowDb(): string {
	return toDbTime(new Date());
}

/** Now plus a number of minutes, as 'YYYY-MM-DD HH:MM:SS' UTC. */
export function fromNowDb(minutes: number): string {
	return toDbTime(new Date(Date.now() + minutes * 60_000));
}

/** A stored UTC timestamp as a Date; undefined if empty or unreadable. */
export function parseDbTime(s: string | null | undefined): Date | undefined {
	if (!s) return undefined;
	const d = new Date(s.trim().replace(' ', 'T').slice(0, 19) + 'Z');
	return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Today's date in Pacific time, 'YYYY-MM-DD'. */
export function todayPacific(): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: PACIFIC }).format(new Date());
}

const shortFmt = new Intl.DateTimeFormat('en-US', {
	timeZone: PACIFIC,
	year: '2-digit',
	month: 'numeric',
	day: 'numeric',
	hour: 'numeric',
	minute: '2-digit',
	hour12: true,
	timeZoneName: 'short'
});

/**
 * A stored UTC timestamp in Pacific time, as the .NET app showed it: '9/6/26 8:58 AM PDT'.
 * Very old values (the 1900/1950 placeholders) show as 'None'.
 */
export function formatPacific(s: string | null | undefined, none = 'None'): string {
	const d = parseDbTime(s);
	if (!d || d.getUTCFullYear() < 1990) return none;
	const p = Object.fromEntries(shortFmt.formatToParts(d).map((x) => [x.type, x.value]));
	return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod} ${p.timeZoneName}`;
}
