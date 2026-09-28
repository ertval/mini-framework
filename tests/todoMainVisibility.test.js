import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import {
	addTodo,
	FILTERS,
	removeTodo,
	resetTodoIdsForTest,
	todoStore,
} from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * The footer and toggle/destroy suites use this traversal helper because dashed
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
 * Mounts the TodoMVC app and exposes the `section.main` element.
 *
 * @returns {{ container: HTMLDivElement, main: HTMLElement }}
 */
function renderMainSection() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		main: findByClassName(container, 'main'),
	};
}

describe('TodoMVC .main visibility (C16)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('keeps section.main in the DOM but hidden before any todos exist', () => {
		const { main } = renderMainSection();

		expect(main).toBeInstanceOf(HTMLElement);
		expect(main.getAttribute('class')).toBe('main');
		expect(main.style.display).toBe('none');
	});

	it('shows section.main as soon as the first todo is added', () => {
		const { main } = renderMainSection();

		expect(main.style.display).toBe('none');

		addTodo('First todo');

		expect(main.style.display).toBe('');
	});

	it('stays visible while more than one todo remains', () => {
		const { main } = renderMainSection();
		const first = addTodo('First todo');
		addTodo('Second todo');

		expect(main.style.display).toBe('');

		removeTodo(first.id);

		expect(main.style.display).toBe('');
	});

	it('hides section.main again after the last todo is destroyed', () => {
		const { main } = renderMainSection();
		const only = addTodo('Only todo');

		expect(main.style.display).toBe('');

		removeTodo(only.id);

		expect(main.style.display).toBe('none');
	});

	it('reacts to store mutations that happen before the first render', () => {
		addTodo('Seeded todo');

		const { main } = renderMainSection();

		expect(main.style.display).toBe('');
	});

	it('does not depend on the active filter to decide visibility', () => {
		const { main } = renderMainSection();
		addTodo('Active only');
		addTodo('Completed one');

		expect(main.style.display).toBe('');

		todoStore.setFilter(FILTERS.COMPLETED);
		expect(main.style.display).toBe('');

		todoStore.setFilter(FILTERS.ALL);
		expect(main.style.display).toBe('');
	});
});
