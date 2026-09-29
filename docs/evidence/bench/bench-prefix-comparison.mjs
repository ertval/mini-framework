/**
 * bench-prefix-comparison.mjs — before/after the A11 equality guards.
 *
 * Evidence for **AQ20** (docs/audit.md:55): the DOM-mutation count for one
 * `toggleTodo`, measured against BOTH the shipped `updateTodoItem` and the
 * pre-A11 version recovered from git history.
 *
 * Run: `node docs/evidence/bench/bench-prefix-comparison.mjs`
 *
 * NOT part of `bun run bench`
 * ---------------------------
 * This script shells out to `git show` (read-only) to recover
 * `src/todoapp/components/MainSection.js` as it was at commit `f5c2e97`, the
 * parent of the A11 commit `e36d5d0`. It therefore requires a git checkout with
 * that history present, and it writes a temporary file under the OS temp
 * directory. It is kept out of the `bench` script for that reason: the other
 * three benchmarks must run from the working tree alone.
 *
 * What it shows
 * -------------
 * The pre-A11 `updateTodoItem` wrote unconditionally; the shipped one guards
 * every write against the live DOM. The two probes are the same as in
 * `bench-list-delta.mjs` (prototype write probe + MutationObserver), applied to
 * both implementations, so the numbers are directly comparable to each other and
 * to that script.
 *
 * Caveat on the historical figure
 * -------------------------------
 * The A11 commit message records "803 DOM mutations to 6, and 1.70 ms to
 * 0.33 ms" at N=100. Those numbers came from an ad-hoc probe that no longer
 * exists in this repository, so they cannot be reproduced here. The figures
 * below are a FRESH measurement of the same two code paths, and they do not
 * match the commit message — see docs/evidence/AQ20-performance.md for why the
 * two sets of numbers differ and which is which.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
	fixed,
	installDom,
	instrumentDomWrites,
	log,
	measure,
	median,
	printTable,
} from './_harness.mjs';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const PRE_A11_COMMIT = 'f5c2e97';
const A11_COMMIT = 'e36d5d0';
const SIZES = [10, 50, 100, 500, 1000];
const WARMUP_TOGGLES = 3;
const TIMED_TOGGLES = 30;

installDom();

/**
 * Materialises the pre-A11 `MainSection.js` at an importable path.
 *
 * The historical file uses relative imports (`'../store.js'`), which would not
 * resolve from a temp directory, so the three import specifiers are rewritten to
 * absolute paths into the current working tree. Nothing else in the file is
 * changed.
 *
 * @returns {string} Absolute path to the recovered module.
 */
function recoverPreA11MainSection() {
	const source = execFileSync(
		'git',
		['show', `${PRE_A11_COMMIT}:src/todoapp/components/MainSection.js`],
		{
			cwd: REPO_ROOT,
			encoding: 'utf-8',
		},
	);

	const rewritten = source
		.replace("'../../framework/index.js'", `'${join(REPO_ROOT, 'src/framework/index.js')}'`)
		.replace("'../store.js'", `'${join(REPO_ROOT, 'src/todoapp/store.js')}'`)
		.replace("'./TodoItem.js'", `'${join(REPO_ROOT, 'src/todoapp/components/TodoItem.js')}'`);

	if (rewritten.includes("'../store.js'") || rewritten.includes("'../../framework/index.js'")) {
		throw new Error('bench-prefix-comparison: import rewriting failed; check the specifier shapes');
	}

	const dir = mkdtempSync(join(tmpdir(), 'mf-prefix-'));
	const file = join(dir, 'MainSection.js');
	writeFileSync(file, rewritten);
	return file;
}

const preA11Path = recoverPreA11MainSection();
const { MainSection: PreA11MainSection } = await import(preA11Path);
const { MainSection: PostA11MainSection } = await import(
	join(REPO_ROOT, 'src/todoapp/components/MainSection.js')
);
const { dispose } = await import(join(REPO_ROOT, 'src/framework/dom.js'));
const { FILTERS, resetTodoIdsForTest, todoStore, toggleTodo } = await import(
	join(REPO_ROOT, 'src/todoapp/store.js')
);

log('mini-framework — bench-prefix-comparison');
log(`node ${process.version} · before = ${PRE_A11_COMMIT} · after = ${A11_COMMIT} (working tree)`);
log(
	`warmup ${WARMUP_TOGGLES} toggles · timed ${TIMED_TOGGLES} toggles · ` +
		'first column is the prototype write probe, second is MutationObserver records',
);
log('');

/**
 * Mounts one variant, seeds N todos, measures a single `toggleTodo`, tears down.
 *
 * Teardown is mandatory. The todo store is a module-level singleton, and a
 * `MainSection` mount registers a list effect subscribed to it. Without a
 * teardown the NEXT variant's measurement is polluted: the surviving effect
 * still runs on every write and performs its own unconditional writes, which
 * is exactly what this script is trying to measure the absence of. The pre-A11
 * variant has no `createApp` to unmount through, so `dispose` is called on the
 * section directly.
 *
 * @param {() => Node} makeSection - Section factory for the variant under test.
 * @param {number} count - Number of todos to seed.
 * @returns {Promise<{ writes: number, records: number, medianMs: number }>}
 */
async function measureVariant(makeSection, count) {
	todoStore.setTodos([]);
	todoStore.setFilter(FILTERS.ALL);
	resetTodoIdsForTest(count + 1);
	document.body.replaceChildren();

	const container = document.createElement('div');
	document.body.appendChild(container);
	const section = makeSection();
	container.appendChild(section);

	todoStore.setTodos(
		Array.from({ length: count }, (_, index) => ({
			id: index + 1,
			text: `todo ${index + 1}`,
			completed: false,
		})),
	);

	for (let i = 0; i < WARMUP_TOGGLES; i += 1) {
		toggleTodo(1);
	}

	const probe = instrumentDomWrites();
	let writes;
	try {
		probe.reset();
		toggleTodo(1);
		writes = probe.count();
	} finally {
		probe.restore();
	}

	const records = [];
	const observer = new MutationObserver((mutations) => records.push(...mutations));
	observer.observe(container, {
		attributes: true,
		characterData: true,
		childList: true,
		subtree: true,
	});
	toggleTodo(1);
	await Promise.resolve();
	observer.disconnect();

	const durations = measure(() => toggleTodo(1), { warmup: 0, samples: TIMED_TOGGLES });

	dispose(section);
	document.body.replaceChildren();
	return { writes, records: records.length, medianMs: median(durations) };
}

const rows = [];
for (const count of SIZES) {
	const before = await measureVariant(() => PreA11MainSection(), count);
	const after = await measureVariant(() => PostA11MainSection(), count);

	rows.push([
		count,
		before.writes,
		after.writes,
		`${(before.writes / after.writes).toFixed(0)}x`,
		before.records,
		after.records,
		fixed(before.medianMs),
		fixed(after.medianMs),
	]);
}

printTable(
	[
		'N',
		'writes before',
		'writes after',
		'reduction',
		'rec before',
		'rec after',
		'ms before',
		'ms after',
	],
	rows,
);

log('');
log('Scope: only `MainSection` is mounted here, so these counts are LOWER than the');
log('whole-app numbers in bench-list-delta.mjs. There, one toggle also updates the');
log('footer counter, `.clear-completed` visibility and `.main` visibility, which is');
log('why its `writes/toggle` is 10 where this script sees 6. Both probes are the');
log('same instruments; only the mounted scope differs.');
log('');
log('Read:');
log('  * `writes before` scales linearly with N (7 per row). `writes after` is flat at');
log('    6: the equality guards in `updateTodoItem` make a no-op row cost zero writes.');
log('  * The MutationObserver columns agree — 4 records after, 30 per 10 rows before.');
log('  * `ms before` / `ms after` are happy-dom JavaScript time only. They are NOT');
log('    browser time, and the "after" column still grows with N because the');
log('    reconciler scans every row to decide it needs no change.');
log('  * These are FRESH measurements. The "803 mutations to 6" figure recorded in the');
log('    A11 commit message came from an ad-hoc probe that no longer exists in this');
log('    repository; it is not reproducible here and is not claimed as such.');
log('    See docs/evidence/AQ20-performance.md for the comparison.');
log('');
