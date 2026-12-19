// Prepares a local Playwright run (see playwright.config.ts): copies a database and a few
// pictures into .e2e/, and adds a test admin. Never touches the source database or pictures.
//
//   E2E_SOURCE_DB    database to copy   (default data/botanica.db)
//   E2E_SOURCE_PICS  pictures folder    (default public/plantpics)
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';
import { hashPassword } from '../../src/lib/server/password.ts';

const srcDb = process.env.E2E_SOURCE_DB || 'data/botanica.db';
const srcPics = process.env.E2E_SOURCE_PICS || 'public/plantpics';
const root = '.e2e';
const dataDir = path.join(root, 'data');
const picsDir = path.join(root, 'plantpics');

fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(picsDir, { recursive: true });

const src = new Database(srcDb, { readonly: true, fileMustExist: true });
await src.backup(path.join(dataDir, 'botanica.db'));
src.close();
const db = new Database(path.join(dataDir, 'botanica.db'));

type Pic = { picId: number; key: string };
const file = (plantId: number, p: Pic) =>
	`p${String(plantId).padStart(4, '0')}_${String(p.picId).padStart(2, '0')}_${p.key}.jpg`;
const copy = (name: string) => {
	const from = path.join(srcPics, name);
	if (!fs.existsSync(from)) return false;
	fs.copyFileSync(from, path.join(picsDir, name));
	return true;
};

const listed = db
	.prepare(
		'SELECT PlantId, Genus, Species, Slug, Pics FROM vwListedPlants ORDER BY Genus COLLATE NOCASE, Species COLLATE NOCASE'
	)
	.all() as { PlantId: number; Genus: string; Species: string; Slug: string; Pics: string }[];
if (listed.length < 2) throw new Error(`${srcDb} has fewer than two listed plants.`);

// Small pictures of all listed plants, and every picture of the first one that has large ones.
let bigPlant: (typeof listed)[number] | undefined;
for (const p of listed) {
	const pics = JSON.parse(p.Pics || '[]') as Pic[];
	for (const pic of pics.filter((x) => x.picId === 0)) copy(file(p.PlantId, pic));
	if (
		!bigPlant &&
		pics.some((x) => x.picId > 0) &&
		pics.every((x) => fs.existsSync(path.join(srcPics, file(p.PlantId, x))))
	) {
		bigPlant = p;
		for (const pic of pics) copy(file(p.PlantId, pic));
	}
}
if (!bigPlant) throw new Error(`No listed plant has large pictures in ${srcPics}.`);
const uploadFile = path.resolve(root, 'upload.jpg');
fs.copyFileSync(
	path.join(
		picsDir,
		fs.readdirSync(picsDir).find((f) => f.startsWith(`p${String(bigPlant.PlantId).padStart(4, '0')}_`))!
	),
	uploadFile
);

// A listed plant for the admin edits (not the one the picture tests use).
const editPlant = listed.find((p) => p.PlantId !== bigPlant.PlantId)!;
const unlisted = db
	.prepare('SELECT PlantId, Slug, Genus, Species FROM Plants WHERE IsListed = 0 AND IsDeleted = 0 LIMIT 1')
	.get() as { PlantId: number; Slug: string; Genus: string; Species: string };

const adminEmail = 'e2e-admin@polson.com';
const adminPassword = randomBytes(12).toString('base64url');
db.prepare(
	`INSERT INTO Users (Email, FullName, IsAdmin, CreatedDate, LastLoginDate, LoginCount, PasswordHash)
	 VALUES (?, 'E2E Admin', 1, datetime('now'), datetime('now'), 0, ?)`
).run(adminEmail, await hashPassword(adminPassword));
db.close();

fs.writeFileSync(
	path.join(root, 'info.json'),
	JSON.stringify(
		{
			adminEmail,
			adminPassword,
			bigPlant: { plantId: bigPlant.PlantId, slug: bigPlant.Slug, genus: bigPlant.Genus },
			editPlant: {
				plantId: editPlant.PlantId,
				slug: editPlant.Slug,
				genus: editPlant.Genus,
				species: editPlant.Species
			},
			unlistedPlant: {
				plantId: unlisted.PlantId,
				slug: unlisted.Slug,
				genus: unlisted.Genus,
				species: unlisted.Species
			},
			uploadFile
		},
		null,
		'\t'
	)
);
console.log(`e2e data ready: ${listed.length} listed plants, ${fs.readdirSync(picsDir).length} pictures.`);
