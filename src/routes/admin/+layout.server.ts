import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	// hooks.server.ts already sends visitors away; this is a second check.
	if (!locals.user?.isAdmin) error(404, 'Not found.');
	return {
		// Admin pages are never indexed and have no canonical URL.
		noindex: true,
		canonical: undefined
	};
};
