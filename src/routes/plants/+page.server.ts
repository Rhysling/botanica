import { redirect } from '@sveltejs/kit';
import { findListedPlants } from '#lib/server/plants.ts';
import { parsePlantQuery, plantsUrl, PLANTS_PER_PAGE } from '#lib/plant-query.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, parent }) => {
	const query = parsePlantQuery(url.searchParams);

	// Tidy URLs from the no-JavaScript form (f=1&full=1...) into the short form.
	if (url.searchParams.has('f')) redirect(303, plantsUrl(query));

	const { siteUrl } = await parent();
	const { plants, total } = findListedPlants(query, query.page, PLANTS_PER_PAGE);
	const pages = Math.max(Math.ceil(total / PLANTS_PER_PAGE), 1);

	// A page number past the end (e.g. after narrowing the filter) goes to the last page.
	if (query.page > pages) redirect(303, plantsUrl({ ...query, page: pages }));

	return {
		title: 'Botanica Plants',
		description:
			'Rare, choice, and unusual perennials from Botanica, Seattle: Northwest natives, shade and drought-tolerant plants, with current availability.',
		query,
		plants,
		total,
		pages,
		canonical: siteUrl + (query.page > 1 ? `/plants?page=${query.page}` : '/plants')
	};
};
