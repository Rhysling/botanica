import { defineEnvVars } from '@sveltejs/kit/env';

// Environment variables, read when the app starts. Server-only unless marked public.
// Locally they come from .env (see .env.example); on Fly from fly.toml [env] and secrets.
export const variables = defineEnvVars({
	DATA_DIR: {
		description: 'Folder holding botanica.db. On Fly: the volume, /data. Default ./data',
		schema: (v) => v || './data'
	},
	PICS_DIR: {
		description: 'Folder holding plant pictures. Default $DATA_DIR/plantpics',
		schema: (v) => v || undefined
	},
	SITE_URL: {
		description:
			'Public origin used in canonical links, the sitemap and social tags. Default https://botanicaplants.com',
		schema: (v) => (v || 'https://botanicaplants.com').replace(/\/+$/, '')
	},
	STORE_ENABLED: {
		description: 'Set to "true" to turn on the online shopping list. Default off.',
		schema: (v) => v === 'true'
	},
	TAX_RATE: {
		description: 'Sales tax rate for shopping-list estimates, as a fraction. Default 0.1025 (10.25%)',
		schema: (v) => {
			const n = v ? Number(v) : 0.1025;
			if (!Number.isFinite(n) || n < 0 || n >= 1)
				throw new Error(`TAX_RATE must be a fraction such as 0.1025, not "${v}".`);
			return n;
		}
	},
	SHOPPING_LIST_CC: {
		description: 'Who gets a copy of each emailed shopping list. Default "Pamela Harlow <pamela@polson.com>"',
		schema: (v) => v || 'Pamela Harlow <pamela@polson.com>'
	},
	SHOPPING_LIST_BCC: {
		description: 'Optional blind copy of each emailed shopping list.',
		schema: (v) => v || undefined
	},
	MAILGUN_API_KEY: {
		description: 'Mailgun API key (secret). When unset, emails are written to the server log instead of sent.',
		schema: (v) => v || undefined
	},
	MAILGUN_DOMAIN: {
		description: 'Mailgun sending domain. Default polson.com',
		schema: (v) => v || 'polson.com'
	},
	MAILGUN_BASE_URL: {
		description: 'Mailgun API base URL. Default https://api.mailgun.net/v3',
		schema: (v) => (v || 'https://api.mailgun.net/v3').replace(/\/+$/, '')
	},
	MAIL_FROM: {
		description: 'From address for emails. Default "Botanica <pamela@polson.com>"',
		schema: (v) => v || 'Botanica <pamela@polson.com>'
	}
});
