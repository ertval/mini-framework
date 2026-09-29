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
		todoList: container.querySelector('.todo-list'),
		todoCount: container.querySelector('.todo-count'),
		clearCompleted: container.querySelector('.clear-completed'),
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
	row.querySelector('.toggle').dispatchEvent(new Event('change', { bubbles: true }));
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

	it('completes every todo when #toggle-all is checked', async () => {
		const { toggleAll, todoList, todoCount, clearCompleted } = renderTodoApp();
		addTodo('First');
		addTodo('Second');
		addTodo('Third');

		clickToggleAll(toggleAll, true);
		// toggleAll commits inside batch(), so dependent effects flush in a microtask.
		await Promise.resolve();

		expect(todoStore.todos().map(({ completed }) => completed)).toEqual([true, true, true]);
		expect(completedClasses(todoList)).toEqual([true, true, true]);
		expect(todoCount.textContent).toBe('0 items left');
		expect(clearCompleted.style.display).toBe('');
		expect(toggleAll.checked).toBe(true);
	});

	it('reactivates every todo when #toggle-all is unchecked again', async () => {
		const { toggleAll, todoList, todoCount, clearCompleted } = renderTodoApp();
		addTodo('First');
		addTodo('Second');
		addTodo('Third');

		clickToggleAll(toggleAll, true);
		clickToggleAll(toggleAll, false);
		// toggleAll commits inside batch(), so dependent effects flush in a microtask.
		await Promise.resolve();

		expect(todoStore.todos().map(({ completed }) => completed)).toEqual([false, false, false]);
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
