import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import { FILTERS, resetTodoIdsForTest, todoStore } from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * Existing TodoMVC tests avoid selector parsing because dashed class selectors
 * are unreliable in this project's current Happy DOM setup.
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
 * Seeds a mixed todo list so each filter has something meaningful to show.
 */
function seedMixedTodos() {
	todoStore.setTodos([
		{ id: 1, text: 'Active first', completed: false },
		{ id: 2, text: 'Completed middle', completed: true },
		{ id: 3, text: 'Active last', completed: false },
	]);
}

/**
 * Mounts the TodoMVC app and exposes the filter controls under test.
 *
 * @returns {{
 *   container: HTMLDivElement,
 *   todoList: HTMLUListElement,
 *   links: { all: HTMLAnchorElement, active: HTMLAnchorElement, completed: HTMLAnchorElement }
 * }}
 */
function renderFilteredApp() {
	const container = document.createElement('div');
	container.appendChild(App());

	const todoList = findByClassName(container, 'todo-list');
	const [all, active, completed] = findByClassName(container, 'filters').getElementsByTagName('a');

	return {
		container,
		todoList,
		links: {
			all,
			active,
			completed,
		},
	};
}

/**
 * Reads visible todo label text in rendered order.
 *
 * @param {HTMLUListElement} todoList - Rendered `.todo-list` element.
 * @returns {Array<string>} Text content from each visible todo label.
 */
function visibleTodoLabels(todoList) {
	return Array.from(todoList.children).map(
		(todoItem) => todoItem.getElementsByTagName('label')[0].textContent,
	);
}

/**
 * Clicks a filter link through the DOM event path used by declarative `onClick`.
 *
 * @param {HTMLAnchorElement} link - Footer filter link to activate.
 */
function clickFilter(link) {
	link.click();
}

/**
 * Verifies that exactly one footer filter link has the TodoMVC selected class.
 *
 * @param {{ all: HTMLAnchorElement, active: HTMLAnchorElement, completed: HTMLAnchorElement }} links - Filter links from the footer.
 * @param {'all' | 'active' | 'completed'} selected - Link expected to be selected.
 */
function expectSelectedFilter(links, selected) {
	expect(links.all.classList.contains('selected')).toBe(selected === 'all');
	expect(links.active.classList.contains('selected')).toBe(selected === 'active');
	expect(links.completed.classList.contains('selected')).toBe(selected === 'completed');
}

describe('TodoMVC filter routing (C06)', () => {
	beforeEach(() => {
		window.location.hash = '#/';
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('shows all todos and selects All by default', () => {
		seedMixedTodos();

		const { links, todoList } = renderFilteredApp();

		expect(visibleTodoLabels(todoList)).toEqual([
			'Active first',
			'Completed middle',
			'Active last',
		]);
		expectSelectedFilter(links, FILTERS.ALL);
	});

	it('shows only active todos and selects Active when the active filter is set', () => {
		seedMixedTodos();
		todoStore.setFilter(FILTERS.ACTIVE);

		const { links, todoList } = renderFilteredApp();

		expect(visibleTodoLabels(todoList)).toEqual(['Active first', 'Active last']);
		expectSelectedFilter(links, FILTERS.ACTIVE);
	});

	it('shows only completed todos and selects Completed when the completed filter is set', () => {
		seedMixedTodos();
		todoStore.setFilter(FILTERS.COMPLETED);

		const { links, todoList } = renderFilteredApp();

		expect(visibleTodoLabels(todoList)).toEqual(['Completed middle']);
		expectSelectedFilter(links, FILTERS.COMPLETED);
	});

	it('updates the filter signal, selected link, and visible rows when filter links are clicked', () => {
		seedMixedTodos();
		const { links, todoList } = renderFilteredApp();

		clickFilter(links.active);

		expect(todoStore.filter()).toBe(FILTERS.ACTIVE);
		expect(visibleTodoLabels(todoList)).toEqual(['Active first', 'Active last']);
		expectSelectedFilter(links, FILTERS.ACTIVE);

		clickFilter(links.completed);

		expect(todoStore.filter()).toBe(FILTERS.COMPLETED);
		expect(visibleTodoLabels(todoList)).toEqual(['Completed middle']);
		expectSelectedFilter(links, FILTERS.COMPLETED);

		clickFilter(links.all);

		expect(todoStore.filter()).toBe(FILTERS.ALL);
		expect(visibleTodoLabels(todoList)).toEqual([
			'Active first',
			'Completed middle',
			'Active last',
		]);
		expectSelectedFilter(links, FILTERS.ALL);
	});
});
