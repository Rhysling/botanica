// Schema migrations, tracked with PRAGMA user_version.
// Plain Node + better-sqlite3 only (no SvelteKit imports), so scripts/ can use it too.
// To change the schema: add NNN_name.ts exporting the SQL, and append it to `migrations` below.
// Never edit a migration that has run in production.

import type { Database } from 'better-sqlite3';
import m001 from './migrations/001_initial.ts';

const migrations: string[] = [m001];

export function migrate(db: Database): { from: number; to: number } {
	const from = db.pragma('user_version', { simple: true }) as number;

	if (from > migrations.length)
		throw new Error(
			`Database schema version ${from} is newer than this app knows (${migrations.length}).`
		);

	for (let v = from; v < migrations.length; v++) {
		db.transaction(() => {
			db.exec(migrations[v]);
			db.pragma(`user_version = ${v + 1}`);
		})();
	}

	return { from, to: migrations.length };
}
