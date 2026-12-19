// Admin pages, on the local throwaway copy only (see prepare.ts). Runs in order: later
// tests rely on the sign-in and some on earlier edits.
import fs from 'node:fs';
import { test, expect, signIn, e2eInfo, type E2eInfo } from './fixtures.ts';

test.describe.configure({ mode: 'serial' });

let info: E2eInfo;
test.beforeAll(() => {
	info = e2eInfo();
});

// One signed-in browser context for the whole file.
let ctx: import('@playwright/test').BrowserContext;
let page: import('@playwright/test').Page;
test.beforeAll(async ({ browser }) => {
	ctx = await browser.newContext();
	page = await ctx.newPage();
	page.on('pageerror', (e) => {
		throw e;
	});
});
test.afterAll(async () => {
	await ctx.close();
});

test('wrong password is refused', async () => {
	await signIn(page, info.adminEmail, 'not-the-password', '/admin/plants');
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(page).toHaveURL(/\/signin/);
});

test('admin signs in and lands on the page asked for', async () => {
	await signIn(page, info.adminEmail, info.adminPassword, '/admin/plants');
	await expect(page).toHaveURL(/\/admin\/plants$/);
	await expect(page.locator('.admin-count')).toContainText(/\d+ plants?\./);
});

test('edit a plant: dialog, save, Escape', async () => {
	const p = info.editPlant;
	await page.goto(`/admin/plants?q=${encodeURIComponent(p.genus)}`);
	const row = page
		.locator('.plant')
		.filter({ hasText: `${p.genus} ${p.species}` })
		.first();
	await row.getByRole('link', { name: 'Edit Plant' }).click();

	const dialog = page.getByRole('dialog', { name: 'Add / Edit Plant' });
	await expect(dialog).toBeVisible();
	await expect(dialog.locator('#genus')).toHaveValue(p.genus);
	await dialog.locator('#notes').fill('E2E note');
	await dialog.locator('#flag').fill('zz');
	await dialog.getByRole('button', { name: 'Save' }).click();

	await expect(dialog).toBeHidden();
	await expect(row).toContainText('Notes: E2E note');
	await expect(row).toContainText('Flag: zz.');

	// Escape closes the dialog and drops ?edit= from the URL.
	await row.getByRole('link', { name: 'Edit Plant' }).click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(page).not.toHaveURL(/edit=/);
});

test('a required field is checked before saving', async () => {
	await page.goto(`/admin/plants?q=${encodeURIComponent(info.editPlant.genus)}&edit=${info.editPlant.plantId}`);
	const dialog = page.getByRole('dialog', { name: 'Add / Edit Plant' });
	await dialog.locator('#genus').fill('');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeVisible();
	expect(await dialog.locator('#genus').evaluate((i: HTMLInputElement) => i.validity.valid)).toBe(false);
	await page.keyboard.press('Escape');
});

test('set a price; the public page shows it', async ({ browser }) => {
	const p = info.editPlant;
	await page.goto(`/admin/availability?q=${encodeURIComponent(p.genus)}`);
	await page
		.locator('.item .name a')
		.filter({ hasText: `${p.genus} ${p.species}` })
		.first()
		.click();
	const dialog = page.locator('dialog[open]');
	await expect(dialog).toBeVisible();
	await dialog.locator('#price-2').fill('4.50');
	await dialog.locator('input[name="avail-2"]').check();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await expect(
		page
			.locator('.item')
			.filter({ hasText: `${p.genus} ${p.species}` })
			.first()
	).toContainText('$4.50');

	// A bad price is refused with a message.
	await page
		.locator('.item .name a')
		.filter({ hasText: `${p.genus} ${p.species}` })
		.first()
		.click();
	await dialog.locator('#price-3').fill('abc');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog.locator('#price-3')).toHaveAttribute('aria-invalid', 'true');
	await page.keyboard.press('Escape');

	const visitor = await browser.newPage();
	await visitor.goto(`/plants/${p.slug}`);
	await expect(visitor.locator('.availability')).toContainText('$4.50');
	await visitor.close();
});

test('unlist and relist a plant', async ({ browser }) => {
	const p = info.editPlant;
	await page.goto(`/admin/plants?q=${encodeURIComponent(p.genus)}`);
	const row = page
		.locator('.plant')
		.filter({ hasText: `${p.genus} ${p.species}` })
		.first();
	await row.getByRole('button', { name: 'Unlist' }).click();
	await expect(row.getByRole('button', { name: 'List', exact: true })).toBeVisible();

	// Visitors still see it by its URL, marked as not listed.
	const visitor = await browser.newPage();
	expect((await visitor.goto(`/plants/${p.slug}`))?.status()).toBe(200);
	await expect(visitor.getByText('This plant is not currently listed.')).toBeVisible();

	await page.goto(`/admin/plants?q=${encodeURIComponent(p.genus)}`);
	await row.getByRole('button', { name: 'List', exact: true }).click();
	await expect(row.getByRole('button', { name: 'Unlist' })).toBeVisible();
	expect((await visitor.goto(`/plants/${p.slug}`))?.status()).toBe(200);
	await expect(visitor.getByText('This plant is not currently listed.')).toHaveCount(0);
	await visitor.close();
});

test('an unlisted plant is shown by its URL, and its old permalink redirects', async ({ browser }) => {
	const slug = info.unlistedPlant.slug;
	const visitor = await browser.newPage();
	expect((await visitor.goto(`/plants/${slug}`))?.status()).toBe(200);
	await expect(visitor.getByText('This plant is not currently listed.')).toBeVisible();
	const res = await visitor.request.get(`/plant/${slug}`, { maxRedirects: 0 });
	expect(res.status()).toBe(301);
	expect(new URL(res.headers().location, 'http://x').pathname).toBe(`/plants/${slug}`);
	await visitor.close();
});

test('a deleted plant is 404 for visitors; an admin sees it and can undelete it', async ({ browser }) => {
	const p = info.unlistedPlant;
	await page.goto(`/admin/plants?q=${encodeURIComponent(p.genus)}`);
	const row = page
		.locator('.plant')
		.filter({ has: page.locator('.plantid-box', { hasText: new RegExp(`^${p.plantId}$`) }) });
	page.once('dialog', (d) => d.accept());
	await row.getByRole('button', { name: 'Delete Plant' }).click();
	await expect(page.getByText(`Deleted ${p.genus} ${p.species} (${p.plantId}).`)).toBeVisible();

	const visitor = await browser.newPage();
	expect((await visitor.goto(`/plants/${p.slug}`))?.status()).toBe(404);
	expect((await visitor.request.get(`/plant/${p.slug}`, { maxRedirects: 0 })).status()).toBe(404);

	await page.goto(`/plants/${p.slug}`);
	await expect(page.getByText('This plant is deleted.')).toBeVisible();
	await page.getByRole('button', { name: 'Undelete' }).click();
	await expect(page.getByText('This plant is not currently listed.')).toBeVisible();
	await expect(page).toHaveURL(new RegExp(`/plants/${p.slug}$`));

	expect((await visitor.goto(`/plants/${p.slug}`))?.status()).toBe(200);
	await visitor.close();
});

test('the Deleted filter lists deleted plants, which can be undeleted there', async () => {
	const p = info.unlistedPlant;
	const q = `q=${encodeURIComponent(p.genus)}`;
	const rowOf = () =>
		page.locator('.plant').filter({ has: page.locator('.plantid-box', { hasText: new RegExp(`^${p.plantId}$`) }) });

	await page.goto(`/admin/plants?${q}`);
	page.once('dialog', (d) => d.accept());
	await rowOf().getByRole('button', { name: 'Delete Plant' }).click();
	await expect(rowOf()).toHaveCount(0);

	await page.goto(`/admin/plants?${q}&deleted=1`);
	await expect(page.getByLabel('Deleted', { exact: true })).toBeChecked();
	await expect(rowOf().getByText('Deleted', { exact: true })).toBeVisible();
	await expect(rowOf().getByRole('link', { name: 'Edit Plant' })).toHaveCount(0);
	await rowOf().getByRole('button', { name: 'Undelete Plant' }).click();
	await expect(page.getByText(`Undeleted ${p.genus} ${p.species} (${p.plantId}). It is not listed.`)).toBeVisible();
	await expect(rowOf()).toHaveCount(0);

	// Back in the normal list, unlisted. Clear the remembered filter for later tests.
	await page.goto(`/admin/plants?${q}`);
	await expect(rowOf().getByRole('button', { name: 'List', exact: true })).toBeVisible();
	await page.goto('/admin/plants?clear=1');
});

test('plant list has a second pager at the bottom that matches the top one', async () => {
	await page.goto('/admin/plants?clear=1');
	const bottom = page.getByRole('navigation', { name: 'Pages, bottom of list' });
	await bottom.getByRole('link', { name: 'Next page' }).click();
	await expect(page).toHaveURL(/page=2/);
	await expect(page.getByRole('navigation', { name: 'Pages', exact: true }).getByLabel('Page')).toHaveValue('2');
	await expect(bottom.getByLabel('Page')).toHaveValue('2');
	await page.goto('/admin/plants?clear=1');
});

test('add a calendar event; it shows on the calendar and home page', async ({ browser }) => {
	await page.goto('/admin/calendar');
	await page.getByRole('link', { name: 'Add' }).click();
	const dialog = page.getByRole('dialog', { name: 'Add / Edit Calendar Item' });
	await expect(dialog).toBeVisible();
	const next = new Date(Date.now() + 86_400_000 * 30).toISOString().slice(0, 10);
	await dialog.locator('#beginDate').fill(next);
	await dialog.locator('#eventTime').fill('10 to 2');
	await dialog.locator('#title').fill('E2E Plant Sale');
	await dialog.locator('#description').fill('<b>Bold</b> text<script>alert(1)</script>');
	await dialog.locator('#location').fill('Test Garden');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.locator('.item').filter({ hasText: 'E2E Plant Sale' })).toBeVisible();

	const visitor = await browser.newPage();
	await visitor.goto('/calendar');
	const ev = visitor.locator('main').getByText('E2E Plant Sale');
	await expect(ev).toBeVisible();
	await expect(visitor.locator('main b', { hasText: 'Bold' })).toBeVisible();
	expect(await visitor.locator('main script').count()).toBe(0);
	await visitor.goto('/');
	await expect(visitor.locator('.card-calendar')).toContainText('E2E Plant Sale');
	await visitor.close();
});

test('add a link, then delete it', async ({ browser }) => {
	await page.goto('/admin/links');
	await page.getByRole('link', { name: 'Add' }).click();
	const dialog = page.locator('dialog[open]');
	await dialog.locator('#title').fill('E2E Link');
	await dialog.locator('#url').fill('https://example.com/e2e');
	await dialog.locator('#sortOrder').fill('1');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	const visitor = await browser.newPage();
	await visitor.goto('/links');
	await expect(visitor.getByRole('heading', { name: 'E2E Link' })).toBeVisible();
	await expect(visitor.getByRole('link', { name: 'https://example.com/e2e' })).toBeVisible();

	const item = page
		.locator('main')
		.getByText('https://example.com/e2e')
		.locator('xpath=ancestor::*[.//a[text()="Edit"]][1]');
	await item.getByRole('link', { name: 'Edit' }).click();
	await dialog.locator('input[name="isDeleted"]').check();
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();

	await visitor.goto('/links');
	await expect(visitor.getByRole('heading', { name: 'E2E Link' })).toHaveCount(0);
	await visitor.close();
});

test('Color Cards: download a Word file, then kill the flag', async () => {
	await page.goto('/admin/color-cards');
	const row = page.locator('tr').filter({ hasText: 'Kill Flag zz' });
	await expect(row).toBeVisible();

	const [download] = await Promise.all([
		page.waitForEvent('download'),
		row.getByRole('link', { name: 'Make Cards' }).click()
	]);
	expect(download.suggestedFilename()).toMatch(/\.docx$/);
	const bytes = fs.readFileSync((await download.path())!);
	expect(bytes.subarray(0, 2).toString()).toBe('PK');

	page.once('dialog', (d) => d.accept());
	await row.getByRole('button', { name: 'Kill Flag zz' }).click();
	await expect(page.locator('tr').filter({ hasText: 'Kill Flag zz' })).toHaveCount(0);
});

test('pictures: upload a big picture, then delete it', async () => {
	const p = info.bigPlant;
	await page.goto(`/admin/plants/${p.plantId}/pictures`);
	const gallery = page.locator('h3:has-text("Big Pictures") + .gallery figure img');
	const before = await gallery.count();

	await page.locator('form.drop').last().locator('input[type="file"]').setInputFiles(info.uploadFile);
	await expect(page.getByRole('status')).toBeVisible();
	await expect(gallery).toHaveCount(before + 1);
	const added = gallery.last();
	await expect.poll(() => added.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);

	// Not a JPEG: refused.
	await page
		.locator('form.drop')
		.last()
		.locator('input[type="file"]')
		.setInputFiles({
			name: 'note.jpg',
			mimeType: 'image/jpeg',
			buffer: Buffer.from('not a picture')
		});
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(gallery).toHaveCount(before + 1);

	// Too big: refused before uploading, with a message; the page stays put.
	const tooBig = new Promise<string>((resolve) =>
		page.once('dialog', (d) => {
			resolve(d.message());
			void d.accept();
		})
	);
	await page
		.locator('form.drop')
		.last()
		.locator('input[type="file"]')
		.setInputFiles({ name: 'huge.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(15 * 1024 * 1024 + 1) });
	expect(await tooBig).toMatch(/^That file is too big/);
	await expect(page.getByRole('heading', { name: 'Big Pictures' })).toBeVisible();
	await expect(gallery).toHaveCount(before + 1);

	page.once('dialog', (d) => d.accept());
	await page
		.locator('h3:has-text("Big Pictures") + .gallery figure')
		.last()
		.getByRole('button', { name: 'Delete' })
		.click();
	await expect(gallery).toHaveCount(before);
});

test('pic audit and users pages load', async () => {
	await page.goto('/admin/pic-audit');
	await expect(page.getByRole('heading', { name: /^Orphans:/ })).toBeVisible();
	await expect(page.getByRole('heading', { name: /^Missing:/ })).toBeVisible();

	await page.goto('/admin/users');
	await page.locator('#q').fill('e2e-admin');
	await page.getByRole('button', { name: 'Go' }).click();
	await expect(page.locator('table.admin-table tbody tr')).toHaveCount(1);
	await expect(page.locator('table.admin-table')).toContainText(info.adminEmail);
});

test('sign out ends admin access', async () => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
	await page.goto('/admin/plants');
	await expect(page).toHaveURL(/\/signin\?next=/);
});

test('a customer account cannot open admin pages', async () => {
	await signIn(page, 'e2e-customer@example.com', undefined, '/admin/plants');
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
	await page.goto('/admin/users');
	await expect(page).not.toHaveURL(/\/admin/);
});
