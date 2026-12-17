import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	],
	server: {
		port: 5050,
		watch: {
			// Keep the dev server from watching the database and the 1 GB of plant pictures.
			ignored: ['**/data/**', '**/public/plantpics/**', '**/legacy/**']
		}
	},
	ssr: {
		// Native module: load from node_modules at runtime, never bundle.
		external: ['better-sqlite3']
	}
});
