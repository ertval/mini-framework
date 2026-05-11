import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import { FILTERS, resetTodoIdsForTest, todoStore } from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * The current Happy DOM version in this project has a selector-parser issue for
 * dashed class names, so this helper keeps C03 tests focused on app behavior.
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
 * Mounts the TodoMVC app into an isolated test container.
 *
 * Each test gets a fresh DOM tree so input values and rendered list items do
 * not leak between C03 add-flow cases.
 *
 * @returns {{ container: HTMLDivElement, input: HTMLInputElement, todoList: HTMLUListElement }}
 */
function renderTodoApp() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		input: findByClassName(container, 'new-todo'),
		todoList: findByClassName(container, 'todo-list'),
	};
}

/**
 * Dispatches the keyboard event shape used by the framework's declarative `onKeyDown` binding.
 *
 * @param {HTMLInputElement} input - Input receiving the simulated key press.
 * @param {string} key - Keyboard key name, such as `Enter` or `a`.
 */
function pressKey(input, key) {
	input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

describe('TodoMVC add flow (C03)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('adds a trimmed todo, clears the input, and renders the todo label on Enter', () => {
		const { input, todoList } = renderTodoApp();
		input.value = '  Learn signals  ';

		pressKey(input, 'Enter');

		expect(todoStore.todos()).toEqual([
			{
				id: 1,
				text: 'Learn signals',
				completed: false,
			},
		]);
		expect(input.value).toBe('');
		expect(todoList.children).toHaveLength(1);
		expect(todoList.children[0].hasAttribute('class')).toBe(false);
		expect(todoList.children[0].getElementsByTagName('label')[0]?.textContent).toBe(
			'Learn signals',
		);
	});

	it('ignores non-Enter keys without clearing the input', () => {
		const { input, todoList } = renderTodoApp();
		input.value = 'Keep typing';

		pressKey(input, 'a');

		expect(todoStore.todos()).toEqual([]);
		expect(input.value).toBe('Keep typing');
		expect(todoList.children).toHaveLength(0);
	});

	it('clears whitespace-only input on Enter without creating a todo', () => {
		const { input, todoList } = renderTodoApp();
		input.value = '   ';

		pressKey(input, 'Enter');

		expect(todoStore.todos()).toEqual([]);
		expect(input.value).toBe('');
		expect(todoList.children).toHaveLength(0);
	});

	it('reuses existing todo rows when a later todo is added', () => {
		const { input, todoList } = renderTodoApp();
		input.value = 'First';
		pressKey(input, 'Enter');
		const firstRow = todoList.children[0];

		input.value = 'Second';
		pressKey(input, 'Enter');

		expect(todoList.children).toHaveLength(2);
		expect(todoList.children[0]).toBe(firstRow);
		expect(todoList.children[1].getElementsByTagName('label')[0]?.textContent).toBe('Second');
	});
});
