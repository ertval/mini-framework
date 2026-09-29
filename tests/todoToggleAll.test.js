import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import {
	addTodo,
	FILTERS,
	removeTodo,
	resetTodoIdsForTest,
	todoStore,
	toggleTodo,
} from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * Mirrors the helper used by the footer and toggle/destroy suites because dashed
 * class selectors are not reliable in this project's current Happy DOM setup.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching element, or null when no match exists.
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
 * Mounts the TodoMVC app and exposes the pieces C17 owns.
 *
 * @returns {{ container: HTMLDivElement, toggleAll: HTMLInputElement, todoList: HTMLUListElement, todoCount: HTMLElement, clearCompleted: HTMLElement }}
 */
function renderTodoApp() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		toggleAll: container.querySelector('#toggle-all'),
		todoList: findByClassName(container, 'todo-list'),
		todoCount: findByClassName(container, 'todo-count'),
		clearCompleted: findByClassName(container, 'clear-completed'),
	};
}

/**
 * Simulates a real user click on `#toggle-all`.
 *
 * Neither Happy DOM nor jsdom flips `checked` for a synthetic `click()`, so the
 * property is set first and the `change` event is dispatched afterwards, which
 * is the sequence a browser produces.
 *
 * @param {HTMLInputElement} toggleAll - The `#toggle-all` checkbox.
 * @param {boolean} checked - Checked state the click should produce.
 */
function clickToggleAll(toggleAll, checked) {
	toggleAll.checked = checked;
	toggleAll.dispatchEvent(new Event('change', { bubbles: true }));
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
 * Clicks a single row's `.toggle` checkbox.
 *
 * @param {HTMLUListElement} todoList - The rendered `.todo-list`.
 * @param {number} index - Index of the row to toggle.
 */
function clickRowToggle(todoList, index) {
	const row = todoList.children[index];
	findByClassName(row, 'toggle').dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TodoMVC toggle all (C17)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('renders an unchecked #toggle-all while no todos exist', () => {
		const { toggleAll } = renderTodoApp();

		expect(toggleAll).toBeInstanceOf(HTMLInputElement);
		expect(toggleAll.checked).toBe(false);
	});

<<<<<<< HEAD
	it('completes every todo when #toggle-all is checked', async () => {
=======
	it('completes every todo when #toggle-all is checked', () => {
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		const { toggleAll, todoList, todoCount, clearCompleted } = renderTodoApp();
		addTodo('First');
		addTodo('Second');
		addTodo('Third');

		clickToggleAll(toggleAll, true);
<<<<<<< HEAD
		// toggleAll commits inside batch(), so dependent effects flush in a microtask.
		await Promise.resolve();

		expect(todoStore.todos().map(({ completed }) => completed)).toEqual([true, true, true]);
=======

		expect(todoStore.todos().map(({ completed }) => completed)).toEqual([
			true,
			true,
			true,
		]);
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		expect(completedClasses(todoList)).toEqual([true, true, true]);
		expect(todoCount.textContent).toBe('0 items left');
		expect(clearCompleted.style.display).toBe('');
		expect(toggleAll.checked).toBe(true);
	});

<<<<<<< HEAD
	it('reactivates every todo when #toggle-all is unchecked again', async () => {
=======
	it('reactivates every todo when #toggle-all is unchecked again', () => {
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		const { toggleAll, todoList, todoCount, clearCompleted } = renderTodoApp();
		addTodo('First');
		addTodo('Second');
		addTodo('Third');

		clickToggleAll(toggleAll, true);
		clickToggleAll(toggleAll, false);
<<<<<<< HEAD
		// toggleAll commits inside batch(), so dependent effects flush in a microtask.
		await Promise.resolve();

		expect(todoStore.todos().map(({ completed }) => completed)).toEqual([false, false, false]);
=======

		expect(todoStore.todos().map(({ completed }) => completed)).toEqual([
			false,
			false,
			false,
		]);
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		expect(completedClasses(todoList)).toEqual([false, false, false]);
		expect(todoCount.textContent).toBe('3 items left');
		expect(clearCompleted.style.display).toBe('none');
		expect(toggleAll.checked).toBe(false);
	});

	it('stays unchecked while only some todos are completed', () => {
		const { toggleAll, todoList } = renderTodoApp();
		const first = addTodo('First');
		addTodo('Second');

		toggleTodo(first.id);

		expect(completedClasses(todoList)).toEqual([true, false]);
		expect(toggleAll.checked).toBe(false);
	});

	it('checks #toggle-all when the last remaining todo is completed individually', () => {
		const { toggleAll, todoList } = renderTodoApp();
		addTodo('First');
		addTodo('Second');

		clickRowToggle(todoList, 0);
		expect(completedClasses(todoList)).toEqual([true, false]);
		expect(toggleAll.checked).toBe(false);

		clickRowToggle(todoList, 1);

		expect(completedClasses(todoList)).toEqual([true, true]);
		expect(toggleAll.checked).toBe(true);
	});

	it('unchecks #toggle-all when a completed todo is reactivated individually', () => {
		const { toggleAll, todoList } = renderTodoApp();
		addTodo('First');
		addTodo('Second');

		clickToggleAll(toggleAll, true);
		expect(toggleAll.checked).toBe(true);

		clickRowToggle(todoList, 1);

		expect(completedClasses(todoList)).toEqual([true, false]);
		expect(toggleAll.checked).toBe(false);
	});

	it('keeps #toggle-all unchecked after every todo is destroyed', () => {
		const { toggleAll, todoList } = renderTodoApp();
		const first = addTodo('First');
		const second = addTodo('Second');

		clickToggleAll(toggleAll, true);
		removeTodo(first.id);
		removeTodo(second.id);

		expect(todoList.children).toHaveLength(0);
		expect(toggleAll.checked).toBe(false);
	});

	it('reflects pre-existing completion state on the first render (seed-then-mount)', () => {
		todoStore.setTodos([
			{ id: 1, text: 'Seeded done', completed: true },
			{ id: 2, text: 'Seeded open', completed: false },
		]);

		const { toggleAll } = renderTodoApp();

		expect(toggleAll.checked).toBe(false);

		todoStore.setTodos([
			{ id: 1, text: 'Seeded done', completed: true },
			{ id: 2, text: 'Seeded open', completed: true },
		]);

		expect(toggleAll.checked).toBe(true);
	});
});
