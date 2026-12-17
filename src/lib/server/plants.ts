import { getDb } from './db/index.ts';
import { picPaths } from '#lib/plants.ts';
import type { ListedPlant } from '#lib/types.ts';

export type { ListedPlant };

type ListedPlantRow = {
	PlantId: number;
	Genus: string;
	Species: string;
	Family: string | null;
	Description: string;
	PlantSize: string | null;
	PlantType: string | null;
	PlantZone: string | null;
	IsNwNative: number;
	Pics: string;
	IsFeatured: number;
	Slug: string;
	Availability: string;
};

function toListedPlant(r: ListedPlantRow): ListedPlant {
	const pics = picPaths(r.PlantId, r.Pics);
	return {
		plantId: r.PlantId,
		genus: r.Genus,
		species: r.Species,
		family: r.Family,
		description: r.Description,
		plantSize: r.PlantSize,
		plantType: r.PlantType,
		plantZone: r.PlantZone,
		isNwNative: r.IsNwNative === 1,
		slug: r.Slug,
		availability: r.Availability,
		smallPic: pics.small,
		largePics: pics.large
	};
}

export type PlantFilter = {
	/** Matches the start of genus or species, or anywhere in family or description. */
	text: string;
	nwNativeOnly: boolean;
	availableOnly: boolean;
};

/** One page of listed plants matching the filter, ordered by name. */
export function findListedPlants(
	filter: PlantFilter,
	page: number,
	perPage: number
): { plants: ListedPlant[]; total: number } {
	const where: string[] = [];
	const args: Record<string, string | number> = {};

	if (filter.text) {
		// LIKE is case-insensitive for ASCII in SQLite; escape the wildcards the visitor typed.
		args.start = likeEscape(filter.text) + '%';
		args.any = '%' + likeEscape(filter.text) + '%';
		where.push(
			`(Genus LIKE @start ESCAPE '\\' OR Species LIKE @start ESCAPE '\\'
			  OR Family LIKE @any ESCAPE '\\' OR Description LIKE @any ESCAPE '\\')`
		);
	}
	if (filter.nwNativeOnly) where.push('IsNwNative = 1');
	if (filter.availableOnly) where.push(`Availability <> ''`);

	const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
	const db = getDb();

	const total = db.prepare(`SELECT count(*) FROM vwListedPlants ${whereSql}`).pluck().get(args) as number;
	const rows = db
		.prepare(
			`SELECT * FROM vwListedPlants ${whereSql}
			 ORDER BY Genus COLLATE NOCASE, Species COLLATE NOCASE
			 LIMIT @limit OFFSET @offset`
		)
		.all({ ...args, limit: perPage, offset: (page - 1) * perPage }) as ListedPlantRow[];

	return { plants: rows.map(toListedPlant), total };
}

/** A listed, non-deleted plant by slug; undefined otherwise. */
export function findListedPlantBySlug(slug: string): ListedPlant | undefined {
	const row = getDb().prepare('SELECT * FROM vwListedPlants WHERE Slug = ?').get(slug) as
		| ListedPlantRow
		| undefined;
	return row && toListedPlant(row);
}

/**
 * Any non-deleted plant, listed or not, for an admin's preview. Same shape as a listed plant.
 * Never call this for a visitor who is not an admin.
 */
export function findPlantBySlugForAdminPreview(slug: string): (ListedPlant & { isListed: boolean }) | undefined {
	const row = getDb()
		.prepare(
			`SELECT p.PlantId, p.Genus, p.Species, p.Family, trim(coalesce(p.Description, '')) AS Description,
			        p.PlantSize, p.PlantType, p.PlantZone, p.IsNwNative, p.Pics, p.IsFeatured, p.Slug,
			        t.Available AS Availability, p.IsListed
			 FROM Plants p INNER JOIN vwPlantPriceText t ON (p.PlantId = t.PlantId)
			 WHERE p.Slug = ? AND p.IsDeleted = 0`
		)
		.get(slug) as (ListedPlantRow & { IsListed: number }) | undefined;
	return row && { ...toListedPlant(row), isListed: row.IsListed === 1 };
}

/** The featured plant shown on the home page (first by name if several are flagged). */
export function featuredPlant(): ListedPlant | undefined {
	const row = getDb()
		.prepare(
			`SELECT * FROM vwListedPlants WHERE IsFeatured = 1
			 ORDER BY Genus COLLATE NOCASE, Species COLLATE NOCASE LIMIT 1`
		)
		.get() as ListedPlantRow | undefined;
	return row && toListedPlant(row);
}

/** Slugs and last-update times of all listed plants, for the sitemap. */
export function listedSlugs(): { slug: string; lastUpdate: string }[] {
	return getDb()
		.prepare(
			`SELECT v.Slug AS slug, p.LastUpdate AS lastUpdate
			 FROM vwListedPlants v INNER JOIN Plants p ON (p.PlantId = v.PlantId)
			 ORDER BY v.Slug`
		)
		.all() as { slug: string; lastUpdate: string }[];
}

function likeEscape(s: string): string {
	return s.replace(/[\\%_]/g, (c) => '\\' + c);
}
