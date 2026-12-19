import { getDb } from '../db/index.ts';
import { formatPacific } from '../time.ts';

export type ListSummary = {
	wlId: number;
	user: string;
	createdFormatted: string;
	lastUpdateFormatted: string;
	emailedFormatted: string;
	isClosed: boolean;
	totalCount: number;
	totalPretax: number;
};

type SummaryRow = {
	WlId: number;
	CreatedDate: string;
	LastUpdateDate: string;
	EmailedDate: string | null;
	IsClosed: number;
	UserFullName: string | null;
	Email: string;
	TotalCount: number;
	TotalPretax: number;
};

const toSummary = (r: SummaryRow): ListSummary => ({
	wlId: r.WlId,
	user: r.UserFullName ? `${r.UserFullName} (${r.Email})` : r.Email,
	createdFormatted: formatPacific(r.CreatedDate),
	lastUpdateFormatted: formatPacific(r.LastUpdateDate),
	emailedFormatted: r.EmailedDate ? formatPacific(r.EmailedDate) : 'open',
	isClosed: r.IsClosed === 1,
	totalCount: r.TotalCount,
	totalPretax: r.TotalPretax
});

export function listShoppingLists(includeClosed: boolean): ListSummary[] {
	const rows = getDb()
		.prepare(
			`SELECT * FROM vwShoppingListSummary ${includeClosed ? '' : 'WHERE IsClosed = 0'} ORDER BY LastUpdateDate DESC`
		)
		.all() as SummaryRow[];
	return rows.map(toSummary);
}

export type ListItem = {
	potSizeId: number;
	potDescription: string;
	qty: number;
	price: number;
	notes: string;
};

export type ListDetail = ListSummary & {
	plants: { plantId: number; plantName: string; items: ListItem[] }[];
	totalQty: number;
};

export function getShoppingList(wlId: number): ListDetail | undefined {
	const db = getDb();
	const sum = db.prepare('SELECT * FROM vwShoppingListSummary WHERE WlId = ?').get(wlId) as SummaryRow | undefined;
	if (!sum) return undefined;

	const rows = db
		.prepare(`SELECT * FROM vwShoppingListItems WHERE WlId = ? ORDER BY PlantName COLLATE NOCASE, SortOrder`)
		.all(wlId) as {
		PlantId: number;
		PlantName: string;
		PotSizeId: number;
		PotDescription: string;
		Qty: number;
		Price: number;
		CurrentPrice: number | null;
		IsCurrentlyAvailable: number | null;
	}[];

	const plants: ListDetail['plants'] = [];
	for (const r of rows) {
		let p = plants.find((x) => x.plantId === r.PlantId);
		if (!p) plants.push((p = { plantId: r.PlantId, plantName: r.PlantName, items: [] }));
		const notes: string[] = [];
		if (!r.CurrentPrice) notes.push('No current price.');
		if (r.CurrentPrice && r.Price !== r.CurrentPrice) notes.push(`Current price is $${r.CurrentPrice.toFixed(2)}.`);
		if (!r.IsCurrentlyAvailable) notes.push('Not currently available.');
		p.items.push({
			potSizeId: r.PotSizeId,
			potDescription: r.PotDescription,
			qty: r.Qty,
			price: r.Price,
			notes: notes.join(' ')
		});
	}

	return {
		...toSummary(sum),
		plants,
		totalQty: rows.reduce((a, r) => a + r.Qty, 0),
		totalPretax: rows.reduce((a, r) => a + r.Qty * r.Price, 0)
	};
}

export function setListClosed(wlId: number, closed: boolean): void {
	getDb()
		.prepare('UPDATE WishLists SET IsClosed = ? WHERE WlId = ?')
		.run(closed ? 1 : 0, wlId);
}
