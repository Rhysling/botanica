import { error } from '@sveltejs/kit';
import { findListedPlantBySlug, findPlantBySlugForAdminPreview } from '#lib/server/plants.ts';
import { lineSplit } from '#lib/plants.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, parent, locals }) => {
	// Only listed, non-deleted plants are public. Admins may preview unlisted ones.
	let plant = findListedPlantBySlug(params.slug);
	let notListed = false;
	if (!plant && locals.user?.isAdmin) {
		const preview = findPlantBySlugForAdminPreview(params.slug);
		if (preview) {
			plant = preview;
			notListed = !preview.isListed;
		}
	}
	if (!plant) error(404, 'Plant not found.');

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
		notListed,
		noindex: notListed,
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
