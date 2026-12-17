import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { SITE_URL } from '$app/env/private';

const site = new URL(SITE_URL);

export const handle: Handle = async ({ event, resolve }) => {
	// www.botanicaplants.com -> botanicaplants.com (done here, not in Cloudflare rules).
	// Only our own www host is redirected, and only to SITE_URL, so this is never an open redirect.
	const host = (event.request.headers.get('host') ?? '').toLowerCase();
	if (host === `www.${site.host}`) {
		redirect(301, site.origin + event.url.pathname + event.url.search, { external: [site.origin] });
	}

	const response = await resolve(event);

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');

	return response;
};
