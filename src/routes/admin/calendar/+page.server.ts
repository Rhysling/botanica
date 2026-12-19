import { error, fail, redirect } from '@sveltejs/kit';
import { getCalendarItem, listCalendar, readCalendarForm, saveCalendarItem } from '#lib/server/admin/calendar.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const futureOnly = url.searchParams.get('future') === '1';
	const edit = url.searchParams.get('edit');
	let editing = null;
	if (edit === 'new') {
		editing = 'new' as const;
	} else if (edit) {
		editing = getCalendarItem(Number(edit)) ?? null;
		if (!editing) error(404, 'Calendar item not found.');
	}
	return { title: 'Calendar Admin', futureOnly, items: listCalendar(futureOnly), editing };
};

export const actions: Actions = {
	save: async ({ request, url }) => {
		const form = await request.formData();
		const raw = form.get('itemId');
		const itemId = raw === 'new' ? 0 : Number(raw);
		if (!Number.isInteger(itemId) || itemId < 0 || (itemId > 0 && !getCalendarItem(itemId))) {
			return fail(400, {
				itemId: -1,
				values: null,
				errors: { form: 'Unknown calendar item.' } as Record<string, string>
			});
		}

		const { values, errors } = readCalendarForm(form);
		if (Object.keys(errors).length) return fail(400, { itemId, values, errors });

		saveCalendarItem(itemId, values);
		redirect(303, url.searchParams.get('future') === '1' ? '/admin/calendar?future=1' : '/admin/calendar');
	}
};
