// Plant-picture backup, by hand (the running app also does this nightly; see src/lib/server/backup).
//
//   npm run pics:sync                    copy every picture the bucket lacks (never deletes)
//   npm run pics:sync -- --restore       copy back every picture missing on the volume
//   npm run pics:sync -- --dry-run       report only
//
// Options: --dir <pictures folder> (default $PICS_DIR or $DATA_DIR/plantpics or ./data/plantpics).
// Reads BUCKET_NAME, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3 and AWS_REGION
// (set on Fly by `fly storage create`), or BACKUP_DIR for a local folder.
// On Fly:  fly ssh console -C "npm run pics:sync"

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { backupTargetFrom, restorePics, syncPics } from '../src/lib/server/backup/pics.ts';

if (fs.existsSync('.env')) process.loadEnvFile('.env');

const { values: args } = parseArgs({
	options: {
		dir: { type: 'string' },
		restore: { type: 'boolean', default: false },
		'dry-run': { type: 'boolean', default: false }
	}
});

const dir = path.resolve(args.dir ?? process.env.PICS_DIR ?? path.join(process.env.DATA_DIR || './data', 'plantpics'));
const target = backupTargetFrom(process.env);
if (!target) {
	console.error('Set BUCKET_NAME (and the AWS_* variables) or BACKUP_DIR.');
	process.exit(1);
}
const dryRun = args['dry-run'];
const note = dryRun ? ' (dry run: nothing changed)' : '';

if (args.restore) {
	const n = await restorePics(dir, target, { dryRun });
	console.log(`Restored ${n} pictures from ${target.name} to ${dir}${note}.`);
} else {
	const r = await syncPics(dir, target, { dryRun });
	console.log(
		`Synced ${dir} to ${target.name}${note}: ${r.uploaded} copied, ${r.failed} failed, ${r.remoteOnly} only in the backup.`
	);
	if (r.firstError) console.log(`First error: ${r.firstError}`);
	if (r.failed) process.exit(1);
}
