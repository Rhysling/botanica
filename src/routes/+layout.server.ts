import { SITE_URL, STORE_ENABLED } from '$app/env/private';
import { openListCount } from '#lib/server/shopping-list.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ url, locals }) => {
	return {
		siteUrl: SITE_URL,
		storeEnabled: STORE_ENABLED,
		/** Default canonical URL; pages may return their own `canonical`. */
		canonical: SITE_URL + url.pathname,
		user: locals.user
			? { fullName: locals.user.fullName, email: locals.user.email, isAdmin: locals.user.isAdmin }
			: null,
		/** Items on the signed-in user's open shopping list (store only). */
		listCount: STORE_ENABLED && locals.user ? openListCount(locals.user.userId) : 0
	};
};
