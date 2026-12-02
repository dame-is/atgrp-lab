import node from '@sveltejs/adapter-node';
import vercel from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// Vercel sets VERCEL=1 in its builds. Everywhere else (locally, Docker, any
// host with a disk) the app is a plain Node server.
const adapter = process.env.VERCEL ? vercel() : node();

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter
		})
	],
	// OAuth's loopback clients send people back to 127.0.0.1, so the dev
	// server listens there, on a port that doesn't move.
	server: { host: '127.0.0.1', port: 5173, strictPort: true }
});
