/**
 * bench-boot.mjs — boot, first render, and action cost at realistic sizes.
 *
 * Evidence for audit question **AQ23** (docs/audit.md:61) — "Does the project run
 * quickly and effectively?"
 *
 * Run: `node docs/evidence/bench/bench-boot.mjs`
 *
 * What is measured
 * ----------------
 *   1. **Boot** — `App()` builds the whole TodoMVC DOM skeleton through
 *      `createElement`. Synchronous work the browser must finish before paint.
 *   2. **First render** — `createApp({ root, container })` mounts that skeleton and
 *      runs the initial effect pass, so an empty list is already reflected in
 *      `.main` / `.footer` visibility.
 *   3. **Cold build with content** — boot, mount, and N rows reconciled in one
 *      commit. This is the restored-session path: `hydrate()` runs before mount
 *      (`src/todoapp/main.js`), so the first paint already shows the list.
 *   4. **Single action** — `toggleTodo` and `addTodo` on a mounted app that
 *      already holds N todos.
 *
 * Teardown is deliberately OUTSIDE every timed region. `unmount()` walks the
 * whole subtree, so timing it together with mount would report "mount cost" as
 * "cost proportional to row count" for the wrong reason.
 *
 * What is NOT measured
 * --------------------
 * Network, parsing, style, layout, paint. A happy-dom `Window` is not a browser:
 * it has no rasteriser, style engine or compositor. These are a floor for the
 * JavaScript half of boot, not a prediction of real paint timing. Real-toolchain
 * numbers (bundle size, build time, test runtime) are in
 * docs/evidence/AQ23-runtime.md.
 */

import { fixed, installDom, log, mean, median, p95, printTable } from './_harness.mjs';

installDom();

const { App } = await import('../../../src/todoapp/App.js');
const { createApp } = await import('../../../src/framework/app.js');
const { dispose } = await import('../../../src/framework/dom.js');
const { addTodo, FILTERS, resetTodoIdsForTest, todoStore, toggleTodo } = await import(
	'../../../src/todoapp/store.js'
);

const SIZES = [0, 10, 50, 100, 500, 1000];
const ACTION_SIZES = [10, 50, 100, 500, 1000];
const WARMUP = 10;
const SAMPLES = 30;

// Mounting is deliberately destructive and repeated, so a cold build at N=1000
// allocates roughly 55 MB of happy-dom nodes per iteration. 30 samples plus
// 10 warm-up iterations of that exceeds the default Node heap. The cold-build
// table therefore uses a smaller budget; every other table is unaffected, and
// the reduced counts are printed alongside the results.
const COLD_WARMUP = 3;
const COLD_SAMPLES = 7;

/** @param {number} count */
function todosFor(count) {
	return Array.from({ length: count }, (_, index) => ({
		id: index + 1,
		text: `todo ${index + 1}`,
		completed: false,
	}));
}

/**
 * Resets store state and empties the document body.
 *
 * `unmount()` is called BEFORE the body is cleared, and it is not optional. A
 * `createApp` mount registers effects that subscribe to the module-level todo
 * signal; dropping the container without unmounting leaves every one of them
 * subscribed, so the store accumulates hundreds of dead list effects and each
 * later `setTodos` fans out to all of them. That exhausts the heap within a few
 * hundred iterations and would also silently inflate every timing here.
 *
 * @param {{ unmount: () => void } | null} app - The app to tear down first.
 */
function resetWorld(app) {
	app?.unmount();
	todoStore.setTodos([]);
	todoStore.setFilter(FILTERS.ALL);
	resetTodoIdsForTest(1);
	document.body.replaceChildren();
}

/**
 * Times `timed` only, then runs `cleanup` outside the measured region.
 *
 * `timed` is expected to return a teardown handle, which `resetWorld` consumes
 * on the NEXT iteration (after the clock has been read), so teardown cost never
 * lands inside a measurement.
 *
 * @param {() => { unmount: () => void }} timed - The work under measurement.
 * @param {number} warmup - Untimed iterations.
 * @param {number} samples - Timed iterations.
 * @returns {number[]} Per-iteration milliseconds.
 */
function measureAround(timed, warmup, samples) {
	/** @type {{ unmount: () => void } | null} */
	let app = null;

	for (let i = 0; i < warmup; i += 1) {
		resetWorld(app);
		app = timed();
	}

	const durations = [];
	for (let i = 0; i < samples; i += 1) {
		resetWorld(app);
		const start = performance.now();
		app = timed();
		durations.push(performance.now() - start);
	}

	resetWorld(app);
	return durations;
}

log('mini-framework — bench-boot');
log(
	`node ${process.version} · warmup ${WARMUP} · samples ${SAMPLES} · ` +
		`cold build: warmup ${COLD_WARMUP} · samples ${COLD_SAMPLES} · milliseconds`,
);
log('');
log('Timed regions exclude teardown: `unmount()` walks the whole subtree, so timing');
log('it with mount would misattribute row-count scaling to the mount path.');
log('');

// Boot builds a fixed skeleton and does not read the store, so it is measured
// ONCE. Repeating it per N would print a column of noise: the N column would
// imply a dependency that does not exist.
const boot = measureAround(
	() => {
		// `App()` returns a DocumentFragment holding the skeleton, and nothing
		// subscribes to the store until the fragment is mounted, so disposing
		// each child is enough to keep this loop from retaining DOM.
		const skeleton = App();
		for (const child of [...skeleton.childNodes]) {
			dispose(child);
		}
		// Nothing is mounted, so there is nothing to tear down.
		return { unmount: () => undefined };
	},
	WARMUP,
	SAMPLES,
);

log('Boot — App() skeleton construction, no mount. Independent of N, so measured once:');
printTable(
	['metric', 'med ms', 'mean ms', 'p95 ms'],
	[['boot (skeleton only)', fixed(median(boot), 4), fixed(mean(boot), 4), fixed(p95(boot), 4)]],
);
log('');

const renderRows = [];
const coldRows = [];

for (const count of SIZES) {
	// First render: mount an empty list, i.e. the real first-visit path.
	const render = measureAround(
		() => {
			const container = document.createElement('div');
			document.body.appendChild(container);
			return createApp({ root: App, container });
		},
		WARMUP,
		SAMPLES,
	);

	// Cold build with content: mount, then reconcile N rows in one commit.
	const cold = measureAround(
		() => {
			const container = document.createElement('div');
			document.body.appendChild(container);
			const app = createApp({ root: App, container });
			if (count > 0) {
				todoStore.setTodos(todosFor(count));
			}
			return app;
		},
		COLD_WARMUP,
		COLD_SAMPLES,
	);

	renderRows.push([count, fixed(median(render), 4), fixed(mean(render), 4), fixed(p95(render), 4)]);
	coldRows.push([count, fixed(median(cold), 4), fixed(mean(cold), 4), fixed(p95(cold), 4)]);
}

log('First render — createApp() mount + initial effect pass, empty list:');
printTable(['todos', 'render med ms', 'render mean ms', 'render p95 ms'], renderRows);
log('');

log('Cold build with content — mount, then N rows reconciled in one commit (the');
log('restored-session path, since hydrate() runs before mount).');
log(`warmup ${COLD_WARMUP}, samples ${COLD_SAMPLES}: a 1000-row cold build allocates`);
log('~55 MB of happy-dom nodes per iteration, and 40 of them overrun the Node heap.');
printTable(['todos', 'cold med ms', 'cold mean ms', 'cold p95 ms'], coldRows);
log('');

const actionRows = [];
for (const count of ACTION_SIZES) {
	resetWorld();
	const container = document.createElement('div');
	document.body.appendChild(container);
	const app = createApp({ root: App, container });
	todoStore.setTodos(todosFor(count));

	// Toggle a middle row so the result is not a special case at either end.
	const toggleId = Math.ceil(count / 2);
	const toggle = [];
	for (let i = 0; i < WARMUP + SAMPLES; i += 1) {
		if (i === WARMUP) {
			toggle.length = 0;
		}
		const start = performance.now();
		toggleTodo(toggleId);
		if (i >= WARMUP) {
			toggle.push(performance.now() - start);
		}
	}

	// `addTodo` grows the array, so each sample resets to a known size first.
	const add = [];
	for (let i = 0; i < WARMUP + SAMPLES; i += 1) {
		todoStore.setTodos(todosFor(count));
		if (i === WARMUP) {
			add.length = 0;
		}
		const start = performance.now();
		addTodo('a new todo');
		if (i >= WARMUP) {
			add.push(performance.now() - start);
		}
	}

	actionRows.push([
		count,
		fixed(median(toggle), 4),
		fixed(mean(toggle), 4),
		fixed(median(add), 4),
		fixed(mean(add), 4),
	]);

	app.unmount();
	container.remove();
}

log('Single user action on a mounted app already holding N todos:');
printTable(['N', 'toggle med', 'toggle mean', 'addTodo med', 'addTodo mean'], actionRows);

log('');
log('Read:');
log('  * Boot and first render are flat in N: the skeleton is a fixed set of nodes,');
log('    so only `.todo-list` children scale.');
log('  * The action columns GROW with N and are not claimed to be flat. Both actions');
log('    map over the whole array, and the list reconciler re-scans every row —');
log('    O(n) in comparisons, O(1) in DOM writes. See docs/evidence/AQ20-performance.md.');
log('  * JavaScript only. Parsing, style, layout and paint are excluded by design.');
log('');
