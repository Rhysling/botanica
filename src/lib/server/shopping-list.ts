// The customer's shopping list (WishLists / WishListItems). Only used when STORE_ENABLED is on.
//
// A user has at most one open list: not yet emailed and not closed. It is created when the first
// item is added. Prices come from the server (the current price when the item is added), never
// from the browser; the old API trusted the list id and price it was sent.

import { getDb } from './db/index.ts';
import { nowDb } from './time.ts';

export type ListLine = {
	plantId: number;
	plantName: string;
	potSizeId: number;
	potDescription: string;
	sortOrder: number;
	price: number;
	qty: number;
	currentPrice: number | null;
	isCurrentlyAvailable: boolean;
};

export type AvailablePot = { potSizeId: number; potDescription: string; price: number };

export const MAX_QTY = 99;

export function openListId(userId: number): number | undefined {
	return getDb()
		.prepare(
			'SELECT WlId FROM WishLists WHERE UserId = ? AND EmailedDate IS NULL AND IsClosed = 0 ORDER BY WlId DESC LIMIT 1'
		)
		.pluck()
		.get(userId) as number | undefined;
}

export function openListLines(userId: number): ListLine[] {
	const wlId = openListId(userId);
	if (!wlId) return [];
	const rows = getDb()
		.prepare(
			`SELECT PlantId, PlantName, PotSizeId, PotDescription, SortOrder, Price, Qty, CurrentPrice, IsCurrentlyAvailable
			 FROM vwWishListFlat WHERE WlId = ? ORDER BY PlantName COLLATE NOCASE, SortOrder`
		)
		.all(wlId) as {
		PlantId: number;
		PlantName: string;
		PotSizeId: number;
		PotDescription: string;
		SortOrder: number;
		Price: number;
		Qty: number;
		CurrentPrice: number | null;
		IsCurrentlyAvailable: number | null;
	}[];
	return rows.map((r) => ({
		plantId: r.PlantId,
		plantName: r.PlantName,
		potSizeId: r.PotSizeId,
		potDescription: r.PotDescription,
		sortOrder: r.SortOrder,
		price: r.Price,
		qty: r.Qty,
		currentPrice: r.CurrentPrice,
		isCurrentlyAvailable: r.IsCurrentlyAvailable === 1
	}));
}

/** Total quantity on the user's open list (for the user bar). */
export function openListCount(userId: number): number {
	return (
		(getDb()
			.prepare(
				`SELECT sum(wi.Qty) FROM WishListItems wi
				 INNER JOIN WishLists w ON (w.WlId = wi.WlId)
				 INNER JOIN Plants p ON (p.PlantId = wi.PlantId)
				 WHERE w.UserId = ? AND w.EmailedDate IS NULL AND w.IsClosed = 0 AND p.IsDeleted = 0`
			)
			.pluck()
			.get(userId) as number | null) ?? 0
	);
}

/** Plants that can be added: listed, with at least one available pot size. */
export function availablePlantNames(): { plantId: number; plantName: string }[] {
	return getDb()
		.prepare(
			`SELECT DISTINCT PlantId AS plantId, PlantName AS plantName FROM vwPlantsAvailable
			 ORDER BY PlantName COLLATE NOCASE`
		)
		.all() as { plantId: number; plantName: string }[];
}

export function availablePots(plantId: number): AvailablePot[] {
	return getDb()
		.prepare(
			`SELECT PotSizeId AS potSizeId, PotDescription AS potDescription, Price AS price
			 FROM vwPlantsAvailable WHERE PlantId = ? ORDER BY Price, SortOrder`
		)
		.all(plantId) as AvailablePot[];
}

/** Read a quantity from a form: a whole number from `min` to MAX_QTY, or undefined. */
export function readQty(v: FormDataEntryValue | null, min: number): number | undefined {
	const s = String(v ?? '').trim();
	if (!/^\d{1,3}$/.test(s)) return undefined;
	const n = Number(s);
	return n >= min && n <= MAX_QTY ? n : undefined;
}

/**
 * Add a plant/pot size at its current price, replacing any line for the same pot size (as before).
 * Returns an error message, or '' when done.
 */
export function addItem(userId: number, plantId: number, potSizeId: number, qty: number): string {
	const db = getDb();
	const pot = availablePots(plantId).find((p) => p.potSizeId === potSizeId);
	if (!pot) return 'That plant or pot size is not available now.';

	db.transaction(() => {
		const now = nowDb();
		let wlId = openListId(userId);
		if (!wlId) {
			wlId = Number(
				db
					.prepare(
						'INSERT INTO WishLists (UserId, CreatedDate, LastUpdateDate, EmailedDate, IsClosed) VALUES (?, ?, ?, NULL, 0)'
					)
					.run(userId, now, now).lastInsertRowid
			);
		}
		db.prepare(
			`INSERT INTO WishListItems (WlId, PlantId, PotSizeId, Price, Qty) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (WlId, PlantId, PotSizeId) DO UPDATE SET Price = excluded.Price, Qty = excluded.Qty`
		).run(wlId, plantId, potSizeId, pot.price, qty);
		db.prepare('UPDATE WishLists SET LastUpdateDate = ? WHERE WlId = ?').run(now, wlId);
	})();
	return '';
}

/** Change a line's quantity (its price stays); 0 removes it. Returns false if there is no such line. */
export function setQty(userId: number, plantId: number, potSizeId: number, qty: number): boolean {
	const db = getDb();
	const wlId = openListId(userId);
	if (!wlId) return false;
	return db.transaction(() => {
		const r =
			qty === 0
				? db
						.prepare('DELETE FROM WishListItems WHERE WlId = ? AND PlantId = ? AND PotSizeId = ?')
						.run(wlId, plantId, potSizeId)
				: db
						.prepare('UPDATE WishListItems SET Qty = ? WHERE WlId = ? AND PlantId = ? AND PotSizeId = ?')
						.run(qty, wlId, plantId, potSizeId);
		if (r.changes) db.prepare('UPDATE WishLists SET LastUpdateDate = ? WHERE WlId = ?').run(nowDb(), wlId);
		return r.changes > 0;
	})();
}

export function markEmailed(wlId: number): void {
	getDb().prepare('UPDATE WishLists SET EmailedDate = ? WHERE WlId = ?').run(nowDb(), wlId);
}
