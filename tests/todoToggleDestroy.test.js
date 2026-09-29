import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import { FILTERS, resetTodoIdsForTest, todoStore } from '../src/todoapp/store.js';

/**
 * Mounts the TodoMVC app into an isolated test container.
 *
 * C04 tests seed `todoStore` before rendering because the add-input behavior is
 * covered by C03 and is not part of the toggle/destroy ticket.
 *
 * @returns {{ container: HTMLDivElement, todoList: HTMLUListElement }}
 */
function renderTodoApp() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		todoList: container.querySelector('.todo-list'),
	};
}

/**
 * Reads the first rendered todo row and its C04 controls.
 *
 * The list re-renders after store changes, so tests call this again after each
 * interaction instead of keeping references to detached DOM nodes.
 *
 * @param {HTMLUListElement} todoList - Rendered `.todo-list` element.
 * @returns {{ item: HTMLLIElement, toggle: HTMLInputElement, destroy: HTMLButtonElement, label: HTMLLabelElement }}
 */
function firstTodoControls(todoList) {
	const item = todoList.children[0];

	return {
		item,
		toggle: item.querySelector('.toggle'),
		destroy: item.querySelector('.destroy'),
		label: item.getElementsByTagName('label')[0],
	};
}

/**
 * Dispatches the native change event used by the `.toggle` checkbox binding.
 *
 * @param {HTMLInputElement} toggle - Checkbox control receiving the simulated change.
 */
function changeToggle(toggle) {
	toggle.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TodoMVC toggle and destroy flow (C04)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('renders each todo with the required toggle and destroy controls', () => {
		todoStore.setTodos([
			{ id: 1, text: 'Active todo', completed: false },
			{ id: 2, text: 'Completed todo', completed: true },
		]);

		const { todoList } = renderTodoApp();
		const first = firstTodoControls(todoList);
		const second = {
			item: todoList.children[1],
			toggle: todoList.children[1].querySelector('.toggle'),
			destroy: todoList.children[1].querySelector('.destroy'),
		};

		expect(todoList.children).toHaveLength(2);
		expect(first.toggle).toBeInstanceOf(HTMLInputElement);
		expect(first.destroy).toBeInstanceOf(HTMLButtonElement);
		expect(first.item.classList.contains('completed')).toBe(false);
		expect(first.toggle.checked).toBe(false);
		expect(second.toggle).toBeInstanceOf(HTMLInputElement);
		expect(second.destroy).toBeInstanceOf(HTMLButtonElement);
		expect(second.item.classList.contains('completed')).toBe(true);
		expect(second.toggle.checked).toBe(true);
	});

	it('checks and unchecks a todo through the .toggle checkbox', () => {
		todoStore.setTodos([{ id: 1, text: 'Toggle me', completed: false }]);
		const { todoList } = renderTodoApp();

		changeToggle(firstTodoControls(todoList).toggle);

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Toggle me', completed: true }]);
		expect(firstTodoControls(todoList).item.classList.contains('completed')).toBe(true);
		expect(firstTodoControls(todoList).toggle.checked).toBe(true);

		changeToggle(firstTodoControls(todoList).toggle);

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Toggle me', completed: false }]);
		expect(firstTodoControls(todoList).item.classList.contains('completed')).toBe(false);
		expect(firstTodoControls(todoList).toggle.checked).toBe(false);
	});

	it('removes a todo through the .destroy button', () => {
		todoStore.setTodos([
			{ id: 1, text: 'Remove me', completed: false },
			{ id: 2, text: 'Keep me', completed: false },
		]);
		const { todoList } = renderTodoApp();

		firstTodoControls(todoList).destroy.click();

		expect(todoStore.todos()).toEqual([{ id: 2, text: 'Keep me', completed: false }]);
		expect(todoList.children).toHaveLength(1);
		expect(firstTodoControls(todoList).label.textContent).toBe('Keep me');
	});
});
