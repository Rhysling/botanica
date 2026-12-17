// Old URLs and access checks, at the HTTP level. Read-only.
import { test, expect } from './fixtures.ts';

const noFollow = { maxRedirects: 0 };

async function firstListedSlug(request: import('@playwright/test').APIRequestContext) {
	const xml = await (await request.get('/sitemap.xml')).text();
	return xml.match(/\/plants\/([a-z0-9-]+)<\/loc>/)![1];
}

test('old /plant/{slug} permalinks move to /plants/{slug}', async ({ request }) => {
	const slug = await firstListedSlug(request);
	const res = await request.get(`/plant/${slug}`, noFollow);
	expect(res.status()).toBe(301);
	expect(new URL(res.headers().location, 'http://x').pathname).toBe(`/plants/${slug}`);
});

test('old /plant goes to the plant list', async ({ request }) => {
	const res = await request.get('/plant', noFollow);
	expect(res.status()).toBe(301);
	expect(res.headers().location).toMatch(/\/plants$/);
});

test('old /plant/{slug} for an unknown plant is 404, not a redirect', async ({ request }) => {
	expect((await request.get('/plant/no-such-plant-zz', noFollow)).status()).toBe(404);
});

for (const [from, to] of [
	['/plant-admin', '/admin/plants'],
	['/plant-availability', '/admin/availability'],
	['/calendar-admin', '/admin/calendar'],
	['/links-admin', '/admin/links'],
	['/user-admin', '/admin/users'],
	['/color-cards', '/admin/color-cards'],
	['/pic-audit', '/admin/pic-audit']
]) {
	test(`old ${from} moves to ${to}`, async ({ request }) => {
		const res = await request.get(from, noFollow);
		expect(res.status()).toBe(301);
		expect(res.headers().location).toMatch(new RegExp(`${to}$`));
	});
}

test('admin pages send visitors to sign in', async ({ request }) => {
	const res = await request.get('/admin/plants?q=a', noFollow);
	expect([302, 303, 307]).toContain(res.status());
	expect(res.headers().location).toBe(`/signin?next=${encodeURIComponent('/admin/plants?q=a')}`);
});

test('a form post from another site is refused', async ({ request }) => {
	const res = await request.post('/signin', {
		...noFollow,
		headers: { origin: 'https://evil.example', 'content-type': 'application/x-www-form-urlencoded' },
		data: 'email=someone%40example.com'
	});
	expect(res.status()).toBe(403);
});
