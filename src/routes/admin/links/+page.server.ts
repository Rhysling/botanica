import { error, fail, redirect } from '@sveltejs/kit';
import { getLink, listLinks, readLinkForm, saveLink } from '#lib/server/admin/links.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const includeDeleted = url.searchParams.get('deleted') === '1';
	const edit = url.searchParams.get('edit');
	let editing = null;
	if (edit === 'new') {
		editing = 'new' as const;
	} else if (edit) {
		editing = getLink(Number(edit)) ?? null;
		if (!editing) error(404, 'Link not found.');
	}
	return { title: 'Links Admin', includeDeleted, items: listLinks(includeDeleted), editing };
};

export const actions: Actions = {
	save: async ({ request, url }) => {
		const form = await request.formData();
		const raw = form.get('linkId');
		const linkId = raw === 'new' ? 0 : Number(raw);
		if (!Number.isInteger(linkId) || linkId < 0 || (linkId > 0 && !getLink(linkId))) {
			return fail(400, { linkId: -1, values: null, errors: { form: 'Unknown link.' } as Record<string, string> });
		}

		const { values, errors } = readLinkForm(form);
		if (Object.keys(errors).length) return fail(400, { linkId, values, errors });

		saveLink(linkId, values);
		redirect(303, url.searchParams.get('deleted') === '1' ? '/admin/links?deleted=1' : '/admin/links');
	}
};
