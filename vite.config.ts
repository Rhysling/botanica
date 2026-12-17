import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// Build stamp shown in the footer, e.g. 20261217-142530 (same format as the old app).
const d = new Date();
const two = (n: number) => String(n).padStart(2, '0');
const buildStamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			version: { name: buildStamp }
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
