// Plant pictures: upload, delete, and the audit of the pictures folder against the database.
//
// A plant's pictures are listed in Plants.Pics as JSON: [{"picId":0,"key":"220418-122523","pvt":0}, ...].
// picId 0 is the small (list) picture; 1, 2, ... are the big ones. The file for a picture is
// p{plantId:0000}_{picId:00}_{key}.jpg in the pictures folder. A new upload gets a new key, so
// the browser cache (one year, immutable) never shows an old picture.
//
// As in the old app, deleting a picture only removes it from Plants.Pics; the file stays until
// Pic Audit archives orphans into the folder's orphans/ subfolder.

import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../db/index.ts';
import { config } from '../config.ts';
import { nowDb } from '../time.ts';
import { backupPictureSoon } from '../backup/index.ts';

type StoredPic = { picId: number; key: string; pvt?: number; plantId?: number };

/** Largest upload accepted, in bytes. (adapter-node's BODY_SIZE_LIMIT must allow it too.) */
export const MAX_PICTURE_BYTES = 15 * 1024 * 1024;

const FILE_NAME = /^p(\d{4})_(\d{2})_(\d{6}-\d{6})\.jpg$/;

export function picFileName(plantId: number, picId: number, key: string): string {
	return `p${String(plantId).padStart(4, '0')}_${String(picId).padStart(2, '0')}_${key}.jpg`;
}

function readPics(json: string | null): StoredPic[] {
	try {
		const v = json ? JSON.parse(json) : [];
		return Array.isArray(v) ? v.filter((p) => Number.isInteger(p?.picId) && typeof p?.key === 'string') : [];
	} catch {
		return [];
	}
}

function writePics(plantId: number, pics: StoredPic[]): void {
	const out = pics
		.map((p) => ({ picId: p.picId, key: p.key, pvt: p.pvt ?? 0 }))
		.sort((a, b) => a.picId - b.picId);
	getDb()
		.prepare('UPDATE Plants SET Pics = ?, LastUpdate = ? WHERE PlantId = ?')
		.run(JSON.stringify(out), nowDb(), plantId);
}

function plantPics(plantId: number): StoredPic[] | undefined {
	const row = getDb().prepare('SELECT Pics FROM Plants WHERE PlantId = ? AND IsDeleted = 0').get(plantId) as
		| { Pics: string }
		| undefined;
	return row && readPics(row.Pics);
}

/** Key from the time in Pacific time, as the old app did: yyMMdd-HHmmss. */
function keyFor(d: Date): string {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone: 'America/Los_Angeles',
			year: '2-digit',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hourCycle: 'h23'
		})
			.formatToParts(d)
			.map((x) => [x.type, x.value])
	);
	return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}`;
}

/** JPEG files start with FF D8 FF. */
export function looksLikeJpeg(bytes: Uint8Array): boolean {
	return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * Save an uploaded JPEG as the plant's small picture (replacing any) or as a new big picture.
 * Returns the new picture's id.
 */
export async function savePicture(plantId: number, isSmall: boolean, bytes: Uint8Array): Promise<number> {
	const pics = plantPics(plantId);
	if (!pics) throw new Error(`Plant ${plantId} not found.`);

	const picId = isSmall ? 0 : Math.max(0, ...pics.map((p) => p.picId)) + 1;

	// A fresh key; if a file with that name exists (two uploads in one second), move on a second.
	let t = Date.now();
	let key = keyFor(new Date(t));
	while (fs.existsSync(path.join(config.picsDir, picFileName(plantId, picId, key)))) {
		t += 1000;
		key = keyFor(new Date(t));
	}

	// Write to a temporary name, then rename, so a half-written file is never served.
	await fs.promises.mkdir(config.picsDir, { recursive: true });
	const final = path.join(config.picsDir, picFileName(plantId, picId, key));
	const tmp = final + '.uploading';
	await fs.promises.writeFile(tmp, bytes);
	await fs.promises.rename(tmp, final);
	backupPictureSoon(final);

	// Read again just before writing, in case the list changed meanwhile.
	const now = plantPics(plantId) ?? [];
	writePics(plantId, [...now.filter((p) => p.picId !== picId), { picId, key, pvt: 0 }]);
	return picId;
}

/** Remove a picture from the plant's list. The file stays (see Pic Audit). */
export function deletePicture(plantId: number, picId: number): boolean {
	const pics = plantPics(plantId);
	if (!pics || !pics.some((p) => p.picId === picId)) return false;
	writePics(
		plantId,
		pics.filter((p) => p.picId !== picId)
	);
	return true;
}

export type AuditResult = {
	/** Files in the folder that no plant lists (names without .jpg). */
	orphanPicNames: string[];
	/** Pictures a plant lists whose file is missing. */
	missingPicNames: string[];
	plantsMissingPics: { plantId: number; name: string; isDeleted: boolean }[];
	/** Files already in orphans/. */
	oldOrphanCount: number;
};

const orphanDir = () => path.join(config.picsDir, 'orphans');

/** Compare the pictures folder with Plants.Pics (all plants, including deleted ones, as before). */
export async function runAudit(): Promise<AuditResult> {
	const rows = getDb().prepare("SELECT PlantId, Genus, Species, Pics, IsDeleted FROM Plants WHERE length(Pics) > 2").all() as {
		PlantId: number;
		Genus: string;
		Species: string;
		Pics: string;
		IsDeleted: number;
	}[];

	const dbNames = new Map<string, number>();
	for (const r of rows) {
		for (const p of readPics(r.Pics)) dbNames.set(picFileName(r.PlantId, p.picId, p.key).slice(0, -4), r.PlantId);
	}

	let files: string[] = [];
	try {
		files = await fs.promises.readdir(config.picsDir);
	} catch {
		files = [];
	}
	const fsNames = new Set(files.filter((f) => FILE_NAME.test(f)).map((f) => f.slice(0, -4)));

	const orphanPicNames = [...fsNames].filter((n) => !dbNames.has(n)).sort();
	const missingPicNames = [...dbNames.keys()].filter((n) => !fsNames.has(n)).sort();
	const missingIds = new Set(missingPicNames.map((n) => dbNames.get(n)!));
	const plantsMissingPics = rows
		.filter((r) => missingIds.has(r.PlantId))
		.map((r) => ({ plantId: r.PlantId, name: `${r.Genus} ${r.Species}`, isDeleted: r.IsDeleted === 1 }))
		.sort((a, b) => a.name.localeCompare(b.name));

	let oldOrphanCount = 0;
	try {
		oldOrphanCount = (await fs.promises.readdir(orphanDir())).length;
	} catch {
		oldOrphanCount = 0;
	}

	return { orphanPicNames, missingPicNames, plantsMissingPics, oldOrphanCount };
}

/** Move orphan files into orphans/ (replacing same-named files there). Returns how many moved. */
export async function moveOrphans(): Promise<number> {
	const { orphanPicNames } = await runAudit();
	await fs.promises.mkdir(orphanDir(), { recursive: true });
	let moved = 0;
	for (const n of orphanPicNames) {
		await fs.promises.rename(path.join(config.picsDir, n + '.jpg'), path.join(orphanDir(), n + '.jpg'));
		moved++;
	}
	return moved;
}

export type PictureList = {
	small: { picId: number; url: string } | null;
	large: { picId: number; url: string }[];
};

/** A plant's pictures with their ids and URLs (for the picture editor). */
export function listPictures(plantId: number): PictureList | undefined {
	const pics = plantPics(plantId);
	if (!pics) return undefined;
	const url = (p: StoredPic) => '/plantpics/' + picFileName(plantId, p.picId, p.key);
	const sm = pics.find((p) => p.picId === 0);
	return {
		small: sm ? { picId: 0, url: url(sm) } : null,
		large: pics
			.filter((p) => p.picId > 0)
			.sort((a, b) => a.picId - b.picId)
			.map((p) => ({ picId: p.picId, url: url(p) }))
	};
}
