/**
 * bench-batch.mjs — batched vs unbatched multi-write commits.
 *
 * Evidence for audit question **AQ24** (docs/audit.md:63) — "Is the code using
 * asynchronicity to increase performance?"
 *
 * Run: `node docs/evidence/bench/bench-batch.mjs`
 *
 * What is compared
 * ----------------
 * The same sequence of K `toggleTodo` writes against the same real TodoMVC app,
 * executed two ways:
 *
 *   * **unbatched** — K sequential store writes. `toggleTodo` calls
 *     `todoStore.setTodos` directly, so every write notifies every subscriber
 *     immediately and the list effect runs K times.
 *   * **batched** — the identical K writes wrapped in `batch()` from
 *     `src/framework/store.js`. Signal VALUES are still written synchronously
 *     inside the call; only the NOTIFICATION is deferred, and the flush
 *     coalesces the K notifications into one effect run.
 *
 * Three quantities are reported per row: effect runs, instrumented DOM writes,
 * and wall-clock time including the deferred microtask flush (so the batched
 * variant is never flattered by being measured mid-flight).
 *
 * What this does NOT measure
 * --------------------------
 * `batch()` does not make the store action cheaper. `toggleTodo` still maps over
 * the whole array K times, so the CPU saving comes only from collapsing K list
 * reconciliations into one. The write-count column is where that shows up.
 */

import {
	fixed,
	installDom,
	instrumentDomWrites,
	log,
	mean,
	median,
	p95,
	printTable,
} from './_harness.mjs';

installDom();

const { App } = await import('../../../src/todoapp/App.js');
const { batch, createEffect } = await import('../../../src/framework/store.js');
const { createApp } = await import('../../../src/framework/app.js');
const { FILTERS, resetTodoIdsForTest, todoStore, toggleTodo } = await import(
	'../../../src/todoapp/store.js'
);

const SIZES = [100, 500, 1000];
const WRITE_SEQUENCES = 10;
const WARMUP_SEQUENCES = 2;
const REPEATS = 20;

/**
 * Finds the first descendant carrying `className` without CSS selectors.
 *
 * @param {Element} root - Subtree root.
 * @param {string} className - Class to find.
 * @returns {Element | null}
 */
function findByClassName(root, className) {
	if (root.classList?.contains(className)) {
		return root;
	}
	for (const child of root.children) {
		const match = findByClassName(child, className);
		if (match !== null) {
			return match;
		}
	}
	return null;
}

/**
 * Mounts a fresh app seeded with `count` todos plus a subscriber that counts
 * effect runs against the todos signal.
 *
 * A fresh app per size is mandatory: the store is a module-level singleton, so
 * reusing a mount would stack extra subscribers and inflate both counters.
 *
 * @param {number} count - Number of todos to seed.
 * @returns {{ run: (useBatch: boolean) => Promise<{ effectRuns: number, domWrites: number, ms: number }>, teardown: () => void }}
 */
function mountCounterApp(count) {
	todoStore.setTodos([]);
	todoStore.setFilter(FILTERS.ALL);
	resetTodoIdsForTest(count + 1);

	const container = document.createElement('div');
	document.body.appendChild(container);
	const app = createApp({ root: App, container });

	todoStore.setTodos(
		Array.from({ length: count }, (_, index) => ({
			id: index + 1,
			text: `todo ${index + 1}`,
			completed: false,
		})),
	);

	if (findByClassName(container, 'todo-list') === null) {
		throw new Error('bench-batch: .todo-list not found in the mounted app');
	}

	// One extra subscriber on the todos signal, created after mount so it does
	// not contribute a run to the seeding write. Its run count is the observable
	// proof that batching coalesces notifications, independent of what the
	// framework's own list effect does.
	let effectRuns = 0;
	const stopCounting = createEffect(() => {
		todoStore.todos();
		effectRuns += 1;
	});

	/**
	 * Executes one full write sequence, optionally inside `batch()`.
	 *
	 * @param {boolean} useBatch - True to wrap the sequence in `batch()`.
	 * @returns {Promise<{ effectRuns: number, domWrites: number, ms: number }>}
	 */
	async function run(useBatch) {
		const writes = () => {
			for (let i = 0; i < WRITE_SEQUENCES; i += 1) {
				toggleTodo(i + 1);
			}
		};

		effectRuns = 0;
		const probe = instrumentDomWrites();
		probe.reset();

		const start = performance.now();
		if (useBatch) {
			batch(writes);
		} else {
			writes();
		}
		// Always yield: the unbatched path is already settled, the batched path
		// needs one microtask for the scheduled flush. Measured either way.
		await Promise.resolve();
		const ms = performance.now() - start;
		const domWrites = probe.count();
		probe.restore();

		return { effectRuns, domWrites, ms };
	}

	return {
		run,
		teardown() {
			stopCounting();
			app.unmount();
			container.remove();
		},
	};
}

/** @param {number[]} values */
function stats(values) {
	return { median: median(values), mean: mean(values), p95: p95(values) };
}

log('mini-framework — bench-batch');
log(
	`node ${process.version} · write sequence = ${WRITE_SEQUENCES} toggleTodo calls · ` +
		`warmup ${WARMUP_SEQUENCES} sequences · ${REPEATS} measured sequences per variant`,
);
log('');

const rows = [];

for (const count of SIZES) {
	const app = mountCounterApp(count);

	// Warm-up: JIT tiering and happy-dom's first touch of every prototype setter.
	for (let i = 0; i < WARMUP_SEQUENCES; i += 1) {
		await app.run(false);
		await app.run(true);
	}

	/** @type {number[]} */
	const unbatchedRuns = [];
	/** @type {number[]} */
	const unbatchedWrites = [];
	/** @type {number[]} */
	const unbatchedMs = [];
	/** @type {number[]} */
	const batchedRuns = [];
	/** @type {number[]} */
	const batchedWrites = [];
	/** @type {number[]} */
	const batchedMs = [];

	for (let i = 0; i < REPEATS; i += 1) {
		const unbatched = await app.run(false);
		unbatchedRuns.push(unbatched.effectRuns);
		unbatchedWrites.push(unbatched.domWrites);
		unbatchedMs.push(unbatched.ms);

		const batched = await app.run(true);
		batchedRuns.push(batched.effectRuns);
		batchedWrites.push(batched.domWrites);
		batchedMs.push(batched.ms);
	}

	// All repeats of a variant are identical for the counters (they are
	// deterministic), so the medians are reported and the time columns carry
	// the actual distribution.
	const uRuns = median(unbatchedRuns);
	const bRuns = median(batchedRuns);
	const uWrites = median(unbatchedWrites);
	const bWrites = median(batchedWrites);
	const uTime = stats(unbatchedMs);
	const bTime = stats(batchedMs);

	rows.push([
		count,
		`${uRuns} -> ${bRuns}`,
		`${fixed(uWrites / bWrites, 2)}x`,
		fixed(uTime.median),
		fixed(bTime.median),
		fixed(bTime.mean),
		fixed(bTime.p95),
		`${fixed(uTime.median / bTime.median, 2)}x`,
	]);

	app.teardown();
}

printTable(
	[
		'N',
		'effect runs uni->bat',
		'DOM writes ratio',
		'unbatched med ms',
		'batched med ms',
		'batched mean ms',
		'batched p95 ms',
		'speedup (median)',
	],
	rows,
);

log('');
log('Read:');
log('  * `effect runs` drops from the write count to 1 per sequence: that is the');
log('    coalescing in `flushBatchQueue` (src/framework/store.js:34).');
log('  * `DOM writes ratio` is the real win — the list is reconciled once instead');
log('    of once per write.');
log('  * Signal values are still written synchronously inside `batch()`. Only the');
log('    notification is deferred, which is why the timing columns always include a');
log('    microtask yield.');
log('');
