import { error, redirect } from '@sveltejs/kit';
import { findListedPlantBySlug } from '#lib/server/plants.ts';
import type { RequestHandler } from './$types';

// Old permalinks: /plant/{slug} -> /plants/{slug} (permanent), for listed plants only,
// so the redirect can't be used to discover unlisted plants.
export const GET: RequestHandler = ({ params }) => {
	if (!findListedPlantBySlug(params.slug)) error(404, 'Plant not found.');
	redirect(301, `/plants/${encodeURIComponent(params.slug)}`);
};
