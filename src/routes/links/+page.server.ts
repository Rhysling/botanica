import { publicLinks } from '#lib/server/links.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	title: 'Interesting Links',
	description: 'Gardening and plant links recommended by Botanica.',
	links: publicLinks()
});
