// Build a new Botanica database from the .NET app's SQLite database.
//
//   npm run db:import -- <legacy.db> [target.db] [--pics <folder>] [--force]
//
// target.db defaults to ./data/botanica.db. The legacy database is opened read-only.
// The target is created from scratch with the app's migrations, every table is copied,
// timestamps are normalized to 'YYYY-MM-DD HH:MM:SS', then row counts are checked.
// With --pics, also reports pictures that plants reference but the folder lacks.
// Repeatable: run it as often as needed before cutover.

import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { migrate } from '../src/lib/server/db/migrate.ts';

const { values: opts, positionals } = parseArgs({
	allowPositionals: true,
	options: { pics: { type: 'string' }, force: { type: 'boolean', default: false } }
});

const [sourcePath, targetArg] = positionals;
if (!sourcePath) {
	console.error('Usage: npm run db:import -- <legacy.db> [target.db] [--pics <folder>] [--force]');
	process.exit(2);
}
const targetPath = path.resolve(targetArg ?? './data/botanica.db');

if (!fs.existsSync(sourcePath)) fail(`Legacy database not found: ${sourcePath}`);
if (path.resolve(sourcePath) === targetPath) fail('Source and target are the same file.');
if (fs.existsSync(targetPath)) {
	if (!opts.force) fail(`Target exists: ${targetPath}  (use --force to replace it)`);
	for (const ext of ['', '-wal', '-shm']) fs.rmSync(targetPath + ext, { force: true });
}

// Tables to copy, with the columns that hold timestamps.
const tables: { name: string; times: string[] }[] = [
	{ name: 'Calendar', times: ['BeginDate', 'EndDate'] },
	{ name: 'Plants', times: ['LastUpdate'] },
	{ name: 'PotSizes', times: [] },
	{ name: 'PlantPrices', times: [] },
	{ name: 'Links', times: [] },
	{ name: 'Users', times: ['CreatedDate', 'LastLoginDate'] },
	{ name: 'WishLists', times: ['CreatedDate', 'LastUpdateDate', 'EmailedDate'] },
	{ name: 'WishListItems', times: [] },
	{ name: 'Keys', times: [] },
	{ name: 'PlantStatusEnum', times: [] },
	{ name: 'ResourceIcons', times: [] },
	{ name: 'ResourceItems', times: ['LastUpdate'] },
	{ name: 'Subscribers', times: ['AddedDate', 'LastUpdate'] }
];

const src = new Database(sourcePath, { readonly: true, fileMustExist: true });
fs.mkdirSync(path.dirname(targetPath), { recursive: true });
const dst = new Database(targetPath);

try {
	preflight();
	migrate(dst);
	dst.pragma('foreign_keys = OFF');

	const report: [string, number, number][] = [];

	dst.transaction(() => {
		for (const t of tables) {
			const srcCols = columns(src, t.name);
			const dstCols = new Set(columns(dst, t.name));
			const missing = srcCols.filter((c) => !dstCols.has(c));
			if (missing.length) throw new Error(`${t.name}: new schema lacks column(s) ${missing.join(', ')}`);

			const list = srcCols.map((c) => `"${c}"`).join(', ');
			const insert = dst.prepare(
				`INSERT INTO "${t.name}" (${list}) VALUES (${srcCols.map(() => '?').join(', ')})`
			);
			const rows = src.prepare(`SELECT ${list} FROM "${t.name}"`).raw().all() as unknown[][];
			const timeIdx = t.times.map((c) => srcCols.indexOf(c)).filter((i) => i >= 0);

			for (const row of rows) {
				for (const i of timeIdx) row[i] = normalizeTime(row[i]);
				insert.run(row);
			}

			const copied = count(dst, t.name);
			report.push([t.name, rows.length, copied]);
		}
	})();

	console.log('\nTable            legacy    new');
	let bad = false;
	for (const [name, a, b] of report) {
		const ok = a === b;
		bad ||= !ok;
		console.log(`${name.padEnd(16)} ${String(a).padStart(6)} ${String(b).padStart(6)}${ok ? '' : '   MISMATCH'}`);
	}
	if (bad) throw new Error('Row counts differ.');

	const check = dst.pragma('integrity_check', { simple: true });
	if (check !== 'ok') throw new Error(`integrity_check: ${check}`);

	summary();
	if (opts.pics) checkPics(opts.pics);

	console.log(`\nDone: ${targetPath}`);
} catch (e) {
	dst.close();
	for (const ext of ['', '-wal', '-shm']) fs.rmSync(targetPath + ext, { force: true });
	fail(e instanceof Error ? e.message : String(e));
} finally {
	src.close();
	if (dst.open) dst.close();
}

// --- helpers ----------------------------------------------------------------

/** Catch data the new unique indexes would reject, with a readable message. */
function preflight() {
	const dupEmails = src
		.prepare(`SELECT lower(Email) AS e, count(*) AS n FROM Users GROUP BY lower(Email) HAVING n > 1`)
		.all() as { e: string; n: number }[];
	const dupSlugs = src
		.prepare(`SELECT lower(Slug) AS s, count(*) AS n FROM Plants GROUP BY lower(Slug) HAVING n > 1`)
		.all() as { s: string; n: number }[];
	const noSlug = src.prepare(`SELECT count(*) FROM Plants WHERE coalesce(Slug, '') = ''`).pluck().get() as number;

	const problems = [
		...dupEmails.map((d) => `Users: email "${d.e}" appears ${d.n} times (ignoring case)`),
		...dupSlugs.map((d) => `Plants: slug "${d.s}" appears ${d.n} times (ignoring case)`),
		...(noSlug ? [`Plants: ${noSlug} plant(s) have no slug`] : [])
	];
	if (problems.length) throw new Error('Legacy data needs fixing first:\n  ' + problems.join('\n  '));
}

/** '2026-09-06 08:58:12.8815948' -> '2026-09-06 08:58:12'. Leaves null and short values alone. */
function normalizeTime(v: unknown): unknown {
	if (typeof v !== 'string') return v;
	const s = v.trim().replace('T', ' ');
	return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s) ? s.slice(0, 19) : s;
}

function columns(db: Database.Database, table: string): string[] {
	return (db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map((c) => c.name);
}

function count(db: Database.Database, table: string): number {
	return db.prepare(`SELECT count(*) FROM "${table}"`).pluck().get() as number;
}

function summary() {
	const n = (sql: string) => dst.prepare(sql).pluck().get() as number;
	console.log('\nSummary');
	console.log(`  plants (not deleted)     ${n('SELECT count(*) FROM Plants WHERE IsDeleted = 0')}`);
	console.log(`  plants listed            ${n('SELECT count(*) FROM vwListedPlants')}`);
	console.log(`  listed with prices shown ${n(`SELECT count(*) FROM vwListedPlants WHERE Availability <> ''`)}`);
	console.log(`  admin users              ${n('SELECT count(*) FROM Users WHERE IsAdmin = 1')}`);
	console.log(`  calendar items           ${n('SELECT count(*) FROM Calendar')}`);
}

/** Pictures referenced by non-deleted plants but missing from the folder. */
function checkPics(dir: string) {
	if (!fs.existsSync(dir)) throw new Error(`Pictures folder not found: ${dir}`);
	const files = new Set(fs.readdirSync(dir));
	const plants = dst.prepare(`SELECT PlantId, Pics FROM Plants WHERE IsDeleted = 0`).all() as {
		PlantId: number;
		Pics: string;
	}[];

	let referenced = 0;
	const missing: string[] = [];
	for (const p of plants) {
		for (const pic of JSON.parse(p.Pics) as { picId: number; key: string }[]) {
			referenced++;
			const name = `p${String(p.PlantId).padStart(4, '0')}_${String(pic.picId).padStart(2, '0')}_${pic.key}.jpg`;
			if (!files.has(name)) missing.push(name);
		}
	}

	console.log(`\nPictures: ${referenced} referenced, ${files.size} files in folder, ${missing.length} missing`);
	for (const m of missing.slice(0, 20)) console.log(`  missing ${m}`);
	if (missing.length > 20) console.log(`  ... and ${missing.length - 20} more`);
}

function fail(msg: string): never {
	console.error(`\nImport failed: ${msg}`);
	process.exit(1);
}
