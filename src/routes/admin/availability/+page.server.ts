import { error, fail, redirect } from '@sveltejs/kit';
import {
	availabilitySearch,
	findPriceSummaries,
	getPriceMatrix,
	parseAvailabilityQuery,
	potSizeIds,
	priceProblem,
	savePriceMatrix
} from '#lib/server/admin/prices.ts';
import type { Actions, PageServerLoad } from './$types';

type EnteredCells = Record<number, { price: string; isAvailable: boolean }>;

const PER_PAGE = 25;

export const load: PageServerLoad = ({ url }) => {
	const query = parseAvailabilityQuery(url.searchParams);
	const { items, total } = findPriceSummaries(query, PER_PAGE);
	const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
	if (query.page > pages) redirect(303, `/admin/availability?${availabilitySearch({ ...query, page: pages })}`);

	const edit = Number(url.searchParams.get('edit'));
	let editing = null;
	if (Number.isInteger(edit) && edit > 0) {
		const m = getPriceMatrix(edit);
		if (!m) error(404, 'Plant not found.');
		editing = { plantId: edit, ...m };
	}

	return {
		title: 'Plant Availability',
		query,
		search: availabilitySearch(query),
		items,
		total,
		pages,
		editing
	};
};

export const actions: Actions = {
	save: async ({ request, url }) => {
		const form = await request.formData();
		const plantId = Number(form.get('plantId'));
		if (!Number.isInteger(plantId) || plantId <= 0 || !getPriceMatrix(plantId)) {
			return fail(400, {
				plantId: 0,
				cells: {} as EnteredCells,
				errors: { form: 'Unknown plant.' } as Record<string, string>
			});
		}

		const cells = potSizeIds().map((potSizeId) => ({
			potSizeId,
			price: String(form.get(`price-${potSizeId}`) ?? '').trim(),
			isAvailable: form.get(`avail-${potSizeId}`) === 'on'
		}));
		const errors: Record<string, string> = {};
		for (const c of cells) {
			const p = priceProblem(c.price);
			if (p) errors[c.potSizeId] = p;
		}
		if (Object.keys(errors).length) {
			return fail(400, {
				plantId,
				cells: Object.fromEntries(
					cells.map((c) => [c.potSizeId, { price: c.price, isAvailable: c.isAvailable }])
				) as EnteredCells,
				errors
			});
		}

		savePriceMatrix(plantId, cells);
		const search = availabilitySearch(parseAvailabilityQuery(url.searchParams));
		redirect(303, '/admin/availability' + (search ? '?' + search : ''));
	}
};
