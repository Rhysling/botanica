import { error } from '@sveltejs/kit';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { config } from '#lib/server/config.ts';
import type { RequestHandler } from './$types';

// Plant pictures from the pictures folder (on Fly: /data/plantpics).
// Filenames carry a version key (p0001_02_220418-122523.jpg), so they can be cached for a year.
const NAME = /^p\d{4}_\d{2}_\d{6}-\d{6}\.jpg$/;

export const GET: RequestHandler = async ({ params, request }) => {
	if (!NAME.test(params.file)) error(404, 'Not found');

	const file = path.join(config.picsDir, params.file);
	let stat: fs.Stats;
	try {
		stat = await fs.promises.stat(file);
	} catch {
		error(404, 'Not found');
	}
	if (!stat.isFile()) error(404, 'Not found');

	const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
	const headers = {
		'Content-Type': 'image/jpeg',
		'Cache-Control': 'public, max-age=31536000, immutable',
		ETag: etag,
		'Last-Modified': stat.mtime.toUTCString()
	};

	if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });

	const body = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
	return new Response(body, { headers: { ...headers, 'Content-Length': String(stat.size) } });
};
