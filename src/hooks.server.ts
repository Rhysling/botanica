import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { SITE_URL } from '$app/env/private';
import { purgeExpired, readSession } from '#lib/server/auth.ts';
import { startPictureBackups } from '#lib/server/backup/index.ts';

const site = new URL(SITE_URL);

// Old SPA admin paths -> new /admin paths.
const OLD_ADMIN_PATHS: Record<string, string> = {
	'/plant-admin': '/admin/plants',
	'/plant-availability': '/admin/availability',
	'/calendar-admin': '/admin/calendar',
	'/links-admin': '/admin/links',
	'/shopping-list-admin': '/admin/shopping-lists',
	'/user-admin': '/admin/users',
	'/color-cards': '/admin/color-cards',
	'/pic-audit': '/admin/pic-audit'
};

let lastPurge = 0;

export const init: ServerInit = () => {
	startPictureBackups();
};

export const handle: Handle = async ({ event, resolve }) => {
	// www.botanicaplants.com -> botanicaplants.com (done here, not in Cloudflare rules).
	// Only our own www host is redirected, and only to SITE_URL, so this is never an open redirect.
	const host = (event.request.headers.get('host') ?? '').toLowerCase();
	if (host === `www.${site.host}`) {
		redirect(301, site.origin + event.url.pathname + event.url.search, { external: [site.origin] });
	}

	const path = event.url.pathname;
	if (OLD_ADMIN_PATHS[path]) redirect(301, OLD_ADMIN_PATHS[path]);

	// Hourly housekeeping of expired sessions and reset tokens.
	if (Date.now() - lastPurge > 3_600_000) {
		lastPurge = Date.now();
		purgeExpired();
	}

	event.locals.user = readSession(event.cookies);

	// Admin pages, actions and endpoints all live under /admin. Guarding here (not in a layout
	// load) also covers form actions and +server.ts handlers.
	if (path === '/admin' || path.startsWith('/admin/')) {
		if (!event.locals.user) redirect(303, `/signin?next=${encodeURIComponent(path + event.url.search)}`);
		if (!event.locals.user.isAdmin) redirect(303, '/');
	}

	const response = await resolve(event);

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	if (event.locals.user) response.headers.set('Cache-Control', 'private, no-store');
	// Only the real site is indexed; botanica.fly.dev (and any other host) is not.
	if (host !== site.host) response.headers.set('X-Robots-Tag', 'noindex, nofollow');

	return response;
};
