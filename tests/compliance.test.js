import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// `import.meta.url` is mangled by Vitest's transform, so every path is resolved
// from `process.cwd()` (the repo root when Vitest runs from here).
const REPO_ROOT = process.cwd();
const SRC_DIR = join(REPO_ROOT, 'src');
const TODOAPP_DIR = join(REPO_ROOT, 'src', 'todoapp');

// Directories that can hold generated or vendored code. `src/todoapp/node_modules`
// exists only because Vite caches there; scanning it would produce phantom hits.
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.vite']);
const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.html']);

// High-level UI frameworks / virtual-DOM runtimes the project is forbidden from
// depending on (RQ12, AQ1). Matched against the *package name* of every import
// specifier, so `react-dom/client`, `@vue/runtime-dom` and `@angular/core` are
// all caught. Add to this list rather than weakening `isProhibitedPackage`.
const PROHIBITED_PACKAGES = [
	'react',
	'react-dom',
	'react-native',
	'preact',
	'@preact/signals',
	'vue',
	'ng',
	'angular',
	'svelte',
	'sveltekit',
	'@sveltejs/kit',
	'lit',
	'lit-element',
	'lit-html',
	'@lit/reactive-element',
	'solid-js',
	'solid-primitives',
	'@solidjs/router',
	'alpinejs',
	'htmx.org',
	'jquery',
	'jquery-ui',
	'backbone',
	'underscore',
	'ember',
	'ember-source',
	'knockout',
	'knockout-mapping',
	'riot',
	'riotjs',
	'riot-tag',
	'inferno',
	'inferno-hyperscript',
	'qwik',
	'@builder.io/qwik',
	'marko',
	'@stencil/core',
	'hyperapp',
	'mithril',
	'mithril.js',
	'molten',
	'blitz',
	'redom',
	'snabbdom',
	'vdom',
	'virtual-dom',
	'polymer',
	'aurelia',
	'@aurelia/kernel',
	'next',
	'nuxt',
	'@angular/core',
	'@vue/runtime-core',
];

// Static `import`/`export ... from 'x'`, bare side-effect `import 'x'`,
// dynamic `import('x')` and CommonJS-style `require('x')`.
const SPECIFIER_PATTERNS = [
	/\bfrom\s*['"]([^'"\n]+)['"]/g,
	/\bimport\s*['"]([^'"\n]+)['"]/g,
	/\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
	/\brequire\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
];

// Direct HTML-serialising sinks. The framework claims a no-VDOM render path that
// mutates nodes surgically (AQ20); none of these may appear in `src/`.
const HTML_SINK_PATTERNS = [
	{ pattern: /\.\s*innerHTML\s*=(?!=)/g, label: 'innerHTML assignment' },
	{ pattern: /\.\s*outerHTML\s*=(?!=)/g, label: 'outerHTML assignment' },
	{
		pattern: /\[\s*['"]\s*(?:inner|outer)HTML\s*['"]\s*\]\s*=(?!=)/g,
		label: 'computed innerHTML assignment',
	},
	{ pattern: /\bdocument\s*\.\s*write(?:ln)?\s*\(/g, label: 'document.write' },
];

/**
 * Remove comments only. Import specifiers *are* string literals, so the source
 * has to keep its strings intact for specifier extraction to work.
 *
 * Imperfect on purpose: a regex literal containing `//` or a quote can confuse
 * the line-comment pass. `src/` contains no regex literals, and the failure mode
 * is a missed specifier, not a phantom one, because every remaining candidate is
 * still validated against `PROHIBITED_PACKAGES`.
 */
function stripComments(source) {
	return source.replace(/\/\*[\S\s]*?\*\//g, ' ').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

/**
 * Remove comments *and* string/template literal contents, replacing each with an
 * empty pair of quotes. This is what keeps the DOM-sink guard from false-positives
 * on prose: a comment or a string like `'use innerHTML instead'` disappears
 * entirely, so only real code positions are scanned.
 *
 * Same regex-literal caveat as `stripComments`. Template literals are treated as
 * fully opaque, so an assignment hidden inside a `${...}` would be missed; no such
 * construct exists in `src/` and adding one should be caught in review, not here.
 */
function stripCommentsAndStrings(source) {
	return stripComments(source)
		.replace(/'(?:\\[\S\s]|[^'\\\n])*'/g, "''")
		.replace(/"(?:\\[\S\s]|[^"\\\n])*"/g, '""')
		.replace(/`(?:\\[\S\s]|[^`\\])*`/g, '``');
}

async function collectCodeFiles(dir) {
	const entries = await readdir(dir, { withFileTypes: true });
	const files = [];

	for (const entry of entries) {
		const full = join(dir, entry.name);

		if (entry.isDirectory()) {
			if (SKIP_DIRS.has(entry.name)) continue;
			files.push(...(await collectCodeFiles(full)));
			continue;
		}

		if (CODE_EXTENSIONS.has(extname(entry.name))) {
			files.push(full);
		}
	}

	return files;
}

async function loadSources(dir) {
	const files = await collectCodeFiles(dir);
	return Promise.all(files.map(async (file) => ({ file, source: await readFile(file, 'utf-8') })));
}

function label(file) {
	return relative(REPO_ROOT, file);
}

/** Reduce a bare specifier to its package name: `@vue/runtime-dom` -> `@vue/runtime-dom`, `@vue/x` -> `@vue/x`. */
function packageNameOf(specifier) {
	const normalized = specifier.trim().toLowerCase();
	if (normalized === '') return '';

	const segments = normalized.split('/');
	return normalized.startsWith('@') ? segments.slice(0, 2).join('/') : segments[0];
}

function isProhibitedPackage(specifier) {
	const normalized = specifier.trim().toLowerCase();

	// Relative paths, absolute paths, `node:`/URL specifiers can never be packages.
	if (
		normalized.startsWith('.') ||
		normalized.startsWith('/') ||
		normalized.startsWith('node:') ||
		normalized.startsWith('#') ||
		/^[a-z][a-z0-9+.-]*:/i.test(normalized)
	) {
		return false;
	}

	const name = packageNameOf(normalized);
	return PROHIBITED_PACKAGES.some((pkg) => name === pkg || name.startsWith(`${pkg}/`));
}

/** Every import specifier in `source`, including dynamic `import()` and `require()`. */
function importedSpecifiers(source) {
	const found = [];
	const code = stripComments(source);

	for (const pattern of SPECIFIER_PATTERNS) {
		pattern.lastIndex = 0;
		for (const match of code.matchAll(pattern)) {
			found.push(match[1]);
		}
	}

	return found;
}

function findSinkViolations(sources) {
	const violations = [];

	for (const { file, source } of sources) {
		const code = stripCommentsAndStrings(source);

		for (const { pattern, label: sinkLabel } of HTML_SINK_PATTERNS) {
			pattern.lastIndex = 0;
			if (pattern.test(code)) {
				violations.push(`${label(file)}: ${sinkLabel}`);
			}
		}
	}

	return violations;
}

function findRawMatches(sources, pattern) {
	const violations = [];

	for (const { file, source } of sources) {
		const code = stripCommentsAndStrings(source);
		pattern.lastIndex = 0;
		if (pattern.test(code)) {
			violations.push(label(file));
		}
	}

	return violations;
}

describe('Framework Compliance Guardrails', () => {
	it('should have zero runtime dependencies (RQ12, AQ1)', async () => {
		const pkgPath = join(process.cwd(), 'package.json');
		const pkgContent = await readFile(pkgPath, 'utf-8');
		const pkg = JSON.parse(pkgContent);

		const dependencies = pkg.dependencies || {};
		const depCount = Object.keys(dependencies).length;

		expect(depCount).toBe(0);
	});

	it('should not use prohibited frameworks (RQ12, AQ1)', async () => {
		const pkgPath = join(process.cwd(), 'package.json');
		const pkgContent = await readFile(pkgPath, 'utf-8');
		const pkg = JSON.parse(pkgContent);

		const prohibited = [
			'react',
			'vue',
			'@vue',
			'svelte',
			'angular',
			'@angular',
			'lit',
			'preact',
			'solid-js',
			'jquery',
		];

		const allDeps = [
			...Object.keys(pkg.dependencies || {}),
			...Object.keys(pkg.devDependencies || {}),
		];

		const found = allDeps.filter((dep) => prohibited.some((p) => dep.toLowerCase().includes(p)));

		expect(found).toEqual([]);
	});

	describe('source-level guardrails', () => {
		it('should not import a high-level framework anywhere under src/ (RQ12, AQ1)', async () => {
			const sources = await loadSources(SRC_DIR);

			expect(sources.length).toBeGreaterThan(0);

			const violations = [];

			for (const { file } of sources) {
				const source = await readFile(file, 'utf-8');
				for (const specifier of importedSpecifiers(source)) {
					if (isProhibitedPackage(specifier)) {
						violations.push(`${label(file)} imports "${specifier}"`);
					}
				}
			}

			expect(violations).toEqual([]);
		});

		it('should not use innerHTML/outerHTML/document.write under src/ (AQ20)', async () => {
			const sources = await loadSources(SRC_DIR);

			expect(findSinkViolations(sources)).toEqual([]);
		});

		it('should not call addEventListener under src/todoapp/ (RQ13)', async () => {
			const sources = await loadSources(TODOAPP_DIR);

			// The framework itself owns the single `addEventListener` call site
			// (src/framework/dom.js); the app must use declarative `on*` bindings.
			expect(findRawMatches(sources, /\baddEventListener\b/g)).toEqual([]);
		});
	});
});
