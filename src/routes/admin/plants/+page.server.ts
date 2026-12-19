import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import {
	deletePlant,
	findPlantsForAdmin,
	getPlantForAdmin,
	parsePlantAdminQuery,
	plantAdminSearch,
	readPlantForm,
	savePlant,
	setFeatured,
	setListed,
	undeletePlant
} from '#lib/server/admin/plants.ts';
import type { Actions, PageServerLoad } from './$types';

const PER_PAGE = 25;
const COOKIE = 'plant_admin_filter';
const COOKIE_PATH = '/admin/plants';
const FILTER_KEYS = ['type', 'q', 'flag', 'listed', 'nwn', 'deleted', 'recent', 'page'];

export const load: PageServerLoad = ({ url, cookies }) => {
	const sp = url.searchParams;

	// The last filter is remembered; ?clear=1 forgets it.
	if (sp.has('clear')) {
		cookies.delete(COOKIE, { path: COOKIE_PATH });
		redirect(303, '/admin/plants');
	}
	const hasFilter = FILTER_KEYS.some((k) => sp.has(k));
	if (!hasFilter) {
		const saved = cookies.get(COOKIE);
		const restored = saved ? plantAdminSearch(parsePlantAdminQuery(new URLSearchParams(saved))) : '';
		if (restored) {
			const edit = sp.get('edit');
			redirect(303, `/admin/plants?${restored}${edit ? `&edit=${encodeURIComponent(edit)}` : ''}`);
		}
	}

	const query = parsePlantAdminQuery(sp);
	if (hasFilter) {
		const remember = plantAdminSearch({ ...query, page: 1 });
		if (remember) {
			cookies.set(COOKIE, remember, {
				path: COOKIE_PATH,
				httpOnly: true,
				sameSite: 'lax',
				secure: !dev,
				maxAge: 60 * 60 * 24 * 30
			});
		} else {
			cookies.delete(COOKIE, { path: COOKIE_PATH });
		}
	}

	const { plants, total } = findPlantsForAdmin(query, PER_PAGE);
	const pages = Math.max(Math.ceil(total / PER_PAGE), 1);
	if (query.page > pages) redirect(303, `/admin/plants?${plantAdminSearch({ ...query, page: pages })}`);

	const edit = sp.get('edit');
	const editing = edit === 'new' ? ('new' as const) : edit ? (getPlantForAdmin(Number(edit)) ?? null) : null;

	return {
		title: 'Plant Admin',
		query,
		search: plantAdminSearch(query),
		plants,
		total,
		pages,
		editing
	};
};

function backTo(url: URL): string {
	const search = plantAdminSearch(parsePlantAdminQuery(url.searchParams));
	return '/admin/plants' + (search ? '?' + search : '');
}

function readId(form: FormData): number {
	const id = Number(form.get('plantId'));
	return Number.isInteger(id) && id > 0 ? id : 0;
}

export const actions: Actions = {
	save: async ({ request, url }) => {
		const form = await request.formData();
		const plantId = form.get('plantId') === 'new' ? 0 : readId(form);
		if (plantId === 0 && form.get('plantId') !== 'new') return fail(400, { message: 'Unknown plant.' });

		const { values, errors } = readPlantForm(form);
		if (Object.keys(errors).length) return fail(400, { plantId, values, errors });

		try {
			savePlant(plantId, values);
		} catch (e) {
			console.error(e);
			return fail(500, { plantId, values, errors: { form: 'The plant could not be saved. See the server log.' } });
		}
		redirect(303, backTo(url));
	},

	delete: async ({ request }) => {
		const plantId = readId(await request.formData());
		if (!plantId) return fail(400, { message: 'Unknown plant.' });
		const p = getPlantForAdmin(plantId);
		deletePlant(plantId);
		return { message: p ? `Deleted ${p.genus} ${p.species} (${plantId}).` : 'Deleted.' };
	},

	// Posted from this list or from the deleted plant's own page (return=plant), which it goes back to.
	undelete: async ({ request }) => {
		const form = await request.formData();
		const plantId = readId(form);
		if (!plantId) return fail(400, { message: 'Unknown plant.' });
		const p = undeletePlant(plantId);
		if (!p) return fail(404, { message: 'No deleted plant with that id.' });
		if (form.get('return') === 'plant') redirect(303, `/plants/${encodeURIComponent(p.slug)}`);
		return { message: `Undeleted ${p.genus} ${p.species} (${plantId}). It is not listed.` };
	},

	list: async ({ request }) => {
		const form = await request.formData();
		const plantId = readId(form);
		if (!plantId) return fail(400, { message: 'Unknown plant.' });
		setListed(plantId, form.get('value') === '1');
		return {};
	},

	feature: async ({ request }) => {
		const form = await request.formData();
		const plantId = readId(form);
		if (!plantId) return fail(400, { message: 'Unknown plant.' });
		setFeatured(plantId, form.get('value') === '1');
		return {};
	}
};
