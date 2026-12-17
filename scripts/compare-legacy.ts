// Phase 7 side-by-side check: compares what the old .NET API returns with what the new
// server code returns, on the same production data. Deleted with legacy/ in phase 9.
//
//   node scripts/compare-legacy.ts --api http://localhost:5099 --token-file token.txt
//
// Run the old back end on a copy of the legacy database (with fix-views-2026-12-17.sql
// applied), sign in there as an admin, and save the "Bearer ..." token to the file.
// DATA_DIR (and PICS_DIR) must point at a copy of the migrated database. Read-only on both sides.
import fs from 'node:fs';
import { createServer } from 'vite';

const arg = (name: string) => {
	const i = process.argv.indexOf(name);
	return i > 0 ? process.argv[i + 1] : undefined;
};
const api = (arg('--api') ?? 'http://localhost:5099').replace(/\/+$/, '');
const tokenFile = arg('--token-file');
const token = tokenFile ? fs.readFileSync(tokenFile, 'utf8').trim() : '';
/** Old-API user ids left out of the user comparison (e.g. the admin made to sign in). */
const skipUsers = new Set((arg('--skip-users') ?? '').split(',').filter(Boolean).map(Number));

type Obj = Record<string, unknown>;
let failures = 0;

async function old<T = Obj[]>(path: string): Promise<T> {
	const res = await fetch(api + '/api/' + path, { headers: token ? { Authorization: token } : {} });
	if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
	const text = await res.text();
	return (text ? JSON.parse(text) : null) as T;
}

/** Legacy ISO time ('2026-09-05T19:34:08.2025301') as stored in the new database. */
const rawTime = (v: unknown) => (typeof v === 'string' ? v.replace('T', ' ').slice(0, 19) : v);
const s = (v: unknown) => (v ?? '') as string;

type Field<O, N> = [label: string, oldValue: (o: O) => unknown, newValue: (n: N) => unknown];

function compare<O extends Obj, N>(
	name: string,
	oldRows: O[],
	newRows: N[],
	oldKey: (o: O) => string | number,
	newKey: (n: N) => string | number,
	fields: Field<O, N>[],
	opts: { order?: boolean } = {}
) {
	const problems: string[] = [];
	const newBy = new Map(newRows.map((n) => [newKey(n), n]));
	const oldBy = new Map(oldRows.map((o) => [oldKey(o), o]));
	const missing = [...oldBy.keys()].filter((k) => !newBy.has(k));
	const extra = [...newBy.keys()].filter((k) => !oldBy.has(k));
	if (missing.length) problems.push(`only in old: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? ` (+${missing.length - 10})` : ''}`);
	if (extra.length) problems.push(`only in new: ${extra.slice(0, 10).join(', ')}${extra.length > 10 ? ` (+${extra.length - 10})` : ''}`);

	for (const [label, ov, nv] of fields) {
		const diffs: string[] = [];
		for (const [k, o] of oldBy) {
			const n = newBy.get(k);
			if (n === undefined) continue;
			const a = JSON.stringify(ov(o));
			const b = JSON.stringify(nv(n));
			if (a !== b) diffs.push(`${k}: old ${a?.slice(0, 80)} | new ${b?.slice(0, 80)}`);
		}
		if (diffs.length) problems.push(`${label} differs for ${diffs.length}:\n      ${diffs.slice(0, 5).join('\n      ')}`);
	}

	if (opts.order) {
		const common = new Set([...oldBy.keys()].filter((k) => newBy.has(k)));
		const a = oldRows.map(oldKey).filter((k) => common.has(k));
		const b = newRows.map(newKey).filter((k) => common.has(k));
		const at = a.findIndex((k, i) => k !== b[i]);
		if (at >= 0) problems.push(`order differs from position ${at}: old ${a.slice(at, at + 3).join(',')} | new ${b.slice(at, at + 3).join(',')}`);
	}

	const head = `${problems.length ? 'DIFF' : 'same'}  ${name}: old ${oldRows.length}, new ${newRows.length}`;
	console.log(head + (problems.length ? '\n    ' + problems.join('\n    ') : ''));
	if (problems.length) failures++;
}

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
	const load = (p: string) => vite.ssrLoadModule(p);
	const plants = await load('/src/lib/server/plants.ts');
	const calendar = await load('/src/lib/server/calendar.ts');
	const links = await load('/src/lib/server/links.ts');
	const shop = await load('/src/lib/server/shopping-list.ts');
	const time = await load('/src/lib/server/time.ts');
	const { picPaths } = await load('/src/lib/plants.ts');
	const aPlants = await load('/src/lib/server/admin/plants.ts');
	const aPrices = await load('/src/lib/server/admin/prices.ts');
	const aCal = await load('/src/lib/server/admin/calendar.ts');
	const aLinks = await load('/src/lib/server/admin/links.ts');
	const aLists = await load('/src/lib/server/admin/shopping-lists.ts');
	const aUsers = await load('/src/lib/server/admin/users.ts');
	const aCards = await load('/src/lib/server/admin/color-cards.ts');
	const aPics = await load('/src/lib/server/admin/pictures.ts');

	// ---- Public pages ----
	// Deliberate change: the old view sorted names case-sensitively ("Dierama Pulcherrimum"
	// before "Dierama igneum"); the new app ignores case. Compare against the old list in that order.
	const nameKey = (o: Obj) => `${s(o.genus).toLowerCase()}\u0000${s(o.species).toLowerCase()}`;
	const oldListed = (await old('ListedPlants')).sort((a, b) => (nameKey(a) < nameKey(b) ? -1 : nameKey(a) > nameKey(b) ? 1 : 0));
	const newListed = plants.findListedPlants({ text: '', nwNativeOnly: false, availableOnly: false }, 1, 100000).plants;
	const listedFields: Field<Obj, Obj>[] = [
		...['genus', 'species', 'family', 'plantSize', 'plantType', 'plantZone', 'isNwNative', 'slug', 'availability'].map(
			(f) => [f, (o: Obj) => o[f], (n: Obj) => n[f]] as Field<Obj, Obj>
		),
		['description', (o) => s(o.description).trim(), (n) => n.description],
		['pictures', (o) => picPaths(o.plantId, o.pics), (n) => ({ small: n.smallPic, large: n.largePics })]
	];
	compare('listed plants', oldListed, newListed, (o) => o.plantId as number, (n: Obj) => n.plantId as number, listedFields, { order: true });

	const bySlug: Obj[] = [];
	const newBySlug: Obj[] = [];
	for (const o of oldListed) {
		bySlug.push(await old<Obj>(`ListedPlants/FindBySlug?slug=${encodeURIComponent(s(o.slug))}`));
		const n = plants.findListedPlantBySlug(s(o.slug));
		if (n) newBySlug.push(n);
	}
	// The old FindBySlug returns the Plants row, without availability (its plant page took that
	// from the list, compared above).
	compare('plant pages by slug', bySlug, newBySlug, (o) => o.plantId as number, (n: Obj) => n.plantId as number,
		listedFields.filter(([l]) => l !== 'availability'));

	const oldFeatured = await old<Obj | null>('ListedPlants/GetFeaturedPlant');
	const newFeatured = plants.featuredPlant();
	compare('featured plant', oldFeatured ? [oldFeatured] : [], newFeatured ? [newFeatured] : [], (o) => o.plantId as number, (n: Obj) => n.plantId as number, []);

	const calFields: Field<Obj, Obj>[] = [
		['beginDate', (o) => rawTime(o.beginDate), (n) => n.beginDate],
		['endDate', (o) => rawTime(o.endDate) ?? null, (n) => n.endDate],
		['beginDateFormatted', (o) => o.beginDateFormatted, (n) => n.beginDateFormatted],
		['endDateFormatted', (o) => o.endDateFormatted, (n) => n.endDateFormatted],
		['eventTime', (o) => s(o.eventTime), (n) => n.eventTime],
		['title', (o) => o.title, (n) => n.title],
		['location', (o) => s(o.location), (n) => n.location],
		['isSpecial', (o) => o.isSpecial, (n) => n.isSpecial]
	];
	const oldFuture = await old('Calendar/GetAllFuture');
	compare('calendar, upcoming', oldFuture, calendar.futureEvents(), (o) => o.itemId as number, (n: Obj) => n.itemId as number, calFields, { order: true });
	const oldNext = await old<Obj | null>('Calendar/GetNext');
	const newNext = calendar.nextEvent();
	compare('calendar, next event', oldNext ? [oldNext] : [], newNext ? [newNext] : [], (o) => o.itemId as number, (n: Obj) => n.itemId as number, []);

	const linkFields: Field<Obj, Obj>[] = ['title', 'url', 'description'].map((f) => [f, (o: Obj) => s(o[f]), (n: Obj) => s(n[f])] as Field<Obj, Obj>);
	compare('links', await old('Links/GetAll'), links.publicLinks(), (o) => o.linkId as number, (n: Obj) => n.linkId as number, linkFields, { order: true });

	// ---- Admin pages ----
	compare('admin: links with deleted', await old('Links/GetAll?includeDeleted=true'), aLinks.listLinks(true),
		(o) => o.linkId as number, (n: Obj) => n.linkId as number,
		[...linkFields, ['sortOrder', (o) => o.sortOrder, (n) => n.sortOrder], ['isDeleted', (o) => o.isDeleted, (n) => n.isDeleted]]);

	compare('admin: calendar, all', await old('Calendar/GetAll'), aCal.listCalendar(false), (o) => o.itemId as number, (n: Obj) => n.itemId as number, [
		['beginDate', (o) => s(o.beginDate).slice(0, 10), (n) => n.beginDate],
		['endDate', (o) => s(o.endDate).slice(0, 10), (n) => n.endDate],
		['description', (o) => s(o.description), (n) => n.description],
		...calFields.filter(([l]) => !l.endsWith('Date'))
	]);

	const oldAdminPlants = (await old('admin/Plants')) as Obj[];
	const newAdminPlants = aPlants.findPlantsForAdmin(
		{ type: 'genus', text: '', flag: '', listedOnly: false, nwNativeOnly: false, recentFirst: false, page: 1 }, 100000).plants;
	compare('admin: plants (not deleted)', oldAdminPlants.filter((o) => !o.isDeleted), newAdminPlants,
		(o) => o.plantId as number, (n: Obj) => n.plantId as number, [
			...['genus', 'species', 'isNwNative', 'isListed', 'isFeatured', 'slug'].map((f) => [f, (o: Obj) => o[f], (n: Obj) => n[f]] as Field<Obj, Obj>),
			...['family', 'description', 'notes', 'plantSize', 'plantType', 'plantZone', 'pictureLocation', 'flag'].map(
				(f) => [f, (o: Obj) => s(o[f]), (n: Obj) => n[f]] as Field<Obj, Obj>),
			['lastUpdate', (o) => time.formatPacific(rawTime(o.lastUpdate)), (n) => n.lastUpdateFormatted],
			['pictures', (o) => { const p = picPaths(o.plantId, o.pics); return [p.small, p.large.length]; }, (n) => [n.smallPic, n.bigPicCount]]
		]);

	compare('admin: flag summaries (Color Cards)', await old('admin/Plants/FlagSummaries'), aCards.flagSummaries(),
		(o) => s(o.flag), (n: Obj) => s(n.flag), [
			['plantCount', (o) => o.plantCount, (n) => n.plantCount],
			['lastUpdate', (o) => rawTime(o.lastUpdate), (n) => n.lastUpdate]
		], { order: true });

	const oldSummary = await old('admin/PlantPriceSummary/GetSummary');
	const newSummary = aPrices.findPriceSummaries({ text: '', pricedOnly: false, availableOnly: false, page: 1 }, 100000).items;
	compare('admin: price summaries', oldSummary, newSummary, (o) => o.plantId as number, (n: Obj) => n.plantId as number,
		['genus', 'species', 'available', 'notAvailable'].map((f) => [f, (o: Obj) => s(o[f]), (n: Obj) => s(n[f])] as Field<Obj, Obj>));

	const oldCells: Obj[] = [];
	const newCells: Obj[] = [];
	for (const o of oldSummary.filter((x) => x.available || x.notAvailable)) {
		const id = o.plantId as number;
		for (const c of await old(`admin/PlantPriceSummary/GetMatrix?plantId=${id}`)) oldCells.push({ ...c, key: `${id}/${c.potSizeId}` });
		for (const c of aPrices.getPriceMatrix(id)?.cells ?? []) newCells.push({ ...c, key: `${id}/${c.potSizeId}` });
	}
	compare('admin: price matrices (priced plants)', oldCells, newCells, (o) => s(o.key), (n: Obj) => s(n.key), [
		['potDescription', (o) => o.potDescription, (n) => n.potDescription],
		['potShorthand', (o) => o.potShorthand, (n) => n.potShorthand],
		['price', (o) => (o.price == null ? '' : Number(o.price).toFixed(2)), (n) => n.price],
		['isAvailable', (o) => o.isAvailable, (n) => n.isAvailable]
	], { order: true });

	const oldUsers = (await old('admin/Users/GetDetails')).filter((o) => !skipUsers.has(o.userId as number));
	compare('admin: users', oldUsers, aUsers.listUsers('', 'userId', false), (o) => o.userId as number, (n: Obj) => n.userId as number, [
		...['email', 'isAdmin', 'loginCount', 'countAll', 'countPending', 'countClosed'].map((f) => [f, (o: Obj) => o[f], (n: Obj) => n[f]] as Field<Obj, Obj>),
		['fullName', (o) => s(o.fullName), (n) => s(n.fullName)],
		['created', (o) => time.formatPacific(rawTime(o.createdDate)), (n) => n.createdFormatted],
		['lastLogin', (o) => time.formatPacific(rawTime(o.lastLoginDate)), (n) => n.lastLoginFormatted]
	]);

	const oldLists = await old('admin/ShoppingList/GetAll');
	compare('admin: open shopping lists', oldLists, aLists.listShoppingLists(false), (o) => o.wlId as number, (n: Obj) => n.wlId as number, [
		['user', (o) => (o.userFullName ? `${o.userFullName} (${o.email})` : o.email), (n) => n.user],
		['created', (o) => time.formatPacific(rawTime(o.createdDate)), (n) => n.createdFormatted],
		['lastUpdate', (o) => time.formatPacific(rawTime(o.lastUpdateDate)), (n) => n.lastUpdateFormatted],
		['isClosed', (o) => o.isClosed, (n) => n.isClosed],
		['totalCount', (o) => o.totalCount, (n) => n.totalCount],
		['totalPretax', (o) => o.totalPretax, (n) => n.totalPretax]
	], { order: true });

	const oldItems: Obj[] = [];
	const newItems: Obj[] = [];
	for (const l of oldLists) {
		const id = l.wlId as number;
		for (const i of await old(`admin/ShoppingList/GetItems?listId=${id}`)) oldItems.push({ ...i, key: `${id}/${i.plantId}/${i.potSizeId}` });
		for (const p of aLists.getShoppingList(id)?.plants ?? [])
			for (const i of p.items) newItems.push({ ...i, plantName: p.plantName, key: `${id}/${p.plantId}/${i.potSizeId}` });
	}
	// The old page built the notes in the browser from currentPrice and isCurrentlyAvailable.
	const oldNotes = (o: Obj) => {
		const cur = o.currentPrice as number | null;
		const notes: string[] = [];
		if (!cur) notes.push('No current price.');
		if (cur && o.price !== cur) notes.push(`Current price is $${cur.toFixed(2)}.`);
		if (!o.isCurrentlyAvailable) notes.push('Not currently available.');
		return notes.join(' ');
	};
	compare('admin: shopping list items', oldItems, newItems, (o) => s(o.key), (n: Obj) => s(n.key), [
		...['plantName', 'potDescription', 'qty', 'price'].map((f) => [f, (o: Obj) => o[f], (n: Obj) => n[f]] as Field<Obj, Obj>),
		['notes', oldNotes, (n) => n.notes]
	]);

	const oldAvail = await old('WishList/GetAvailablePlants');
	const newAvail = shop.availablePlantNames().flatMap((p: Obj) =>
		shop.availablePots(p.plantId as number).map((c: Obj) => ({ ...c, plantId: p.plantId, plantName: p.plantName })));
	compare('store: available plants and pots', oldAvail, newAvail, (o) => `${o.plantId}/${o.potSizeId}`, (n: Obj) => `${n.plantId}/${n.potSizeId}`, [
		['plantName', (o) => o.plantName, (n) => n.plantName],
		['price', (o) => o.price, (n) => n.price]
	]);

	const oldAudit = await old<Obj>('admin/Pictures/GetAudit');
	const newAudit = await aPics.runAudit();
	const asRows = (names: unknown) => ((names as string[]) ?? []).map((name) => ({ name }));
	compare('admin: pic audit, orphans', asRows(oldAudit.orphanPicNames), asRows(newAudit.orphanPicNames), (o) => s(o.name), (n: Obj) => s(n.name), []);
	compare('admin: pic audit, missing', asRows(oldAudit.missingPicNames), asRows(newAudit.missingPicNames), (o) => s(o.name), (n: Obj) => s(n.name), []);
	compare('admin: pic audit, old orphans', [{ n: oldAudit.oldOrphanCount }], [{ n: newAudit.oldOrphanCount }], (o) => s(String(o.n)), (n: Obj) => s(String(n.n)), []);
} finally {
	await vite.close();
}

console.log(failures ? `\n${failures} comparison(s) differ.` : '\nAll comparisons match.');
process.exitCode = failures ? 1 : 0;
