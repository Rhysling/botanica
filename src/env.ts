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
	}
});
