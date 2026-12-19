import { getDb } from '../db/index.ts';
import { nowDb, formatPacific } from '../time.ts';
import { picPaths } from '#lib/plants.ts';

type PlantRow = {
	PlantId: number;
	Genus: string;
	Species: string;
	Family: string | null;
	Description: string | null;
	Notes: string | null;
	PlantSize: string | null;
	PlantType: string | null;
	PlantZone: string | null;
	PictureLocation: string | null;
	IsNwNative: number;
	Pics: string;
	IsListed: number;
	IsFeatured: number;
	Slug: string;
	LastUpdate: string;
	Flag: string | null;
	IsDeleted: number;
};

export type AdminPlant = {
	plantId: number;
	genus: string;
	species: string;
	family: string;
	description: string;
	notes: string;
	plantSize: string;
	plantType: string;
	plantZone: string;
	pictureLocation: string;
	isNwNative: boolean;
	isListed: boolean;
	isFeatured: boolean;
	isDeleted: boolean;
	slug: string;
	flag: string;
	lastUpdateFormatted: string;
	smallPic: string;
	bigPicCount: number;
};

function toAdminPlant(r: PlantRow): AdminPlant {
	const pics = picPaths(r.PlantId, r.Pics);
	return {
		plantId: r.PlantId,
		genus: r.Genus,
		species: r.Species,
		family: r.Family ?? '',
		description: r.Description ?? '',
		notes: r.Notes ?? '',
		plantSize: r.PlantSize ?? '',
		plantType: r.PlantType ?? '',
		plantZone: r.PlantZone ?? '',
		pictureLocation: r.PictureLocation ?? '',
		isNwNative: r.IsNwNative === 1,
		isListed: r.IsListed === 1,
		isFeatured: r.IsFeatured === 1,
		isDeleted: r.IsDeleted === 1,
		slug: r.Slug,
		flag: r.Flag ?? '',
		lastUpdateFormatted: formatPacific(r.LastUpdate),
		smallPic: pics.small,
		bigPicCount: pics.large.length
	};
}

export type PlantAdminQuery = {
	/** 'genus': text matches the start of the genus; 'all': genus/species start, family/description contain. */
	type: 'genus' | 'all';
	text: string;
	flag: string;
	listedOnly: boolean;
	nwNativeOnly: boolean;
	/** Show only deleted plants (otherwise deleted plants are hidden). */
	deletedOnly: boolean;
	recentFirst: boolean;
	page: number;
};

export function parsePlantAdminQuery(sp: URLSearchParams): PlantAdminQuery {
	const page = Number.parseInt(sp.get('page') ?? '1', 10);
	return {
		type: sp.get('type') === 'all' ? 'all' : 'genus',
		text: (sp.get('q') ?? '').trim().slice(0, 100),
		flag: (sp.get('flag') ?? '').trim().slice(0, 2),
		listedOnly: sp.get('listed') === '1',
		nwNativeOnly: sp.get('nwn') === '1',
		deletedOnly: sp.get('deleted') === '1',
		recentFirst: sp.get('recent') === '1',
		page: Number.isFinite(page) && page > 0 ? page : 1
	};
}

/** Query string for a filter (no leading '?'), defaults omitted. */
export function plantAdminSearch(q: PlantAdminQuery): string {
	const sp = new URLSearchParams();
	if (q.type === 'all') sp.set('type', 'all');
	if (q.text) sp.set('q', q.text);
	if (q.flag) sp.set('flag', q.flag);
	if (q.listedOnly) sp.set('listed', '1');
	if (q.nwNativeOnly) sp.set('nwn', '1');
	if (q.deletedOnly) sp.set('deleted', '1');
	if (q.recentFirst) sp.set('recent', '1');
	if (q.page > 1) sp.set('page', String(q.page));
	return sp.toString();
}

const like = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

export function findPlantsForAdmin(q: PlantAdminQuery, perPage: number): { plants: AdminPlant[]; total: number } {
	const where = [q.deletedOnly ? 'IsDeleted = 1' : 'IsDeleted = 0'];
	const args: Record<string, string | number> = {};

	if (q.text) {
		args.start = like(q.text) + '%';
		if (q.type === 'genus') {
			where.push(`Genus LIKE @start ESCAPE '\\'`);
		} else {
			args.any = '%' + like(q.text) + '%';
			where.push(`(Genus LIKE @start ESCAPE '\\' OR Species LIKE @start ESCAPE '\\'
				OR Family LIKE @any ESCAPE '\\' OR Description LIKE @any ESCAPE '\\')`);
		}
	}
	if (q.flag) {
		args.flag = q.flag;
		where.push('Flag = @flag');
	}
	if (q.listedOnly) where.push('IsListed = 1');
	if (q.nwNativeOnly) where.push('IsNwNative = 1');

	const whereSql = 'WHERE ' + where.join(' AND ');
	const order = q.recentFirst ? 'LastUpdate DESC' : 'Genus COLLATE NOCASE, Species COLLATE NOCASE';
	const db = getDb();

	const total = db.prepare(`SELECT count(*) FROM Plants ${whereSql}`).pluck().get(args) as number;
	const rows = db
		.prepare(`SELECT * FROM Plants ${whereSql} ORDER BY ${order} LIMIT @limit OFFSET @offset`)
		.all({ ...args, limit: perPage, offset: (q.page - 1) * perPage }) as PlantRow[];

	return { plants: rows.map(toAdminPlant), total };
}

export function getPlantForAdmin(plantId: number): AdminPlant | undefined {
	const row = getDb().prepare('SELECT * FROM Plants WHERE PlantId = ? AND IsDeleted = 0').get(plantId) as
		PlantRow | undefined;
	return row && toAdminPlant(row);
}

/** Any non-deleted plant by slug (admins may preview unlisted plants). */
export function plantIdBySlugForAdmin(slug: string): number | undefined {
	return getDb().prepare('SELECT PlantId FROM Plants WHERE Slug = ? AND IsDeleted = 0').pluck().get(slug) as
		number | undefined;
}

export type PlantInput = {
	genus: string;
	species: string;
	family: string;
	description: string;
	notes: string;
	plantSize: string;
	plantType: string;
	plantZone: string;
	pictureLocation: string;
	isNwNative: boolean;
	flag: string;
};

/** Read and check the edit form. Returns the values and any errors by field. */
export function readPlantForm(form: FormData): { values: PlantInput; errors: Record<string, string> } {
	const s = (k: string, max: number) =>
		String(form.get(k) ?? '')
			.trim()
			.slice(0, max);
	const values: PlantInput = {
		genus: s('genus', 200),
		species: s('species', 200),
		family: s('family', 200),
		description: s('description', 5000),
		notes: s('notes', 5000),
		plantSize: s('plantSize', 200),
		plantType: s('plantType', 200),
		plantZone: s('plantZone', 200),
		pictureLocation: s('pictureLocation', 500),
		isNwNative: form.get('isNwNative') === 'on',
		flag: s('flag', 2)
	};
	const errors: Record<string, string> = {};
	if (values.genus.length < 2) errors.genus = 'Required';
	if (values.species.length < 2) errors.species = 'Required';
	return { values, errors };
}

const nul = (s: string) => (s === '' ? null : s);

/** Insert or update a plant. New plants get a slug from name and id. Returns the plant id. */
export function savePlant(plantId: number, v: PlantInput): number {
	const db = getDb();
	const params = {
		genus: v.genus,
		species: v.species,
		family: nul(v.family),
		description: nul(v.description),
		notes: nul(v.notes),
		plantSize: nul(v.plantSize),
		plantType: nul(v.plantType),
		plantZone: nul(v.plantZone),
		pictureLocation: nul(v.pictureLocation),
		isNwNative: v.isNwNative ? 1 : 0,
		flag: nul(v.flag),
		now: nowDb()
	};

	if (plantId > 0) {
		const r = db
			.prepare(
				`UPDATE Plants SET Genus=@genus, Species=@species, Family=@family, Description=@description, Notes=@notes,
				 PlantSize=@plantSize, PlantType=@plantType, PlantZone=@plantZone, PictureLocation=@pictureLocation,
				 IsNwNative=@isNwNative, Flag=@flag, LastUpdate=@now
				 WHERE PlantId=@id AND IsDeleted = 0`
			)
			.run({ ...params, id: plantId });
		if (r.changes === 0) throw new Error(`Plant ${plantId} not found.`);
		return plantId;
	}

	return db.transaction(() => {
		// Insert with a temporary unique slug, then set the real one from the new id.
		const tmp = `new-${Date.now()}-${Math.random().toString(36).slice(2)}`;
		const r = db
			.prepare(
				`INSERT INTO Plants (Genus, Species, Family, Description, Notes, PlantSize, PlantType, PlantZone,
				 PictureLocation, IsNwNative, Pics, IsListed, IsFeatured, Slug, LastUpdate, Flag, IsDeleted)
				 VALUES (@genus, @species, @family, @description, @notes, @plantSize, @plantType, @plantZone,
				 @pictureLocation, @isNwNative, '[]', 0, 0, @tmp, @now, @flag, 0)`
			)
			.run({ ...params, tmp });
		const id = Number(r.lastInsertRowid);
		db.prepare('UPDATE Plants SET Slug = ? WHERE PlantId = ?').run(makeSlug(`${v.genus} ${v.species} ${id}`), id);
		return id;
	})();
}

/**
 * Same rules as the .NET app's Slugify.Core setup: lower case, accents removed, dots and other
 * punctuation deleted, spaces become hyphens. Checked against the 1,571 existing slugs whose
 * plants were never renamed.
 */
export function makeSlug(s: string): string {
	return s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim()
		.replace(/\s+/g, ' ')
		.replace(/\./g, '')
		.replace(/ /g, '-')
		.replace(/[^a-z0-9\-_]/g, '')
		.replace(/-+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function setListed(plantId: number, listed: boolean): void {
	getDb()
		.prepare(
			`UPDATE Plants SET IsListed = @v, IsFeatured = CASE WHEN @v = 0 THEN 0 ELSE IsFeatured END
			 WHERE PlantId = @id AND IsDeleted = 0`
		)
		.run({ v: listed ? 1 : 0, id: plantId });
}

/** Only one plant is featured at a time. */
export function setFeatured(plantId: number, featured: boolean): void {
	const db = getDb();
	db.transaction(() => {
		db.prepare('UPDATE Plants SET IsFeatured = 0 WHERE IsFeatured = 1').run();
		if (featured)
			db.prepare('UPDATE Plants SET IsFeatured = 1 WHERE PlantId = ? AND IsListed = 1 AND IsDeleted = 0').run(plantId);
	})();
}

/** Soft delete, as before: unlisted, unfeatured, flag cleared, IsDeleted set. */
export function deletePlant(plantId: number): void {
	getDb()
		.prepare(
			`UPDATE Plants SET IsListed = 0, IsFeatured = 0, Flag = NULL, IsDeleted = 1, LastUpdate = ? WHERE PlantId = ?`
		)
		.run(nowDb(), plantId);
}

/**
 * Undo a soft delete. The plant comes back unlisted, unfeatured and without a flag (delete cleared
 * those); list it again by hand. Returns its slug and name, or undefined if it was not a deleted plant.
 */
export function undeletePlant(plantId: number): { slug: string; genus: string; species: string } | undefined {
	return getDb()
		.prepare(
			`UPDATE Plants SET IsDeleted = 0, LastUpdate = ? WHERE PlantId = ? AND IsDeleted = 1
			 RETURNING Slug AS slug, Genus AS genus, Species AS species`
		)
		.get(nowDb(), plantId) as { slug: string; genus: string; species: string } | undefined;
}
