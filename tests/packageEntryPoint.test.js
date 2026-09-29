import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// `import.meta.url` is mangled by Vitest's transform, so every path is resolved
// from `process.cwd()` (the repo root when Vitest runs from here).
const REPO_ROOT = process.cwd();
const PACKAGE_PATH = join(REPO_ROOT, 'package.json');
const BARREL_RELATIVE_PATH = 'src/framework/index.js';
const FRAMEWORK_DOC_PATH = join(REPO_ROOT, 'docs', 'FRAMEWORK.md');
const SDS_DOC_PATH = join(REPO_ROOT, 'docs', 'SDS.md');

/**
 * The public API surface `src/framework/index.js` promises.
 *
 * Hardcoded on purpose: the point of the gate is to fail when the barrel and the
 * documented surface drift apart, which a "read the barrel and assert it equals
 * itself" check could never detect.
 */
const EXPECTED_PUBLIC_API = [
	'ECSWorld',
	'EventBus',
	'batch',
	'createApp',
	'createEffect',
	'createElement',
	'createLoop',
	'createRouter',
	'createRouterSignalSync',
	'createSignal',
	'createStore',
	'dispose',
	'getElementEffects',
	'mount',
	'registerEffect',
];

async function readJson(path) {
	return JSON.parse(await readFile(path, 'utf-8'));
}

async function readPkg() {
	return readJson(PACKAGE_PATH);
}

/**
 * Resolves an `exports`/`main` target against the repo root.
 *
 * @param {string} target - Path as written in `package.json`.
 * @returns {Promise<string>} Absolute path.
 */
function absolute(target) {
	return resolve(REPO_ROOT, target);
}

/**
 * Resolves a `package.json` target to an existing file, or explains why it cannot.
 *
 * A target containing `*` is a pattern, not a path, so it is expanded against the
 * files its directory prefix actually contains.
 *
 * @param {string} target - Path as written in `package.json`.
 * @returns {Promise<{ ok: boolean, reason?: string }>} Resolution verdict.
 */
async function resolvesToFile(target) {
	if (typeof target !== 'string' || !target.startsWith('./')) {
		return { ok: false, reason: `not a relative "./" target: ${JSON.stringify(target)}` };
	}

	if (target.includes('*')) {
		const star = target.indexOf('*');
		const prefix = target.slice(0, star);
		const pattern = new RegExp(
			`^${target
				.slice(star)
				.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
				.replace(/\*/g, '.*')}$`,
		);
		const dir = absolute(prefix);

		try {
			if (!(await stat(dir)).isDirectory()) {
				return { ok: false, reason: `pattern prefix is not a directory: ${prefix}` };
			}
		} catch {
			return { ok: false, reason: `pattern prefix does not exist: ${prefix}` };
		}

		const matches = (await readdir(dir)).filter((entry) => pattern.test(entry));
		if (matches.length === 0) {
			return { ok: false, reason: `pattern matches nothing: ${target}` };
		}

		return { ok: true };
	}

	try {
		const info = await stat(absolute(target));
		return info.isFile() ? { ok: true } : { ok: false, reason: `target is not a file: ${target}` };
	} catch {
		return { ok: false, reason: `target does not exist: ${target}` };
	}
}

describe('Package entry points (RQ11)', () => {
	it('declares an exports map whose "." entry points at the public barrel', async () => {
		const pkg = await readPkg();

		expect(pkg.exports).toBeTypeOf('object');
		expect(pkg.exports['.']).toBeTypeOf('string');
		expect(pkg.exports['.'].replace(/^\.\//, '')).toBe(BARREL_RELATIVE_PATH);
	});

	it('resolves every path named in exports to a real file on disk', async () => {
		const pkg = await readPkg();
		const entries = Object.entries(pkg.exports);

		expect(entries.length).toBeGreaterThan(0);

		const problems = [];
		for (const [subpath, target] of entries) {
			const result = await resolvesToFile(target);
			if (!result.ok) problems.push(`"${subpath}" -> ${target}: ${result.reason}`);
		}

		expect(problems).toEqual([]);
	});

	it('resolves "main", when present, to a real file on disk', async () => {
		const pkg = await readPkg();

		if (pkg.main === undefined) {
			// No `main` is legal for an `exports`-only package; the map above is the
			// gate in that case. Guard the guard so it cannot pass vacuously later.
			expect(pkg.exports).toBeTypeOf('object');
			return;
		}

		const result = await resolvesToFile(pkg.main);

		expect(result.ok, result.reason).toBe(true);
	});

	it('points ".", "./framework" and "main" at one and the same barrel', async () => {
		const pkg = await readPkg();

		expect(pkg.exports['.']).toBe(pkg.exports['./framework']);
		expect(pkg.main).toBe(pkg.exports['.']);
	});

	it('exposes the barrel under a wildcard subpath that reaches the framework modules', async () => {
		const pkg = await readPkg();

		expect(pkg.exports['./framework/*']).toBe('./src/framework/*');
		expect(pkg.exports['./package.json']).toBe('./package.json');
	});

	it('exports exactly the expected public names from the file "." resolves to', async () => {
		const pkg = await readPkg();
		const barrel = await import(absolute(pkg.exports['.']));
		const actual = Object.keys(barrel).sort();

		expect(actual).toEqual(EXPECTED_PUBLIC_API);
	});

	it('yields the same export set from every entry point that promises the barrel', async () => {
		const pkg = await readPkg();
		const root = await import(absolute(pkg.exports['.']));
		const framework = await import(absolute(pkg.exports['./framework']));
		const main = await import(absolute(pkg.main));

		// Distinct module instances would still be a packaging bug, so identity is
		// checked, not just the key list.
		expect(framework).toBe(root);
		expect(main).toBe(root);
	});

	it('re-exports each framework module through the barrel without dropping names', async () => {
		const barrel = await import(absolute(join(REPO_ROOT, BARREL_RELATIVE_PATH)));
		const modules = ['app.js', 'dom.js', 'ecs.js', 'events.js', 'router.js', 'store.js'];
		const missing = [];

		for (const file of modules) {
			const module = await import(absolute(join(REPO_ROOT, 'src', 'framework', file)));
			for (const name of Object.keys(module)) {
				// `_`-prefixed names are internal plumbing, not public API.
				if (name.startsWith('_')) continue;
				if (!(name in barrel)) missing.push(`${file} exports "${name}"`);
			}
		}

		expect(missing).toEqual([]);
	});

	it('ships the entry point inside the published "files" allow-list', async () => {
		const pkg = await readPkg();

		expect(Array.isArray(pkg.files)).toBe(true);
		expect(pkg.files).toContain('src/framework');

		for (const entry of pkg.files) {
			await expect(stat(absolute(entry)), `files entry "${entry}"`).resolves.toBeTruthy();
		}
	});

	it('has no runtime dependencies for an external consumer to pull in', async () => {
		const pkg = await readPkg();

		expect(Object.keys(pkg.dependencies ?? {}).length).toBe(0);
	});
});

describe('Documented public API surface (RQ11)', () => {
	/**
	 * Reports whether a document names a given API.
	 *
	 * A backticked token counts as naming an API when it *is* the name or when it
	 * starts with the name followed by `(` (the call-signature form used by the
	 * reference table, e.g. `` `createElement(tag, attrs, ...children)` ``). A plain
	 * word-boundary match is accepted too, so an un-backticked prose mention still
	 * counts and the check stays about coverage rather than punctuation.
	 *
	 * @param {string} name - API name.
	 * @param {string} source - Full document text.
	 * @returns {boolean} Whether the document names this API.
	 */
	function documents(name, source) {
		const identifiers = new Set();
		for (const match of source.matchAll(/`([^`\n]+)`/g)) {
			const token = match[1].trim();
			identifiers.add(token);
			identifiers.add(token.split('(')[0].trim());
		}

		if (identifiers.has(name)) return true;

		return new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(source);
	}

	it('documents every name the barrel exports', async () => {
		const barrel = await import(absolute(join(REPO_ROOT, BARREL_RELATIVE_PATH)));
		const names = Object.keys(barrel).sort();
		const docs = [
			['docs/FRAMEWORK.md', await readFile(FRAMEWORK_DOC_PATH, 'utf-8')],
			['docs/SDS.md', await readFile(SDS_DOC_PATH, 'utf-8')],
		];

		expect(names).toEqual(EXPECTED_PUBLIC_API);

		for (const [label, source] of docs) {
			const undocumented = names.filter((name) => !documents(name, source));

			expect(undocumented, `${label} must document every public name`).toEqual([]);
		}
	});

	it('documents the entry points an external consumer can import', async () => {
		const source = await readFile(FRAMEWORK_DOC_PATH, 'utf-8');

		for (const specifier of [
			'mini-framework',
			'mini-framework/framework',
			'mini-framework/framework/dom.js',
			'mini-framework/package.json',
		]) {
			expect(source, `docs/FRAMEWORK.md must document ${specifier}`).toContain(specifier);
		}
	});

	it('does not still claim the package is unimportable', async () => {
		const source = await readFile(FRAMEWORK_DOC_PATH, 'utf-8');

		expect(source).not.toMatch(/packaging gap/i);
		expect(source).not.toMatch(/cannot resolve until/i);
	});

	it('keeps every documented import example on a specifier that exists in the map', async () => {
		const pkg = await readPkg();
		const source = await readFile(FRAMEWORK_DOC_PATH, 'utf-8');
		const imported = [...source.matchAll(/\bfrom\s+'([^']+)'/g)].map((match) => match[1]);
		const framework = imported.filter((specifier) => specifier.startsWith('mini-framework'));
		const foreign = imported.filter(
			(specifier) =>
				!specifier.startsWith('.') &&
				!specifier.startsWith('node:') &&
				!specifier.startsWith('mini-framework'),
		);

		expect(framework.length).toBeGreaterThan(0);
		// The docs must not quietly import a third-party package or a Node builtin.
		expect(foreign).toEqual([]);

		for (const specifier of framework) {
			const rest = specifier.slice('mini-framework'.length);
			const subpath = rest === '' ? '.' : rest;

			expect(Object.keys(pkg.exports), `undocumented specifier: ${specifier}`).toContain(subpath);
		}
	});
});
