import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import {
	addTodo,
	FILTERS,
	resetTodoIdsForTest,
	todoStore,
	toggleTodo,
} from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * Sibling TodoMVC test files use this traversal helper because dashed class
 * selectors are unreliable in this project's Happy DOM setup.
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
 * Mounts the TodoMVC app and exposes the `.clear-completed` button.
 *
 * Tests mutate the shared store after rendering to prove the button reacts to
 * signal updates instead of relying on a one-time render.
 *
 * @returns {{ container: HTMLDivElement, clearButton: HTMLButtonElement }}
 */
function renderClearCompleted() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		clearButton: findByClassName(container, 'clear-completed'),
	};
}

describe('TodoMVC clear completed (C08)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('keeps the clear-completed button in the DOM but hidden with no completed todos', () => {
		const { clearButton } = renderClearCompleted();

		addTodo('Active todo');

		expect(clearButton).toBeInstanceOf(HTMLButtonElement);
		expect(clearButton.style.display).toBe('none');
	});

	it('hides the clear-completed button when the todo list is empty', () => {
		const { clearButton } = renderClearCompleted();

		expect(clearButton.style.display).toBe('none');
	});

	it('shows the clear-completed button once at least one todo is completed', () => {
		const { clearButton } = renderClearCompleted();
		const first = addTodo('First');
		addTodo('Second');

		expect(clearButton.style.display).toBe('none');

		toggleTodo(first.id);

		expect(clearButton.style.display).toBe('');
	});

	it('removes only completed todos when clicked, leaving active todos in place', () => {
		const { clearButton } = renderClearCompleted();
		const first = addTodo('First');
		const second = addTodo('Second');
		const third = addTodo('Third');

		toggleTodo(first.id);
		toggleTodo(third.id);

		expect(clearButton.style.display).toBe('');

		clearButton.dispatchEvent(new Event('click', { bubbles: true }));

		const remaining = todoStore.todos();
		expect(remaining).toHaveLength(1);
		expect(remaining[0].id).toBe(second.id);
		expect(remaining[0].text).toBe('Second');
		expect(remaining[0].completed).toBe(false);
	});

	it('hides the clear-completed button again after clearing all completed todos', async () => {
		const { clearButton } = renderClearCompleted();
		const first = addTodo('First');
		addTodo('Second');

		toggleTodo(first.id);

		expect(clearButton.style.display).toBe('');

		clearButton.dispatchEvent(new Event('click', { bubbles: true }));
		// clearCompleted commits inside batch(), so dependent effects flush in a microtask.
		await Promise.resolve();

		expect(clearButton.style.display).toBe('none');
	});

	it('reflects pre-existing completed todos on the first render (seed-then-mount)', () => {
		addTodo('Seeded active');
		const completed = addTodo('Seeded completed');
		toggleTodo(completed.id);

		const { clearButton } = renderClearCompleted();

		expect(clearButton.style.display).toBe('');
	});

	it('does nothing when clicked while no todos are completed', () => {
		const { clearButton } = renderClearCompleted();
		addTodo('Active one');
		addTodo('Active two');

		clearButton.dispatchEvent(new Event('click', { bubbles: true }));

		expect(todoStore.todos()).toHaveLength(2);
	});
});
