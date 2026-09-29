import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import {
	addTodo,
	FILTERS,
	removeTodo,
	resetTodoIdsForTest,
	todoStore,
	toggleAll,
	toggleTodo,
} from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * Other TodoMVC tests use this traversal helper because dashed class selectors
 * are not reliable in this project's current Happy DOM setup.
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
 * Mounts the TodoMVC app and exposes only the footer pieces C05 owns.
 *
 * Tests mutate the shared store after rendering to prove the footer reacts to
 * signal updates instead of relying on a one-time render.
 *
 * @returns {{ container: HTMLDivElement, footer: HTMLElement, todoCount: HTMLSpanElement, countNumber: HTMLElement }}
 */
function renderFooter() {
	const container = document.createElement('div');
	container.appendChild(App());

	const footer = findByClassName(container, 'footer');
	const todoCount = findByClassName(footer, 'todo-count');

	return {
		container,
		footer,
		todoCount,
		countNumber: todoCount.getElementsByTagName('strong')[0],
	};
}

describe('TodoMVC footer logic (C05)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('keeps the footer in the DOM but hidden before any todos exist', () => {
		const { footer, countNumber, todoCount } = renderFooter();

		expect(footer).toBeInstanceOf(HTMLElement);
		expect(footer.style.display).toBe('none');
		expect(countNumber.textContent).toBe('0');
		expect(todoCount.textContent).toBe('0 items left');
	});

	it('shows the footer and singular count after adding one active todo', () => {
		const { footer, countNumber, todoCount } = renderFooter();

		addTodo('Learn reactive bindings');

		expect(footer.style.display).toBe('');
		expect(countNumber.textContent).toBe('1');
		expect(todoCount.textContent).toBe('1 item left');
	});

	it('counts only active todos when completion state changes', () => {
		const { countNumber, todoCount } = renderFooter();
		const first = addTodo('First');
		addTodo('Second');
		addTodo('Third');

		expect(countNumber.textContent).toBe('3');
		expect(todoCount.textContent).toBe('3 items left');

		toggleTodo(first.id);

		expect(countNumber.textContent).toBe('2');
		expect(todoCount.textContent).toBe('2 items left');
	});

	it('updates the counter to zero when all todos are completed', async () => {
		const { footer, countNumber, todoCount } = renderFooter();
		addTodo('First');
		addTodo('Second');

		toggleAll(true);
		// toggleAll commits inside batch(), so dependent effects flush in a microtask.
		await Promise.resolve();

		expect(footer.style.display).toBe('');
		expect(countNumber.textContent).toBe('0');
		expect(todoCount.textContent).toBe('0 items left');
	});

	it('hides the footer again once every todo has been removed', () => {
		const { footer } = renderFooter();
		const first = addTodo('First');
		const second = addTodo('Second');

		expect(footer.style.display).toBe('');

		removeTodo(first.id);
		removeTodo(second.id);

		expect(footer.style.display).toBe('none');
	});

	it('restores the singular label when the active count drops back to one', () => {
		const { countNumber, todoCount } = renderFooter();
		const first = addTodo('First');
		addTodo('Second');

		expect(todoCount.textContent).toBe('2 items left');

		toggleTodo(first.id);

		expect(countNumber.textContent).toBe('1');
		expect(todoCount.textContent).toBe('1 item left');
	});

	it('reflects pre-existing todos on the first render (seed-then-mount)', () => {
		addTodo('Seeded first');
		addTodo('Seeded second');

		const { footer, countNumber, todoCount } = renderFooter();

		expect(footer.style.display).toBe('');
		expect(countNumber.textContent).toBe('2');
		expect(todoCount.textContent).toBe('2 items left');
	});
});
