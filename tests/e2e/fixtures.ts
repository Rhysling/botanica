import fs from 'node:fs';
import { test as base, expect } from '@playwright/test';

/** Written by prepare.ts for local runs; undefined against a deployed site. */
export type E2eInfo = {
	adminEmail: string;
	adminPassword: string;
	bigPlant: { plantId: number; slug: string; genus: string };
	editPlant: { plantId: number; slug: string; genus: string; species: string };
	unlistedPlant: { plantId: number; slug: string; genus: string; species: string };
	uploadFile: string;
};

// Read when a test runs: test files are loaded before the web server (and prepare.ts) starts.
export function e2eInfo(): E2eInfo {
	return JSON.parse(fs.readFileSync('.e2e/info.json', 'utf8'));
}

/** Every test fails if the page throws or logs an error to the console. */
export const test = base.extend<{ pageErrors: void }>({
	pageErrors: [
		async ({ page }, use) => {
			const errors: string[] = [];
			// Cloudflare adds its Web Analytics beacon on botanicaplants.com; tracker blockers stop
			// it. Not part of the app, so its load errors are ignored.
			const thirdParty = /^https:\/\/static\.cloudflareinsights\.com\//;
			page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
			page.on('console', (m) => {
				// A 404 page load is expected where a test asks for one.
				if (m.type() !== 'error' || /status of 404/.test(m.text())) return;
				if (thirdParty.test(m.location().url) || thirdParty.test(m.text())) return;
				errors.push(`console: ${m.text()}`);
			});
			await use();
			expect(errors, 'browser errors').toEqual([]);
		},
		{ auto: true }
	]
});

export { expect };

/** Signs in through the form. Staff accounts need the password. */
export async function signIn(page: import('@playwright/test').Page, email: string, password?: string, next = '/') {
	await page.goto(`/signin?next=${encodeURIComponent(next)}`);
	await page.locator('#login-email').fill(email);
	if (password) await page.locator('#login-pw').fill(password);
	await page.getByRole('button', { name: 'Go' }).click();
}
