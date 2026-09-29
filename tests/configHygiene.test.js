import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// `import.meta.url` is mangled by Vitest's transform, so paths resolve from the
// Vitest root (repo root).
const REPO_ROOT = process.cwd();
const PACKAGE_PATH = join(REPO_ROOT, 'package.json');
const VITE_CONFIG_PATH = join(REPO_ROOT, 'vite.config.js');
const VITEST_CONFIG_PATH = join(REPO_ROOT, 'vitest.config.js');
const CI_WORKFLOW_PATH = join(REPO_ROOT, '.github', 'workflows', 'ci.yml');

const REQUIRED_SCRIPTS = ['dev', 'build', 'test', 'lint', 'policy'];
const PROHIBITED_DEV_DEPENDENCIES = ['jsdom'];

async function readJson(path) {
	return JSON.parse(await readFile(path, 'utf-8'));
}

describe('Config Hygiene', () => {
	it('declares no runtime dependencies at all', async () => {
		const pkg = await readJson(PACKAGE_PATH);

		expect(Object.keys(pkg)).not.toContain('dependencies');
	});

	it('exposes the required scripts', async () => {
		const pkg = await readJson(PACKAGE_PATH);

		for (const name of REQUIRED_SCRIPTS) {
			expect(pkg.scripts[name]).toBeTypeOf('string');
		}
	});

	it('does not depend on an unused jsdom', async () => {
		const pkg = await readJson(PACKAGE_PATH);
		const devDeps = Object.keys(pkg.devDependencies || {});

		for (const name of PROHIBITED_DEV_DEPENDENCIES) {
			expect(devDeps).not.toContain(name);
		}
	});

	it('keeps test configuration out of vite.config.js', async () => {
		const source = await readFile(VITE_CONFIG_PATH, 'utf-8');

		expect(source).not.toMatch(/^\s*test\s*:/m);
	});

	it('keeps vitest.config.js as the single test config on happy-dom', async () => {
		const source = await readFile(VITEST_CONFIG_PATH, 'utf-8');

		expect(source).toMatch(/^\s*test\s*:/m);
		expect(source).toMatch(/environment\s*:\s*['"]happy-dom['"]/);
		expect(source).not.toMatch(/environment\s*:\s*['"]jsdom['"]/);
	});

	it('empties the outDir so builds are repeatable', async () => {
		const source = await readFile(VITE_CONFIG_PATH, 'utf-8');

		expect(source).toMatch(/emptyOutDir\s*:\s*true/);
	});

	it('has a CI workflow that installs with a frozen lockfile', async () => {
		await expect(stat(CI_WORKFLOW_PATH)).resolves.toBeTruthy();

		const source = await readFile(CI_WORKFLOW_PATH, 'utf-8');

		expect(source).toContain('bun install --frozen-lockfile');
		expect(source).toContain('bun run lint');
		expect(source).toContain('bun run test');
		expect(source).toContain('bun run build');
		expect(source).toContain('bun run policy');
		expect(source).toMatch(/timeout-minutes\s*:/);
	});
});
