import { error, fail } from '@sveltejs/kit';
import { getPlantForAdmin, parsePlantAdminQuery, plantAdminSearch } from '#lib/server/admin/plants.ts';
import {
	MAX_PICTURE_BYTES,
	deletePicture,
	listPictures,
	looksLikeJpeg,
	savePicture
} from '#lib/server/admin/pictures.ts';
import type { Actions, PageServerLoad } from './$types';

function plantIdFrom(param: string): number {
	const id = Number(param);
	return Number.isInteger(id) && id > 0 ? id : 0;
}

export const load: PageServerLoad = ({ params, url }) => {
	const plantId = plantIdFrom(params.id);
	const plant = plantId ? getPlantForAdmin(plantId) : undefined;
	const pictures = plantId ? listPictures(plantId) : undefined;
	if (!plant || !pictures) error(404, 'Plant not found.');

	// Where "Back" goes: the plant list with its filter, or Pic Audit.
	const from = url.searchParams.get('from');
	const back =
		from === 'audit'
			? { href: '/admin/pic-audit', label: 'Back to Pic Audit' }
			: (() => {
					const s = plantAdminSearch(parsePlantAdminQuery(new URLSearchParams(url.searchParams.get('back') ?? '')));
					return { href: '/admin/plants' + (s ? '?' + s : ''), label: 'Back to Plant Admin' };
				})();

	return {
		title: 'Edit Pictures',
		plant: { plantId: plant.plantId, genus: plant.genus, species: plant.species, slug: plant.slug },
		pictures,
		back,
		maxMb: MAX_PICTURE_BYTES / 1024 / 1024
	};
};

export const actions: Actions = {
	upload: async ({ params, request }) => {
		const plantId = plantIdFrom(params.id);
		if (!plantId || !getPlantForAdmin(plantId)) return fail(404, { error: 'Plant not found.' });

		const form = await request.formData();
		const isSmall = form.get('type') === 'sm';
		const file = form.get('file');
		if (!(file instanceof File) || file.size === 0) return fail(400, { error: 'Choose a picture to upload.' });
		if (file.size > MAX_PICTURE_BYTES) {
			return fail(400, { error: `That file is too big (most is ${MAX_PICTURE_BYTES / 1024 / 1024} MB).` });
		}
		const bytes = new Uint8Array(await file.arrayBuffer());
		if (!looksLikeJpeg(bytes)) return fail(400, { error: "Can only take 'jpg' or 'jpeg' files." });

		try {
			const picId = await savePicture(plantId, isSmall, bytes);
			return { message: isSmall ? 'Small picture saved.' : `Big picture ${picId} saved.` };
		} catch (e) {
			console.error(e);
			return fail(500, { error: 'The picture could not be saved. See the server log.' });
		}
	},

	delete: async ({ params, request }) => {
		const plantId = plantIdFrom(params.id);
		const picId = Number((await request.formData()).get('picId'));
		if (!plantId || !Number.isInteger(picId) || picId < 0) return fail(400, { error: 'Unknown picture.' });
		if (!deletePicture(plantId, picId)) return fail(404, { error: 'That picture is already gone.' });
		return { message: picId === 0 ? 'Small picture removed.' : `Big picture ${picId} removed.` };
	}
};
