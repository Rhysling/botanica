import { getDb } from '../db/index.ts';

export type AdminLink = {
	linkId: number;
	title: string;
	url: string;
	description: string;
	sortOrder: number;
	isDeleted: boolean;
};

const SELECT = `SELECT LinkId AS linkId, Title AS title, Url AS url, Description AS description,
	SortOrder AS sortOrder, IsDeleted AS isDeleted FROM Links`;

type LinkRow = Omit<AdminLink, 'isDeleted'> & { isDeleted: number };
const fix = (r: LinkRow): AdminLink => ({ ...r, isDeleted: r.isDeleted === 1 });

export function listLinks(includeDeleted: boolean): AdminLink[] {
	const rows = getDb()
		.prepare(`${SELECT} ${includeDeleted ? '' : 'WHERE IsDeleted = 0'} ORDER BY SortOrder, Title COLLATE NOCASE`)
		.all() as LinkRow[];
	return rows.map(fix);
}

export function getLink(linkId: number): AdminLink | undefined {
	const r = getDb().prepare(`${SELECT} WHERE LinkId = ?`).get(linkId) as LinkRow | undefined;
	return r && fix(r);
}

export type LinkInput = { title: string; url: string; description: string; sortOrder: string; isDeleted: boolean };

export function readLinkForm(form: FormData): { values: LinkInput; errors: Record<string, string> } {
	const s = (k: string, max: number) =>
		String(form.get(k) ?? '')
			.trim()
			.slice(0, max);
	const values: LinkInput = {
		title: s('title', 300),
		url: s('url', 2000),
		description: s('description', 5000),
		sortOrder: s('sortOrder', 10),
		isDeleted: form.get('isDeleted') === 'on'
	};
	const errors: Record<string, string> = {};
	if (!values.title) errors.title = 'Required.';
	if (!values.url) errors.url = 'Required.';
	else if (!/^https?:\/\/\S+$/i.test(values.url)) errors.url = "Need to include 'http'.";
	if (!values.sortOrder) errors.sortOrder = 'Required.';
	else if (!/^\d+$/.test(values.sortOrder) || Number(values.sortOrder) < 1)
		errors.sortOrder = 'Must be a positive integer.';
	return { values, errors };
}

export function saveLink(linkId: number, v: LinkInput): number {
	const db = getDb();
	const params = {
		title: v.title,
		url: v.url,
		description: v.description,
		sortOrder: Number(v.sortOrder),
		isDeleted: v.isDeleted ? 1 : 0
	};
	if (linkId > 0) {
		db.prepare(
			`UPDATE Links SET Title=@title, Url=@url, Description=@description, SortOrder=@sortOrder, IsDeleted=@isDeleted
			 WHERE LinkId=@id`
		).run({ ...params, id: linkId });
		return linkId;
	}
	const r = db
		.prepare(
			`INSERT INTO Links (Title, Url, Description, SortOrder, IsDeleted)
			 VALUES (@title, @url, @description, @sortOrder, @isDeleted)`
		)
		.run(params);
	return Number(r.lastInsertRowid);
}
