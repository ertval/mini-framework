/**
 * bench-list-delta.mjs — DOM-mutation cost of ONE `toggleTodo` as N grows.
 *
 * Evidence for audit question **AQ20** (docs/audit.md:55) — "Is the performance
 * similar both in the student todoMVC and other examples?" — and specifically
 * for the A11 claim that equality-guarded row updates turned a per-toggle
 * rewrite of the whole list into a constant number of DOM writes.
 *
 * Run: `node docs/evidence/bench/bench-list-delta.mjs`
 *
 * What it measures
 * ----------------
 * A real TodoMVC app (src/todoapp/App.js) is mounted against a happy-dom
 * `Window`, seeded with N todos, and one `toggleTodo` is timed and counted.
 * Two independent counters are used:
 *
 *   1. **Prototype write probe** — every instrumented DOM sink is patched on its
 *      prototype for the duration of one call (see `_harness.mjs`). This counts
 *      the writes the framework *issues*.
 *   2. **MutationObserver** — counts the mutation *records* the DOM delivers.
 *      `tests/batchWiring.test.js` uses the same technique, which makes that
 *      column comparable to the historical A11 measurement recorded in the A11
 *      commit message (see docs/evidence/AQ20-performance.md).
 *
 * Why both are reported: they count different things. A single `className`
 * assignment can fan out to more than one record, so the two numbers are not
 * reconcilable and neither is presented as the other.
 *
 * Honest limitation, restated in docs/evidence/AQ20-performance.md: the update
 * is O(1) in *DOM writes* but still O(n) in *comparisons* — `syncTodoList` in
 * `src/todoapp/components/MainSection.js` walks every visible row and runs the
 * equality guards. CPU cost still grows with N; only the browser's mutation
 * work is flat.
 */

import {
	fixed,
	installDom,
	instrumentDomWrites,
	log,
	mean,
	measure,
	median,
	p95,
	printTable,
} from './_harness.mjs';

// The DOM must exist before any framework module is evaluated, so the framework
// and the app are pulled in with dynamic imports after the globals are set.
installDom();

const { App } = await import('../../../src/todoapp/App.js');
const { createApp } = await import('../../../src/framework/app.js');
const { FILTERS, resetTodoIdsForTest, todoStore, toggleTodo } = await import(
	'../../../src/todoapp/store.js'
);

const SIZES = [10, 50, 100, 500, 1000];
const WARMUP_TOGGLES = 3;
const TIMED_TOGGLES = 30;
const OBSERVER_TOGGLES = 5;

/**
 * Finds the first descendant carrying `className` without CSS selectors.
 *
 * Mirrors the helper in `src/todoapp/components/MainSection.js`: happy-dom's
 * selector parser is unreliable for the dashed class names TodoMVC uses.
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
 * Mounts a fresh app seeded with `count` todos.
 *
 * Each size gets a FRESH app in a FRESH container. The todo store is a
 * module-level singleton, so reusing one mount would stack a second set of
 * reactive effects onto the same signal and inflate every count.
 *
 * @param {number} count - Number of todos to seed.
 * @returns {{ unmount: () => void, container: HTMLElement, todoList: Element }}
 */
function mountSeededApp(count) {
	todoStore.setTodos([]);
	todoStore.setFilter(FILTERS.ALL);
	resetTodoIdsForTest(count + 1);

	const container = document.createElement('div');
	document.body.appendChild(container);
	const app = createApp({ root: App, container });

	const todoList = findByClassName(container, 'todo-list');
	if (todoList === null) {
		throw new Error('bench-list-delta: .todo-list not found in the mounted app');
	}

	todoStore.setTodos(
		Array.from({ length: count }, (_, index) => ({
			id: index + 1,
			text: `todo ${index + 1}`,
			completed: false,
		})),
	);

	if (todoList.children.length !== count) {
		throw new Error(
			`bench-list-delta: seeded ${count} todos but rendered ${todoList.children.length} rows`,
		);
	}

	// `todoList` is not returned: the MutationObserver below watches the whole
	// container, because a toggle also updates the footer, `.main` visibility
	// and `#toggle-all`, which live outside the list.
	return { unmount: app.unmount, container };
}

/**
 * Counts the DOM writes the framework issues for a single `toggleTodo`.
 *
 * @returns {{ total: number, perSink: Record<string, number> }} Write detail.
 */
function writesForOneToggle() {
	const probe = instrumentDomWrites();
	try {
		probe.reset();
		toggleTodo(1);
		return { total: probe.count(), perSink: probe.breakdown() };
	} finally {
		probe.restore();
	}
}

/**
 * Counts MutationObserver records per toggle of the first todo.
 *
 * The observed target is the whole app CONTAINER, not just `.todo-list`. A
 * single `toggleTodo` also updates the footer counter, the `.clear-completed`
 * visibility and the `.main` visibility, so scoping the observer to the list
 * would under-report the work the user actually sees.
 *
 * @param {Element} target - Subtree to observe.
 * @param {number} runs - How many toggles to perform under the observer.
 * @returns {Promise<{ perToggle: number, kinds: string }>} Records per toggle
 *   plus a stable signature of the record types, so a change in WHAT is mutated
 *   is caught even when the total happens to match.
 */
async function recordsPerToggle(target, runs) {
	const records = [];
	const observer = new MutationObserver((mutations) => records.push(...mutations));
	observer.observe(target, {
		attributes: true,
		characterData: true,
		childList: true,
		subtree: true,
	});

	for (let i = 0; i < runs; i += 1) {
		toggleTodo(1);
		await Promise.resolve();
	}

	observer.disconnect();

	const kinds = [
		...new Set(records.map((record) => `${record.type}:${record.attributeName ?? '-'}`)),
	]
		.sort()
		.join(', ');

	return { perToggle: records.length / runs, kinds };
}

log('mini-framework — bench-list-delta');
log(
	`node ${process.version} · warmup ${WARMUP_TOGGLES} toggles · ` +
		`timed ${TIMED_TOGGLES} toggles · observer ${OBSERVER_TOGGLES} toggles`,
);
log('');

const rows = [];
/** @type {Record<string, number> | null} */
let perSinkAtHundred = null;
/** @type {string | null} */
let observerKindsAtHundred = null;
/** @type {string | null} */
let baselineSignature = null;

for (const count of SIZES) {
	const { unmount, container } = mountSeededApp(count);

	// Warm-up: JIT tiering plus happy-dom's first touch of every prototype setter.
	for (let i = 0; i < WARMUP_TOGGLES; i += 1) {
		toggleTodo(1);
	}

	const writes = writesForOneToggle();
	const observed = await recordsPerToggle(container, OBSERVER_TOGGLES);
	const durations = measure(() => toggleTodo(1), { warmup: 0, samples: TIMED_TOGGLES });

	rows.push([
		count,
		writes.total,
		observed.perToggle,
		fixed(median(durations)),
		fixed(mean(durations)),
		fixed(p95(durations)),
	]);
	if (count === 100) {
		perSinkAtHundred = writes.perSink;
		observerKindsAtHundred = observed.kinds;
	}

	// The point of the A11 fix is that the write SET is identical at every size,
	// not merely that the count matches. Assert it rather than assert a number.
	const signature = JSON.stringify([writes.perSink, observed.kinds]);
	if (baselineSignature === null) {
		baselineSignature = signature;
	} else if (signature !== baselineSignature) {
		throw new Error(
			`bench-list-delta: mutation set changed at N=${count}\n  N=${SIZES[0]}: ${baselineSignature}\n  N=${count}: ${signature}`,
		);
	}

	unmount();
	container.remove();
}

printTable(['N (rows)', 'writes/toggle', 'MutRec/toggle', 'median ms', 'mean ms', 'p95 ms'], rows);

if (perSinkAtHundred !== null) {
	log('');
	log('What one toggle actually writes, measured at N=100. The set of instrumented');
	log('sinks, and the set of MutationRecord types, are identical at every N — the');
	log('script throws if either changes:');
	printTable(['sink', 'writes'], Object.entries(perSinkAtHundred));
	log('');
	log(`MutationRecord types observed on the app container: ${observerKindsAtHundred}`);
}

log('');
log('Read:');
log('  * `writes/toggle` and `MutRec/toggle` stay flat as N grows. That is the A11');
log('    effect: one toggle performs O(1) DOM writes regardless of list size.');
log('  * The ms columns grow with N, and are expected to: `syncTodoList` still scans');
log('    every row to run its equality guards, so the update is O(n) in comparisons');
log('    and O(1) in mutations. Only browser-side work is flat.');
log('');
