import { error, redirect } from '@sveltejs/kit';
import { findPlantBySlug } from '#lib/server/plants.ts';
import type { RequestHandler } from './$types';

// Old permalinks: /plant/{slug} -> /plants/{slug} (permanent), for any plant that is not deleted,
// so the redirect can't be used to discover deleted plants.
export const GET: RequestHandler = ({ params }) => {
	const plant = findPlantBySlug(params.slug);
	if (!plant || plant.isDeleted) error(404, 'Plant not found.');
	redirect(301, `/plants/${encodeURIComponent(plant.slug)}`);
};
