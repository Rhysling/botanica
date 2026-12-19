import { defineConfig, devices } from '@playwright/test';

// Browser tests (tests/e2e). Two ways to run:
//
//   npm run test:e2e
//     Builds the app and runs every test against a local server on a throwaway copy of the
//     data in .e2e/ (see tests/e2e/prepare.ts), with a test admin.
//
//   BASE_URL=https://botanica.fly.dev npx playwright test
//     Runs only the read-only public tests against a deployed site.
const remote = process.env.BASE_URL;
const PORT = 5151;

export default defineConfig({
	testDir: 'tests/e2e',
	workers: 1,
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	reporter: [['list']],
	use: {
		baseURL: remote || `http://localhost:${PORT}`,
		trace: 'retain-on-failure'
	},
	projects: [
		{ name: 'public', testMatch: /(public|redirects)\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
		...(remote ? [] : [{ name: 'admin', testMatch: /admin\.spec\.ts/, use: { ...devices['Desktop Chrome'] } }])
	],
	webServer: remote
		? undefined
		: {
				command: 'node tests/e2e/prepare.ts && node build',
				url: `http://localhost:${PORT}/healthz`,
				reuseExistingServer: false,
				timeout: 120_000,
				stdout: 'pipe',
				env: {
					PORT: String(PORT),
					// Plain http here; without ORIGIN the Node adapter assumes https and refuses form posts.
					ORIGIN: `http://localhost:${PORT}`,
					DATA_DIR: '.e2e/data',
					PICS_DIR: '.e2e/plantpics',
					SITE_URL: 'https://botanicaplants.com',
					STORE_ENABLED: 'false',
					// As on Fly (fly.toml): adapter-node refuses bodies over 512 KB by default, and pictures are bigger.
					BODY_SIZE_LIMIT: '16M',
					// No email is sent and nothing is backed up during tests.
					MAILGUN_API_KEY: '',
					BUCKET_NAME: '',
					BACKUP_DIR: ''
				}
			}
});
