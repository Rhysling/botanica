import { getDb } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

// Health check for Fly: the app is up and the database answers.
export const GET: RequestHandler = () => {
	getDb().prepare('SELECT 1').get();
	return new Response('ok', { headers: { 'cache-control': 'no-store' } });
};
