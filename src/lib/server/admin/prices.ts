import { getDb } from '../db/index.ts';

export type PriceSummary = { plantId: number; genus: string; species: string; available: string; notAvailable: string };

export type AvailabilityQuery = { text: string; pricedOnly: boolean; availableOnly: boolean; page: number };

export function parseAvailabilityQuery(sp: URLSearchParams): AvailabilityQuery {
	const page = Number.parseInt(sp.get('page') ?? '1', 10);
	return {
		text: (sp.get('q') ?? '').trim().slice(0, 100),
		pricedOnly: sp.get('priced') === '1',
		availableOnly: sp.get('avail') === '1',
		page: Number.isFinite(page) && page > 0 ? page : 1
	};
}

export function availabilitySearch(q: AvailabilityQuery): string {
	const sp = new URLSearchParams();
	if (q.text) sp.set('q', q.text);
	if (q.pricedOnly) sp.set('priced', '1');
	if (q.availableOnly) sp.set('avail', '1');
	if (q.page > 1) sp.set('page', String(q.page));
	return sp.toString();
}

export function findPriceSummaries(q: AvailabilityQuery, perPage: number): { items: PriceSummary[]; total: number } {
	const where: string[] = [];
	const args: Record<string, string | number> = {};
	if (q.text) {
		args.start = q.text.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
		where.push(`Genus LIKE @start ESCAPE '\\'`);
	}
	if (q.pricedOnly) where.push(`(Available <> '' OR NotAvailable <> '')`);
	if (q.availableOnly) where.push(`Available <> ''`);
	const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
	const db = getDb();

	const total = db.prepare(`SELECT count(*) FROM vwPlantPriceSummary ${whereSql}`).pluck().get(args) as number;
	const items = db
		.prepare(
			`SELECT PlantId AS plantId, Genus AS genus, Species AS species, Available AS available, NotAvailable AS notAvailable
			 FROM vwPlantPriceSummary ${whereSql}
			 ORDER BY Genus COLLATE NOCASE, Species COLLATE NOCASE LIMIT @limit OFFSET @offset`
		)
		.all({ ...args, limit: perPage, offset: (q.page - 1) * perPage }) as PriceSummary[];
	return { items, total };
}

export type PriceCell = {
	potSizeId: number;
	potDescription: string;
	potShorthand: string;
	/** '' when the plant has no price for this pot size. */
	price: string;
	isAvailable: boolean;
};

/** Every pot size, with this plant's price and availability where set. */
export function getPriceMatrix(plantId: number): { name: string; cells: PriceCell[] } | undefined {
	const db = getDb();
	const plant = db.prepare('SELECT Genus, Species FROM Plants WHERE PlantId = ? AND IsDeleted = 0').get(plantId) as
		{ Genus: string; Species: string } | undefined;
	if (!plant) return undefined;

	const rows = db
		.prepare(
			`SELECT ps.Id AS potSizeId, ps.PotDescription AS potDescription, ps.PotShorthand AS potShorthand,
			        pp.Price AS price, ifnull(pp.IsAvailable, 0) AS isAvailable
			 FROM PotSizes ps
			 LEFT OUTER JOIN PlantPrices pp ON (pp.PotSizeId = ps.Id AND pp.PlantId = ?)
			 ORDER BY ps.SortOrder`
		)
		.all(plantId) as {
		potSizeId: number;
		potDescription: string;
		potShorthand: string;
		price: number | null;
		isAvailable: number;
	}[];

	return {
		name: `${plant.Genus} ${plant.Species}`,
		cells: rows.map((r) => ({
			...r,
			price: r.price === null ? '' : r.price.toFixed(2),
			isAvailable: r.isAvailable === 1
		}))
	};
}

/** A price as entered: '' (none) or a number from 0.01 to 998.99. */
export function priceProblem(s: string): string {
	if (s === '') return '';
	const v = Number(s.replace(/^\$/, ''));
	if (!Number.isFinite(v) || v <= 0.005 || v >= 999) return 'Price must be between 0.01 and 998.99.';
	return '';
}

/** Replace all of a plant's prices. Rows without a price are dropped (as before). */
export function savePriceMatrix(
	plantId: number,
	cells: { potSizeId: number; price: string; isAvailable: boolean }[]
): void {
	const db = getDb();
	const insert = db.prepare('INSERT INTO PlantPrices (PlantId, PotSizeId, Price, IsAvailable) VALUES (?, ?, ?, ?)');
	db.transaction(() => {
		db.prepare('DELETE FROM PlantPrices WHERE PlantId = ?').run(plantId);
		for (const c of cells) {
			if (c.price === '') continue;
			const price = Math.round(Number(c.price.replace(/^\$/, '')) * 100) / 100;
			insert.run(plantId, c.potSizeId, price, c.isAvailable ? 1 : 0);
		}
	})();
}

export function potSizeIds(): number[] {
	return getDb().prepare('SELECT Id FROM PotSizes ORDER BY SortOrder').pluck().all() as number[];
}
