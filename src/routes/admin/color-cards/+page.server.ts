import { fail } from '@sveltejs/kit';
import { flagSummaries, removeFlag } from '#lib/server/admin/color-cards.ts';
import { formatPacific } from '#lib/server/time.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	title: 'Color Cards',
	flags: flagSummaries().map((f) => ({ ...f, lastUpdateFormatted: formatPacific(f.lastUpdate) }))
});

export const actions: Actions = {
	unflag: async ({ request }) => {
		const flag = String((await request.formData()).get('flag') ?? '').trim();
		if (!flag || flag.length > 2) return fail(400, { message: 'Unknown flag.' });
		const n = removeFlag(flag);
		return { message: `Removed flag '${flag}' from ${n} plant${n === 1 ? '' : 's'}.` };
	}
};
