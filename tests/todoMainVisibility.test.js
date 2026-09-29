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
 * Mounts the TodoMVC app and exposes the `section.main` element.
 *
 * @returns {{ container: HTMLDivElement, main: HTMLElement }}
 */
function renderMainSection() {
	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		main: container.querySelector('.main'),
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
