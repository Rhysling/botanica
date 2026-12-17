// The /plants filter and page, as kept in the URL.
//   /plants?q=acer&nwn=1&avail=1&page=2
// Defaults (full list, no text, page 1) are left out to keep URLs short.
// Also accepts the plain GET form's fields (f=1 & full=1) so filtering works without JavaScript.

export type PlantQuery = {
	text: string;
	nwNativeOnly: boolean;
	availableOnly: boolean;
	page: number;
};

export const PLANTS_PER_PAGE = 25;

export function parsePlantQuery(sp: URLSearchParams): PlantQuery {
	const fromForm = sp.get('f') === '1';
	const page = Number.parseInt(sp.get('page') ?? '1', 10);
	return {
		text: (sp.get('q') ?? '').trim().slice(0, 100),
		nwNativeOnly: sp.get('nwn') === '1',
		availableOnly: fromForm ? sp.get('full') !== '1' : sp.get('avail') === '1',
		page: Number.isFinite(page) && page > 0 ? page : 1
	};
}

export function plantsUrl(q: PlantQuery): string {
	const sp = new URLSearchParams();
	if (q.text) sp.set('q', q.text);
	if (q.nwNativeOnly) sp.set('nwn', '1');
	if (q.availableOnly) sp.set('avail', '1');
	if (q.page > 1) sp.set('page', String(q.page));
	const s = sp.toString();
	return s ? `/plants?${s}` : '/plants';
}
