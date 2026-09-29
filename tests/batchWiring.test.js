import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEffect } from '../src/framework/store.js';
import { App } from '../src/todoapp/App.js';
import {
	addTodo,
	clearCompleted,
	FILTERS,
	resetTodoIdsForTest,
	todoStore,
	toggleAll,
	toggleTodo,
} from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without CSS selectors.
 *
 * Sibling TodoMVC suites use manual traversal because dashed class selectors are not
 * reliable in this project's Happy DOM setup.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching element, or null when there is no match.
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
 * Yields one microtask tick so a scheduled `batch()` commit can run.
 * @returns {Promise<void>}
 */
async function flushBatchCommit() {
	await Promise.resolve();
}

/**
 * Mounts the TodoMVC app and exposes the pieces these tests assert on.
 *
 * @returns {{ container: HTMLDivElement, todoList: HTMLUListElement, todoCount: HTMLElement, clearCompleted: HTMLElement, toggleAll: HTMLInputElement }}
 */
function renderTodoApp() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		todoList: findByClassName(container, 'todo-list'),
		todoCount: findByClassName(container, 'todo-count'),
		clearCompleted: findByClassName(container, 'clear-completed'),
		toggleAll: findByClassName(container, 'toggle-all'),
	};
}

/**
 * Reads the completion class of every rendered todo row.
 *
 * @param {HTMLUListElement} todoList - The rendered `.todo-list`.
 * @returns {boolean[]} One flag per row, in render order.
 */
function completedClasses(todoList) {
	return [...todoList.children].map((row) => row.classList.contains('completed'));
}

/**
 * Counts every DOM mutation the framework performs inside `run`.
 *
 * A `MutationObserver` is used rather than prototype spies so the count is independent
 * of how a given DOM implementation routes `className` or `value` writes internally.
 *
 * @param {Element} target - Subtree to observe.
 * @param {() => void} run - The code under measurement.
 * @returns {Promise<number>} Number of mutation records delivered.
 */
async function countDomMutations(target, run) {
	const records = [];
	const observer = new MutationObserver((mutations) => records.push(...mutations));
	observer.observe(target, {
		attributes: true,
		characterData: true,
		childList: true,
		subtree: true,
	});

	run();

	await flushBatchCommit();
	await flushBatchCommit();
	observer.disconnect();

	return records.length;
}

describe('batch() wiring in the TodoMVC store (A11)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	describe('toggleAll', () => {
		it('completes every todo and commits in a microtask', async () => {
			const { todoList, todoCount, clearCompleted, toggleAll: toggleAllBox } = renderTodoApp();
			addTodo('First');
			addTodo('Second');
			addTodo('Third');

			toggleAll(true);
			// The store value is already final; only the commit is deferred.
			expect(todoStore.todos().every(({ completed }) => completed)).toBe(true);
			expect(completedClasses(todoList)).toEqual([false, false, false]);

			await flushBatchCommit();

			expect(completedClasses(todoList)).toEqual([true, true, true]);
			expect(todoCount.textContent).toBe('0 items left');
			expect(clearCompleted.style.display).toBe('');
			expect(toggleAllBox.checked).toBe(true);
		});

		it('unchecks every todo again', async () => {
			const { todoList, todoCount, clearCompleted, toggleAll: toggleAllBox } = renderTodoApp();
			addTodo('First');
			addTodo('Second');

			toggleAll(true);
			await flushBatchCommit();
			toggleAll(false);
			await flushBatchCommit();

			expect(completedClasses(todoList)).toEqual([false, false]);
			expect(todoCount.textContent).toBe('2 items left');
			expect(clearCompleted.style.display).toBe('none');
			expect(toggleAllBox.checked).toBe(false);
		});
	});

	describe('clearCompleted', () => {
		it('removes only the completed todos and commits in a microtask', async () => {
			const { todoList, clearCompleted } = renderTodoApp();
			const first = addTodo('First');
			addTodo('Second');
			const third = addTodo('Third');
			toggleTodo(first.id);
			toggleTodo(third.id);

			expect(clearCompleted.style.display).toBe('');

			clearCompleted.dispatchEvent(new Event('click', { bubbles: true }));
			expect(todoStore.todos()).toHaveLength(1);
			expect(todoList.children).toHaveLength(3);

			await flushBatchCommit();

			expect(todoList.children).toHaveLength(1);
			expect(todoList.children[0].getElementsByTagName('label')[0]?.textContent).toBe('Second');
			expect(clearCompleted.style.display).toBe('none');
		});
	});

	describe('coalescing', () => {
		it('exercises the batch path: two batched actions commit in a single flush', async () => {
			renderTodoApp();
			addTodo('First');
			addTodo('Second');

			const runs = vi.fn();
			createEffect(() => {
				todoStore.todos();
				runs();
			});
			runs.mockClear();

			// Both actions write the same signal inside one microtask window, so the
			// subscriber is queued once and commits once.
			toggleAll(true);
			clearCompleted();

			expect(runs).not.toHaveBeenCalled();

			await flushBatchCommit();

			expect(runs).toHaveBeenCalledTimes(1);
			expect(todoStore.todos()).toHaveLength(0);
		});
	});

	describe('single toggle stays O(1) in DOM writes (T6 regression lock)', () => {
		/**
		 * Seeds `count` todos, renders the app, and toggles todo #1 while counting
		 * every DOM mutation the framework performs.
		 *
		 * @param {number} count - How many todos to seed.
		 * @returns {Promise<number>} Mutation records caused by the single toggle.
		 */
		async function mutationsForSingleToggle(count) {
			todoStore.setTodos([]);
			resetTodoIdsForTest();
			const { todoList } = renderTodoApp();
			const seeded = Array.from({ length: count }, (_, index) => ({
				id: index + 1,
				text: `todo ${index + 1}`,
				completed: false,
			}));
			todoStore.setTodos(seeded);
			await flushBatchCommit();

			expect(todoList.children).toHaveLength(count);

			return countDomMutations(todoList, () => toggleTodo(1));
		}

		it('mutates a bounded number of nodes at N=20', async () => {
			const mutations = await mutationsForSingleToggle(20);
			expect(mutations).toBeLessThan(25);
		});

		it('mutates a bounded number of nodes at N=100', async () => {
			const mutations = await mutationsForSingleToggle(100);
			expect(mutations).toBeLessThan(25);
		});

		it('does not scale with N', async () => {
			const atTwenty = await mutationsForSingleToggle(20);
			const atHundred = await mutationsForSingleToggle(100);
			expect(atHundred).toBeLessThanOrEqual(atTwenty + 10);
		});
	});
});
