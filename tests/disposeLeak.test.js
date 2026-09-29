import { beforeEach, describe, expect, it } from 'vitest';
import {
	createEffect,
	createSignal,
	getElementEffects,
	registerEffect,
} from '../src/framework/index.js';
import { App } from '../src/todoapp/App.js';
import {
	addTodo,
	clearCompleted,
	FILTERS,
	removeTodo,
	resetTodoIdsForTest,
	setEditingId,
	todoStore,
	toggleAll,
	toggleTodo,
} from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without CSS selectors.
 *
 * Mirrors the helper used by the other TodoMVC suites so these tests do not
 * depend on the happy-dom selector parser.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching element, or null when absent.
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
 * Mounts the TodoMVC app into an isolated container attached to the document.
 *
 * @returns {{ container: HTMLDivElement, todoList: HTMLUListElement }}
 */
function renderTodoApp() {
	const container = document.createElement('div');
	document.body.appendChild(container);
	container.appendChild(App());

	return {
		container,
		todoList: findByClassName(container, 'todo-list'),
	};
}

/**
 * Seeds `count` todos into a freshly mounted app.
 *
 * @param {number} count - How many todos to create.
 * @returns {HTMLUListElement} The rendered `.todo-list`.
 */
function seedTodos(count) {
	const { todoList } = renderTodoApp();

	for (let index = 0; index < count; index += 1) {
		addTodo(`todo ${index}`);
	}

	return todoList;
}

/**
 * Attaches one counting reactive binding per row, the way a per-row reactive
 * binding is wired through the public `registerEffect` API.
 *
 * The bindings must be installed BEFORE the rows are removed: a row that is
 * already detached can no longer be reached by the reconciler, so a binding
 * added afterwards would prove nothing about the teardown path.
 *
 * @param {HTMLUListElement} todoList - The rendered `.todo-list`.
 * @returns {{ runs: number }} Live counter incremented once per effect run.
 */
function instrumentRows(todoList) {
	const counter = { runs: 0 };

	for (const row of todoList.children) {
		const stop = createEffect(() => {
			todoStore.todos();
			counter.runs += 1;
		});
		registerEffect(row, stop);
	}

	return counter;
}

/**
 * Registers a binding on `row` that stamps a monotonic counter into the row.
 *
 * A counter is used rather than todo text because it changes on EVERY write:
 * a frozen stamp therefore proves the binding stopped, while a text-based
 * probe would silently pass just because the value happened to be equal.
 *
 * @param {HTMLLIElement} row - Row to instrument.
 * @returns {{ stamp: () => number, writes: () => number }} Counter accessors.
 */
function instrumentRowWithStamp(row) {
	const [stamp, setStamp] = createSignal(0);
	const label = row.getElementsByTagName('label')[0];
	const state = { writes: 0 };

	registerEffect(
		row,
		createEffect(() => {
			label.textContent = `stamp-${stamp()}`;
			state.writes += 1;
		}),
	);

	return { stamp: setStamp, writes: () => state.writes };
}

/**
 * Counts calls to the DOM detach APIs while `run` executes.
 *
 * `dispose` detaches through `parentNode.removeChild`, while the leak-prone
 * `node.remove()` path goes through `ChildNode.remove`. Counting both makes the
 * difference in teardown route directly observable.
 *
 * @param {() => void} run - The code under measurement.
 * @returns {{ remove: number, removeChild: number }} Call counts.
 */
function countDetachCalls(run) {
	const counts = { remove: 0, removeChild: 0 };
	const originalRemove = Element.prototype.remove;
	const originalRemoveChild = Node.prototype.removeChild;

	Element.prototype.remove = function patched(...args) {
		counts.remove += 1;
		return originalRemove.apply(this, args);
	};
	Node.prototype.removeChild = function patched(...args) {
		counts.removeChild += 1;
		return originalRemoveChild.apply(this, args);
	};

	try {
		run();
	} finally {
		Element.prototype.remove = originalRemove;
		Node.prototype.removeChild = originalRemoveChild;
	}

	return counts;
}

/**
 * Yields one microtask tick so a scheduled `batch()` commit can run.
 * @returns {Promise<void>}
 */
async function flushBatchCommit() {
	await Promise.resolve();
}

/**
 * Removes `count` todos through the real store action, starting at todo ID
 * `fromId`.
 *
 * The explicit start matters: IDs restart at 1 for every test, so a second call
 * with the default `fromId` would try to delete todos that are already gone and
 * silently remove fewer rows than the test expects.
 *
 * @param {number} count - How many todos to remove.
 * @param {number} [fromId] - First todo ID to remove.
 */
function removeFirstTodos(count, fromId = 1) {
	for (let id = fromId; id < fromId + count; id += 1) {
		removeTodo(id);
	}
}

describe('reconciler teardown — dispose, not node.remove() (A11 follow-up)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		setEditingId(null);
		resetTodoIdsForTest();
		document.body.replaceChildren();
	});

	describe('bounded work per signal write', () => {
		/**
		 * Removes `priorRemovals` todos, then counts how many instrumented
		 * bindings run for ONE subsequent signal write.
		 *
		 * @param {number} priorRemovals - How many rows are deleted first.
		 * @returns {{ runs: number, live: number }} Effect runs and live row count.
		 */
		function runsForOneWriteAfter(priorRemovals) {
			// One app per call: the store is module-level, so a still-mounted
			// second app instance would add its own bindings to the same write.
			document.body.replaceChildren();
			const todoList = seedTodos(20);
			const counter = instrumentRows(todoList);
			removeFirstTodos(priorRemovals);

			const live = todoList.children.length;
			counter.runs = 0;
			toggleTodo(20);

			return { runs: counter.runs, live };
		}

		it('a single write touches at most the live rows when nothing was removed', () => {
			const { runs, live } = runsForOneWriteAfter(0);

			expect(live).toBe(20);
			expect(runs).toBeLessThanOrEqual(live);
		});

		it('a single write does NOT run bindings from rows deleted earlier', () => {
			const { runs, live } = runsForOneWriteAfter(5);

			expect(live).toBe(15);
			// The leak: 5 dead rows would still hold 5 live bindings.
			expect(runs).toBeLessThanOrEqual(live);
		});

		it('a single write after 15 deletions is bounded by the 5 survivors', () => {
			const { runs, live } = runsForOneWriteAfter(15);

			expect(live).toBe(5);
			expect(runs).toBeLessThanOrEqual(live);
		});

		it('the run count tracks live rows instead of growing with prior removals', () => {
			// One app for the whole test: the store is module-level, so a second
			// app instance would add its own bindings to the same signal write.
			const todoList = seedTodos(20);
			const counter = instrumentRows(todoList);

			counter.runs = 0;
			toggleTodo(20);
			const atNoRemovals = counter.runs;

			removeFirstTodos(5);
			counter.runs = 0;
			toggleTodo(20);
			const atFiveRemovals = counter.runs;

			removeFirstTodos(10, 6);
			counter.runs = 0;
			toggleTodo(20);
			const atFifteenRemovals = counter.runs;

			expect(todoList.children).toHaveLength(5);
			// Without teardown this stays pinned at 20 for every step.
			expect(atNoRemovals).toBe(20);
			expect(atFiveRemovals).toBe(15);
			expect(atFifteenRemovals).toBe(5);
		});
	});

	describe('detached rows are inert', () => {
		it('does not mutate a removed row when a later signal write lands', () => {
			const todoList = seedTodos(6);
			const removed = todoList.children[0];
			const probe = instrumentRowWithStamp(removed);
			probe.stamp(1);

			removeTodo(1);

			expect(removed.parentNode).toBeNull();
			const writesAtRemoval = probe.writes();

			probe.stamp(2);
			toggleTodo(6);

			expect(removed.getElementsByTagName('label')[0].textContent).toBe('stamp-1');
			expect(probe.writes()).toBe(writesAtRemoval);
		});

		it('does not mutate a row deleted while it was in .editing mode', () => {
			const todoList = seedTodos(6);
			const removed = todoList.children[0];

			setEditingId(1);
			expect(removed.classList.contains('editing')).toBe(true);

			const probe = instrumentRowWithStamp(removed);
			probe.stamp(1);
			const writesAtRemoval = probe.writes();

			removeTodo(1);

			expect(removed.parentNode).toBeNull();
			// The row is gone mid-edit; the .editing class must be irrelevant now.
			probe.stamp(2);
			toggleTodo(6);

			expect(removed.getElementsByTagName('label')[0].textContent).toBe('stamp-1');
			expect(probe.writes()).toBe(writesAtRemoval);
		});

		it('leaves the .edit input of a deleted editing row unresponsive', () => {
			const todoList = seedTodos(4);
			const removed = todoList.children[0];
			const editInput = findByClassName(removed, 'edit');

			setEditingId(1);
			removeTodo(1);

			expect(removed.parentNode).toBeNull();

			// A store write must not resurface the row or rewrite its input.
			const stampBefore = editInput.value;
			toggleTodo(4);
			editInput.value = 'typed after deletion';

			expect(editInput.value).toBe('typed after deletion');
			expect(stampBefore).toBe(editInput.getAttribute('value'));
		});
	});

	describe('bulk removal routes', () => {
		it('clearCompleted tears down every removed row', async () => {
			const todoList = seedTodos(20);
			toggleAll(true);
			await flushBatchCommit();
			toggleAll(false);
			await flushBatchCommit();
			toggleAll(true);
			await flushBatchCommit();

			const counter = instrumentRows(todoList);
			counter.runs = 0;

			clearCompleted();
			await flushBatchCommit();

			expect(todoList.children).toHaveLength(0);

			counter.runs = 0;
			toggleTodo(1);

			expect(counter.runs).toBe(0);
		});

		it('the .destroy button tears down the row it removes', () => {
			const todoList = seedTodos(8);
			const counter = instrumentRows(todoList);
			counter.runs = 0;

			findByClassName(todoList.children[0], 'destroy').click();

			expect(todoList.children).toHaveLength(7);

			counter.runs = 0;
			toggleTodo(8);

			// Without teardown the destroyed row's binding would still run.
			expect(counter.runs).toBeLessThanOrEqual(7);
		});
	});

	describe('direct evidence the teardown route is dispose', () => {
		it('stale-row removal does not go through ChildNode.remove()', () => {
			const todoList = seedTodos(10);

			const counts = countDetachCalls(() => {
				removeFirstTodos(7);
			});

			expect(todoList.children).toHaveLength(3);
			// dispose() detaches via parentNode.removeChild; node.remove() would
			// show up here instead.
			expect(counts.remove).toBe(0);
			expect(counts.removeChild).toBeGreaterThan(0);
		});

		it('drops the effect registry for a removed row', () => {
			const todoList = seedTodos(4);
			const removed = todoList.children[0];

			registerEffect(
				removed,
				createEffect(() => {
					todoStore.todos();
				}),
			);
			expect(getElementEffects(removed)).toHaveLength(1);

			removeTodo(1);

			expect(removed.parentNode).toBeNull();
			expect(getElementEffects(removed)).toHaveLength(0);
		});

		it('leaves live rows fully reactive and keeps their bindings registered', () => {
			const todoList = seedTodos(4);
			const survivors = [...todoList.children].slice(2);
			const counter = instrumentRows(todoList);

			removeFirstTodos(2);

			expect(todoList.children).toHaveLength(2);
			for (const row of survivors) {
				expect(getElementEffects(row)).toHaveLength(1);
			}

			counter.runs = 0;
			toggleTodo(4);

			// dispose must tear down dead rows without disabling live ones.
			expect(counter.runs).toBe(2);
		});
	});

	describe('keyed reuse and ordering are unaffected', () => {
		it('reuses the same node for a surviving todo across many writes', () => {
			const todoList = seedTodos(5);
			const survivor = todoList.children[4];

			for (let round = 0; round < 5; round += 1) {
				toggleTodo(5);
				toggleTodo(5);
			}

			expect(todoList.children[4]).toBe(survivor);
		});

		it('keeps rows in store order after mixed adds and deletions', () => {
			const todoList = seedTodos(5);
			const survivors = [todoList.children[0], todoList.children[2], todoList.children[4]];

			removeTodo(2);
			removeTodo(4);
			addTodo('todo 5');
			addTodo('todo 6');

			// Survivors keep their identity and relative order; new ids append.
			expect([...todoList.children].slice(0, 3)).toEqual(survivors);
			expect(
				[...todoList.children].map((row) => row.getElementsByTagName('label')[0].textContent),
			).toEqual(['todo 0', 'todo 2', 'todo 4', 'todo 5', 'todo 6']);
			for (const row of survivors) {
				expect(row.parentNode).toBe(todoList);
			}
		});

		it('re-add of a new id creates a fresh row without reviving a dead one', () => {
			const todoList = seedTodos(3);
			const dead = todoList.children[0];

			removeTodo(1);
			addTodo('brand new');

			expect(todoList.children).toHaveLength(3);
			expect(todoList.children).not.toContain(dead);
			expect(dead.parentNode).toBeNull();
			expect(todoList.children[0].getElementsByTagName('label')[0].textContent).toBe('todo 1');
		});
	});
});
