// Backup of plant pictures to the Tigris bucket (S3 API), beside Litestream's database copy.
// No SvelteKit imports, so scripts/sync-pics.ts can use it.
//
// Picture files never change once written (each upload gets a new name), so the backup is
// add-only: a file is copied once, under plantpics/{file name}, and is never deleted from the
// bucket, even when Pic Audit moves it to orphans/ on the volume. Restoring copies back every
// file the volume lacks.

import {
	GetObjectCommand,
	ListObjectsV2Command,
	NoSuchKey,
	PutObjectCommand,
	S3Client
} from '@aws-sdk/client-s3';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

export const PIC_PREFIX = 'plantpics/';
/** Picture files: p0001_02_220418-122523.jpg */
export const PIC_FILE = /^p\d{4}_\d{2}_\d{6}-\d{6}\.jpg$/;

export interface BackupTarget {
	/** For messages, e.g. 's3://bucket/plantpics/'. */
	readonly name: string;
	put(name: string, bytes: Buffer): Promise<void>;
	/** The file's bytes, or null if the target lacks it. */
	get(name: string): Promise<Buffer | null>;
	/** Every picture in the target, with its size in bytes. */
	list(): Promise<Map<string, number>>;
}

export class S3Target implements BackupTarget {
	readonly name: string;
	private readonly bucket: string;
	private readonly client: Pick<S3Client, 'send'>;

	// (No parameter properties: scripts run this file with Node's type stripping.)
	constructor(bucket: string, client: Pick<S3Client, 'send'>) {
		this.bucket = bucket;
		this.client = client;
		this.name = `s3://${bucket}/${PIC_PREFIX}`;
	}

	async put(name: string, bytes: Buffer): Promise<void> {
		await this.client.send(
			new PutObjectCommand({ Bucket: this.bucket, Key: PIC_PREFIX + name, Body: bytes, ContentType: 'image/jpeg' })
		);
	}

	async get(name: string): Promise<Buffer | null> {
		try {
			const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: PIC_PREFIX + name }));
			return r.Body ? Buffer.from(await r.Body.transformToByteArray()) : null;
		} catch (e) {
			if (e instanceof NoSuchKey || (e as { name?: string }).name === 'NoSuchKey') return null;
			throw e;
		}
	}

	async list(): Promise<Map<string, number>> {
		const out = new Map<string, number>();
		let token: string | undefined;
		do {
			const page = await this.client.send(
				new ListObjectsV2Command({ Bucket: this.bucket, Prefix: PIC_PREFIX, ContinuationToken: token })
			);
			for (const o of page.Contents ?? []) {
				if (o.Key) out.set(o.Key.slice(PIC_PREFIX.length), o.Size ?? 0);
			}
			token = page.IsTruncated ? page.NextContinuationToken : undefined;
		} while (token);
		return out;
	}
}

/** A folder standing in for the bucket (local tests): files under {dir}/plantpics/. */
export class DirTarget implements BackupTarget {
	readonly name: string;
	private readonly root: string;
	constructor(dir: string) {
		this.root = path.join(dir, PIC_PREFIX);
		this.name = this.root;
	}
	async put(name: string, bytes: Buffer): Promise<void> {
		await fsp.mkdir(this.root, { recursive: true });
		await fsp.writeFile(path.join(this.root, name), bytes);
	}
	async get(name: string): Promise<Buffer | null> {
		try {
			return await fsp.readFile(path.join(this.root, name));
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
			throw e;
		}
	}
	async list(): Promise<Map<string, number>> {
		const out = new Map<string, number>();
		if (!fs.existsSync(this.root)) return out;
		for (const f of await fsp.readdir(this.root)) out.set(f, (await fsp.stat(path.join(this.root, f))).size);
		return out;
	}
}

export type BackupEnv = {
	BUCKET_NAME?: string;
	AWS_ENDPOINT_URL_S3?: string;
	AWS_REGION?: string;
	BACKUP_DIR?: string;
};

/**
 * The configured target: BUCKET_NAME (with the AWS_* variables `fly storage create` sets) for
 * Tigris, or BACKUP_DIR for a folder. Null when neither is set: backups are off (local dev).
 * The SDK reads AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY itself.
 */
export function backupTargetFrom(env: BackupEnv): BackupTarget | null {
	if (env.BUCKET_NAME) {
		const client = new S3Client({
			endpoint: env.AWS_ENDPOINT_URL_S3 || 'https://fly.storage.tigris.dev',
			region: env.AWS_REGION || 'auto'
		});
		return new S3Target(env.BUCKET_NAME, client);
	}
	if (env.BACKUP_DIR) return new DirTarget(env.BACKUP_DIR);
	return null;
}

/** Picture files on the volume: the folder itself and orphans/, by name. */
function localPics(picsDir: string): Map<string, string> {
	const out = new Map<string, string>();
	for (const dir of [path.join(picsDir, 'orphans'), picsDir]) {
		if (!fs.existsSync(dir)) continue;
		for (const f of fs.readdirSync(dir)) if (PIC_FILE.test(f)) out.set(f, path.join(dir, f));
	}
	return out;
}

export type SyncReport = { uploaded: number; failed: number; firstError?: string; remoteOnly: number };

/** Copy every local picture the target lacks (or holds at another size). Never deletes. */
export async function syncPics(picsDir: string, target: BackupTarget, { dryRun = false } = {}): Promise<SyncReport> {
	const remote = await target.list();
	const local = localPics(picsDir);
	const report: SyncReport = { uploaded: 0, failed: 0, remoteOnly: 0 };
	for (const [name, file] of local) {
		const size = fs.statSync(file).size;
		if (remote.get(name) === size) continue;
		try {
			if (!dryRun) await target.put(name, await fsp.readFile(file));
			report.uploaded++;
		} catch (e) {
			report.failed++;
			report.firstError ??= `${name}: ${e instanceof Error ? e.message : String(e)}`;
		}
	}
	report.remoteOnly = [...remote.keys()].filter((n) => PIC_FILE.test(n) && !local.has(n)).length;
	return report;
}

/** Copy back every picture in the target that the volume lacks. Returns how many. */
export async function restorePics(picsDir: string, target: BackupTarget, { dryRun = false } = {}): Promise<number> {
	const local = localPics(picsDir);
	await fsp.mkdir(picsDir, { recursive: true });
	let restored = 0;
	for (const name of (await target.list()).keys()) {
		if (!PIC_FILE.test(name) || local.has(name)) continue;
		if (!dryRun) {
			const bytes = await target.get(name);
			if (!bytes) continue;
			const final = path.join(picsDir, name);
			await fsp.writeFile(final + '.restoring', bytes);
			await fsp.rename(final + '.restoring', final);
		}
		restored++;
	}
	return restored;
}
