// Public pages. Read-only, so these also run against a deployed site (BASE_URL).
import { test, expect } from './fixtures.ts';

test('home page shows the featured plant and next sale', async ({ page }) => {
	const res = await page.goto('/');
	expect(res?.status()).toBe(200);
	await expect(page.getByRole('heading', { name: /^(No )?Featured Plant$/ })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Next Plant Sale' })).toBeVisible();
	await expect(page).toHaveTitle(/Botanica/);
});

test('plant list: pages, search and no-match message', async ({ page }) => {
	await page.goto('/plants');
	const names = page.locator('#plant-list h2');
	await expect(names.first()).toBeVisible();
	expect(await names.count()).toBeLessThanOrEqual(25);
	const firstName = (await names.first().innerText()).trim();

	const page2 = page.locator('.pager').first().getByRole('link', { name: '2', exact: true });
	if (await page2.count()) {
		await page2.click();
		await expect(page).toHaveURL(/[?&]page=2/);
		await expect(names.first()).not.toHaveText(firstName);
	}

	const genus = firstName.split(/\s+/)[0];
	await page.goto('/plants');
	await page.locator('input[name="q"]').first().fill(genus);
	await page.getByRole('button', { name: 'Go' }).first().click();
	await expect(page).toHaveURL(new RegExp(`[?&]q=${encodeURIComponent(genus)}`));
	await expect(names.first()).toContainText(genus);

	await page.locator('input[name="q"]').first().fill('zzqqxx-no-such-plant');
	await page.getByRole('button', { name: 'Go' }).first().click();
	await expect(page.getByText('No plants match.')).toBeVisible();
});

test('plant page: name, picture and canonical link', async ({ page }) => {
	await page.goto('/plants');
	const link = page.locator('#plant-list h2 a').first();
	const name = (await link.innerText()).trim();
	await link.click();
	await expect(page).toHaveURL(/\/plants\/[a-z0-9-]+$/);
	const genus = name.split(/\s+/)[0];
	await expect(page.locator('article.plant h2')).toContainText(genus);

	const img = page.locator('article.plant .top img');
	await expect(img).toBeVisible();
	expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);

	const path = new URL(page.url()).pathname;
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://botanicaplants.com${path}`);
});

test('larger pictures open in a dialog and close with Escape', async ({ page }) => {
	await page.goto('/plants');
	const button = page.locator('#plant-list button.pic').first();
	test.skip(!(await button.count()), 'no plant on the first page has large pictures');
	await button.click();
	const dialog = page.locator('dialog[open]');
	await expect(dialog).toBeVisible();
	const img = dialog.locator('img');
	await expect(img).toBeVisible();
	await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
	await page.keyboard.press('Escape');
	await expect(page.locator('dialog[open]')).toHaveCount(0);
});

for (const [path, heading] of [
	['/calendar', /calendar|events|plant sales/i],
	['/links', /links/i],
	['/about', /about|botanica/i],
	['/contact', /contact|botanica/i]
] as const) {
	test(`${path} page loads`, async ({ page }) => {
		const res = await page.goto(path);
		expect(res?.status()).toBe(200);
		await expect(page).toHaveTitle(heading);
	});
}

test('links page lists outside links', async ({ page }) => {
	await page.goto('/links');
	expect(await page.locator('main a[href^="http"]').count()).toBeGreaterThan(0);
});

test('unknown plant is a 404 page', async ({ page }) => {
	const res = await page.goto('/plants/no-such-plant-zz');
	expect(res?.status()).toBe(404);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('the store is off', async ({ request }) => {
	expect((await request.get('/shopping-list')).status()).toBe(404);
});

test('sitemap lists plant pages on the primary host', async ({ request }) => {
	const res = await request.get('/sitemap.xml');
	expect(res.status()).toBe(200);
	expect(await res.text()).toMatch(/<loc>https:\/\/botanicaplants\.com\/plants\/[a-z0-9-]+<\/loc>/);
});

test('only botanicaplants.com is indexed', async ({ request, baseURL }) => {
	const res = await request.get('/');
	if (new URL(baseURL!).host === 'botanicaplants.com') expect(res.headers()['x-robots-tag']).toBeUndefined();
	else expect(res.headers()['x-robots-tag']).toContain('noindex');
});
