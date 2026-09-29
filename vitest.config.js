import { defineConfig } from 'vitest/config';

// Single source of truth for the test runner.
// `vite.config.js` is Vite-only (root / server / build) and MUST NOT contain a
// `test` block: Vitest would inherit `root: 'src/todoapp'` from it and relocate
// the test root, only finding tests via a `../../tests/**` glob that escapes it.
//
// Environment is `happy-dom`, matching the DOM APIs the suites are written
// against (e.g. `section.todoapp` selectors) and the devDependency actually
// installed. `jsdom` is not installed and must not be reintroduced here.
export default defineConfig({
	test: {
		environment: 'happy-dom',
		include: ['tests/**/*.test.js'],
		passWithNoTests: false,
	},
});
