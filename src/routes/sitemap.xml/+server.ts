import { SITE_URL } from '$app/env/private';
import { listedSlugs } from '#lib/server/plants.ts';
import type { RequestHandler } from './$types';

const PAGES = ['/', '/plants', '/calendar', '/links', '/about', '/contact'];

export const GET: RequestHandler = () => {
	const urls = [
		...PAGES.map((p) => `<url><loc>${SITE_URL}${p}</loc></url>`),
		...listedSlugs().map((p) => {
			const lastmod =
				/^\d{4}-\d{2}-\d{2}/.test(p.lastUpdate) && !p.lastUpdate.startsWith('1900')
					? `<lastmod>${p.lastUpdate.slice(0, 10)}</lastmod>`
					: '';
			return `<url><loc>${SITE_URL}/plants/${xmlEscape(encodeURIComponent(p.slug))}</loc>${lastmod}</url>`;
		})
	];

	const xml =
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
		urls.join('\n') +
		'\n</urlset>\n';

	return new Response(xml, {
		headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' }
	});
};

function xmlEscape(s: string): string {
	return s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
}
