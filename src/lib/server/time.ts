// Timestamps are stored as TEXT 'YYYY-MM-DD HH:MM:SS' in Pacific time, the format of the
// data carried over from the .NET app. Format explicitly so the server's time zone (UTC on Fly)
// doesn't matter.

const fmt = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'America/Los_Angeles',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
	hourCycle: 'h23'
});

/** A Date as 'YYYY-MM-DD HH:MM:SS' Pacific time. */
export function toDbTime(d: Date): string {
	const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
	return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/** Now, as 'YYYY-MM-DD HH:MM:SS' Pacific time. */
export function nowDb(): string {
	return toDbTime(new Date());
}

/** Now plus a number of minutes, as 'YYYY-MM-DD HH:MM:SS' Pacific time. */
export function fromNowDb(minutes: number): string {
	return toDbTime(new Date(Date.now() + minutes * 60_000));
}
