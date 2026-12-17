// Picture backups from the running app: each upload is copied to the bucket right away, and a
// full reconcile runs a couple of minutes after start and then nightly (03:15 Pacific), catching
// anything a failed copy missed. Off when no bucket is configured (local development).
// The database itself is backed up by Litestream (deploy/litestream.yml).

import path from 'node:path';
import fsp from 'node:fs/promises';
import { building, dev } from '$app/env';
import { config } from '../config.ts';
import { backupTargetFrom, syncPics, type BackupTarget } from './pics.ts';

let target: BackupTarget | null | undefined;

function getTarget(): BackupTarget | null {
	if (target === undefined) target = backupTargetFrom(process.env);
	return target;
}

/** Copy one new picture file to the bucket, without holding up the request. */
export function backupPictureSoon(file: string): void {
	const t = getTarget();
	if (!t) return;
	const name = path.basename(file);
	void fsp
		.readFile(file)
		.then((bytes) => t.put(name, bytes))
		.catch((e) => console.error(`Picture backup of ${name} failed (the nightly sync will retry):`, e));
}

async function reconcile(): Promise<void> {
	const t = getTarget();
	if (!t) return;
	try {
		const r = await syncPics(config.picsDir, t);
		const msg = `Picture backup: ${r.uploaded} copied to ${t.name}`;
		if (r.failed) console.error(`${msg}, ${r.failed} failed (first: ${r.firstError})`);
		else console.log(msg);
	} catch (e) {
		console.error('Picture backup failed:', e);
	}
}

/** Milliseconds until the next 03:15 in Pacific time. */
function untilNightly(now = new Date()): number {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-US', {
			timeZone: 'America/Los_Angeles',
			hour: 'numeric',
			minute: 'numeric',
			second: 'numeric',
			hourCycle: 'h23'
		})
			.formatToParts(now)
			.map((x) => [x.type, Number(x.value)])
	) as Record<string, number>;
	const nowSec = p.hour * 3600 + p.minute * 60 + p.second;
	const target = 3 * 3600 + 15 * 60;
	const sec = (target - nowSec + 86400) % 86400 || 86400;
	return sec * 1000;
}

let started = false;

/** Start the schedule (once, in the running server only). */
export function startPictureBackups(): void {
	if (started || building || dev || !getTarget()) return;
	started = true;
	setTimeout(reconcile, 2 * 60_000).unref();
	const nightly = () => {
		setTimeout(async () => {
			await reconcile();
			nightly();
		}, untilNightly()).unref();
	};
	nightly();
}
