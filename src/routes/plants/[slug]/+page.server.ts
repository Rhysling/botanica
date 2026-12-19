import { error } from '@sveltejs/kit';
import { findPlantBySlug } from '#lib/server/plants.ts';
import { lineSplit } from '#lib/plants.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, parent, locals }) => {
	// Every plant is shown by its URL, listed or not, except deleted plants, which only admins see.
	const found = findPlantBySlug(params.slug);
	const isAdmin = locals.user?.isAdmin === true;
	if (!found || (found.isDeleted && !isAdmin)) error(404, 'Plant not found.');
	const { isListed, isDeleted, ...plant } = found;
	const status = isDeleted ? ('deleted' as const) : !isListed ? ('unlisted' as const) : null;

	const { siteUrl } = await parent();
	const name = `${plant.genus} ${plant.species}`;
	const [line1, line2] = lineSplit(plant.genus, plant.species);
	const habit = [plant.plantZone, plant.plantSize, plant.plantType].filter(Boolean).join(' ');

	return {
		title: 'Plant',
		docTitle: `${name} - Botanica`,
		description: truncate([plant.family, plant.description, habit].filter(Boolean).join('. '), 160),
		canonical: `${siteUrl}/plants/${plant.slug}`,
		ogImage: siteUrl + plant.smallPic,
		plant,
		status,
		noindex: status !== null,
		name,
		line1,
		line2
	};
};

function truncate(s: string, max: number): string {
	const t = s.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	const cut = t.slice(0, max - 1);
	return cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length) + '…';
}
