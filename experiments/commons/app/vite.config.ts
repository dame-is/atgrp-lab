import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	],
	// OAuth's loopback clients send people back to 127.0.0.1, so the dev
	// server listens there, on a port that doesn't move.
	server: { host: '127.0.0.1', port: 5173, strictPort: true }
});
