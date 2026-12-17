import { getDb } from '#lib/server/db/index.ts';
import type { PageServerLoad } from './$types';

// Placeholder until phase 3: proves the app can read the database.
export const load: PageServerLoad = () => {
	const db = getDb();
	const listed = db.prepare('SELECT count(*) FROM vwListedPlants').pluck().get() as number;
	return { listed };
};
