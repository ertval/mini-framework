import { defineConfig } from 'vite';

export default defineConfig({
	root: 'src/todoapp',
	server: {
		port: 3000,
	},
	build: {
		outDir: '../../dist',
	},
	test: {
		include: ['tests/**/*.test.js', '../../tests/**/*.test.js'],
		environment: 'jsdom',
	},
});
