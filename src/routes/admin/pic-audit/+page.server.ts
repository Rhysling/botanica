import { moveOrphans, runAudit } from '#lib/server/admin/pictures.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const audit = await runAudit();
	return {
		title: 'Pic Audit',
		orphanCount: audit.orphanPicNames.length,
		orphanSample: audit.orphanPicNames.slice(0, 50),
		missingCount: audit.missingPicNames.length,
		plantsMissingPics: audit.plantsMissingPics,
		oldOrphanCount: audit.oldOrphanCount
	};
};

export const actions: Actions = {
	archive: async () => {
		const moved = await moveOrphans();
		return { message: `Moved ${moved} orphan picture${moved === 1 ? '' : 's'} to the orphans folder.` };
	}
};
