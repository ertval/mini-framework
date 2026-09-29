import { defineConfig } from 'vite';

// Vite-only config (root / server / build).
// Test configuration lives exclusively in vitest.config.js — do not add a `test`
// block here. With `root: 'src/todoapp'` a `test` block in this file would make
// Vitest inherit the app root and silently relocate the test root, which is
// exactly the duplicate-config trap this split exists to prevent.
export default defineConfig({
	root: 'src/todoapp',
	server: {
		port: 3000,
	},
	build: {
		outDir: '../../dist',
		// `outDir` is deliberately outside `root` so the build lands in the repo
		// root `dist/`. Vite refuses to empty an outDir outside root unless this
		// is set explicitly — without it, stale hashed assets accumulate forever.
		emptyOutDir: true,
	},
});
