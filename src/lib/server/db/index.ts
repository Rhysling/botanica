import Database from 'better-sqlite3';
import fs from 'node:fs';
import { building } from '$app/env';
import { config } from '../config.ts';
import { migrate } from './migrate.ts';

function open(): Database.Database {
	fs.mkdirSync(config.dataDir, { recursive: true });

	const db = new Database(config.dbPath);
	db.pragma('journal_mode = WAL');
	db.pragma('synchronous = NORMAL');
	db.pragma('busy_timeout = 5000');

	const { from, to } = migrate(db);
	if (from !== to) console.log(`Database migrated from schema ${from} to ${to}.`);

	return db;
}

let instance: Database.Database | undefined;

/** The app's single database connection, opened (and migrated) on first use. */
export function getDb(): Database.Database {
	if (building) throw new Error('The database is not available during the build.');
	return (instance ??= open());
}
