/**
 * bench-leak.mjs — subscriber/teardown probe for the `dispose` fix (A11).
 *
 * Evidence for **AQ23** (docs/audit.md:61, "does the project run quickly and
 * effectively") and for the retention claim in `docs/RETROSPECTIVE.md`: a plain
 * `node.remove()` does not tear down reactive effects, so detached rows keep
 * being notified forever.
 *
 * Run: `node docs/evidence/bench/bench-leak.mjs`
 *
 * Method
 * ------
 * The leak is a *retention* bug, not a throughput bug. A removed row stays
 * subscribed to the todos signal because the signal holds a strong reference to
 * the effect, and the effect closure transitively captures the node it writes to.
 * Counting subscriber callbacks after removal measures exactly that.
 *
 * Rows are real `TodoItem` rows (`src/todoapp/components/TodoItem.js`) carrying
 * one counting binding each, installed through the public `registerEffect` API —
 * the same shape a consumer would build. Three scenarios are compared:
 *
 *   * `none`     — nothing removed. The baseline.
 *   * `dispose`  — removed rows detached with `dispose(node)`, the route the
 *                  shipped reconciler uses (`MainSection.js:206`).
 *   * `remove`   — removed rows detached with `node.remove()`, the pre-fix route.
 *                  A control, not a shipped code path.
 *
 * The rows are built outside `createApp` on purpose: the live reconciler calls
 * `dispose` on any row it drops, so leaving the app mounted would silently
 * repair the `remove` scenario and hide the very effect being measured.
 */

import { fixed, installDom, log, mean, median, printTable } from './_harness.mjs';

installDom();

const { createEffect, createSignal } = await import('../../../src/framework/store.js');
const { dispose, registerEffect } = await import('../../../src/framework/dom.js');
const { TodoItem } = await import('../../../src/todoapp/components/TodoItem.js');
const { FILTERS, resetTodoIdsForTest, todoStore, toggleTodo } = await import(
	'../../../src/todoapp/store.js'
);

const TOTAL_ROWS = 20;
const REMOVALS = [0, 5, 10, 15];
const REPEATS = 5;

/**
 * Builds a detached list of real TodoMVC rows with one counting binding each.
 *
 * @param {number} count - How many rows to build.
 * @returns {{ list: HTMLUListElement, rows: HTMLLIElement[], bindings: Array<{ runs: number, stop: () => void }>, totalRuns: () => number }}
 */
function buildRowList(count) {
	const list = document.createElement('ul');
	document.body.appendChild(list);

	const rows = [];
	const bindings = [];

	for (let index = 0; index < count; index += 1) {
		const todo = { id: index + 1, text: `todo ${index + 1}`, completed: false };
		const row = TodoItem(todo);
		const binding = { runs: 0, stop: null };

		binding.stop = createEffect(() => {
			todoStore.todos();
			binding.runs += 1;
		});

		registerEffect(row, binding.stop);
		list.appendChild(row);
		rows.push(row);
		bindings.push(binding);
	}

	return {
		list,
		rows,
		bindings,
		totalRuns: () => bindings.reduce((sum, binding) => sum + binding.runs, 0),
	};
}

/**
 * Runs one scenario: build N rows, drop `removals` of them through `route`,
 * then count how many bindings run for a single subsequent signal write.
 *
 * @param {number} removals - How many rows to drop.
 * @param {'dispose' | 'remove' | 'none'} route - Detachment strategy.
 * @returns {{ liveRows: number, runsPerWrite: number, ms: number }}
 */
function probeScenario(removals, route) {
	todoStore.setTodos([]);
	todoStore.setFilter(FILTERS.ALL);
	resetTodoIdsForTest(TOTAL_ROWS + 1);
	todoStore.setTodos(
		Array.from({ length: TOTAL_ROWS }, (_, index) => ({
			id: index + 1,
			text: `todo ${index + 1}`,
			completed: false,
		})),
	);

	const { list, rows, bindings, totalRuns } = buildRowList(TOTAL_ROWS);

	for (let index = 0; index < removals; index += 1) {
		if (route === 'dispose') {
			dispose(rows[index]);
		} else {
			rows[index].remove();
		}
	}

	const start = performance.now();
	for (const binding of bindings) {
		binding.runs = 0;
	}
	toggleTodo(TOTAL_ROWS);
	const ms = performance.now() - start;

	const runsPerWrite = totalRuns();
	const liveRows = list.children.length;

	// Leaving the `remove` bindings live keeps their rows referenced by the
	// signal, so they are stopped here purely for process hygiene.
	for (const binding of bindings) {
		binding.stop();
	}
	list.remove();

	return { liveRows, runsPerWrite, ms };
}

/**
 * Proves a stopped effect performs no further work, with no app code involved.
 *
 * This is what makes the leak a statement about `createEffect`'s teardown
 * contract rather than only about the TodoMVC reconciler.
 *
 * @returns {{ leaked: number, disposed: number }} Bindings notified per write.
 */
function isolatedTeardownProbe() {
	// A signal touched by 10 bindings. The first 5 rows are detached with
	// `node.remove()` (pre-fix), the last 5 with `dispose()` (shipped).
	const [value, setValue] = createSignal(0);
	const host = document.createElement('div');
	document.body.appendChild(host);

	const rows = Array.from({ length: 10 }, () => {
		const row = document.createElement('li');
		host.appendChild(row);
		return row;
	});

	const counts = rows.map(() => ({ runs: 0, stop: null }));
	rows.forEach((row, index) => {
		counts[index].stop = createEffect(() => {
			value();
			counts[index].runs += 1;
		});
		registerEffect(row, counts[index].stop);
	});

	// `createEffect` runs its body once at creation, so the counters start at 10.
	// Reset so the numbers below count ONLY the measured writes.
	for (const entry of counts) {
		entry.runs = 0;
	}

	for (let index = 0; index < 5; index += 1) {
		rows[index].remove();
	}

	// Every binding is still subscribed, so all 10 run for this write.
	setValue(1);
	const afterRemove = counts.reduce((sum, entry) => sum + entry.runs, 0);
	for (const entry of counts) {
		entry.runs = 0;
	}

	for (let index = 5; index < 10; index += 1) {
		dispose(rows[index]);
	}

	setValue(2);
	const afterDispose = counts.reduce((sum, entry) => sum + entry.runs, 0);

	for (const entry of counts) {
		entry.stop();
	}
	host.remove();

	return { afterRemove, afterDispose, bindings: rows.length };
}

log('mini-framework — bench-leak');
log(
	`node ${process.version} · ${TOTAL_ROWS} rows per scenario · removals ${REMOVALS.join('/')} · ` +
		`${REPEATS} repeats per cell`,
);
log('');

const results = new Map();

for (const route of ['none', 'dispose', 'remove']) {
	for (const removals of REMOVALS) {
		/** @type {number[]} */
		const runs = [];
		/** @type {number[]} */
		const durations = [];
		let liveRows = 0;

		for (let repeat = 0; repeat < REPEATS; repeat += 1) {
			const scenario =
				removals === 0 && route === 'none'
					? probeScenario(0, 'none')
					: probeScenario(removals, route);
			liveRows = scenario.liveRows;
			runs.push(scenario.runsPerWrite);
			durations.push(scenario.ms);
		}

		results.set(`${route}:${removals}`, {
			// Deterministic across repeats; the average is printed so a flake
			// would be visible as a non-integer rather than hidden by rounding.
			runs: mean(runs),
			medianMs: median(durations),
			liveRows,
		});
	}
}

const tableRows = REMOVALS.map((removals) => {
	const none = results.get(`none:${removals}`);
	const withDispose = results.get(`dispose:${removals}`);
	const withRemove = results.get(`remove:${removals}`);
	return [
		removals,
		withDispose.liveRows,
		removals === 0 ? fixed(none.medianMs) : fixed(withDispose.medianMs),
		withDispose.runs,
		withRemove.runs,
		`${withRemove.runs - withDispose.runs} wasted`,
	];
});

printTable(
	[
		'removed',
		'live rows',
		'dispose med ms',
		'runs/write (dispose)',
		'runs/write (remove)',
		'delta',
	],
	tableRows,
);

log('');
log('Isolated probe — `createEffect` teardown contract, no TodoMVC involved:');
const isolated = isolatedTeardownProbe();
printTable(
	['route', 'bindings notified by ONE signal write'],
	[
		[`node.remove() on 5 of ${isolated.bindings} rows (pre-fix)`, isolated.afterRemove],
		[`dispose() on 5 of ${isolated.bindings} rows (shipped)`, isolated.afterDispose],
	],
);

log('');
log('Read:');
log('  * `runs/write (dispose)` tracks the live row count. Work is proportional to');
log('    what is on screen, not to how many rows were ever created.');
log('  * `runs/write (remove)` stays pinned at 20 in every row. The `remove` column is');
log('    a control: it is not a code path this repository ships, it is the pre-fix');
log('    behaviour `dispose` replaced.');
log('  * The isolated probe reproduces the same gap with no app code, which is what');
log('    makes this a framework-level claim.');
log('');
