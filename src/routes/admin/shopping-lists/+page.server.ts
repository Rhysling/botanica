import { error, fail } from '@sveltejs/kit';
import { getShoppingList, listShoppingLists, setListClosed } from '#lib/server/admin/shopping-lists.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	// Closed lists are included unless ?closed=0 (as before).
	const includeClosed = url.searchParams.get('closed') !== '0';
	const listParam = url.searchParams.get('list');
	if (listParam) {
		const detail = getShoppingList(Number(listParam));
		if (!detail) error(404, 'Shopping list not found.');
		return { title: 'Shopping Lists', includeClosed, detail, lists: [] };
	}
	return { title: 'Shopping Lists', includeClosed, detail: null, lists: listShoppingLists(includeClosed) };
};

export const actions: Actions = {
	closed: async ({ request }) => {
		const form = await request.formData();
		const wlId = Number(form.get('wlId'));
		if (!Number.isInteger(wlId) || wlId <= 0 || !getShoppingList(wlId)) return fail(400, { message: 'Unknown list.' });
		setListClosed(wlId, form.get('value') === '1');
		return {};
	}
};
