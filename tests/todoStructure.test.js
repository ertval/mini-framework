import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import { FILTERS, resetTodoIdsForTest, setEditingId, todoStore } from '../src/todoapp/store.js';

/**
 * Resolves a repository-relative path to an absolute one.
 *
 * The stylesheet assertions read real files instead of the DOM because the test
 * harness never loads `index.html`, so `document.head` cannot prove the link
 * element shipped in the real page. This mirrors the `process.cwd()` idiom used
 * by `tests/compliance.test.js`.
 *
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} Absolute path on disk.
 */
function resolveFromRoot(relativePath) {
	return join(process.cwd(), relativePath);
}

/**
 * Mounts the TodoMVC app into an isolated container so each test starts clean.
 *
 * `App()` returns a DocumentFragment, so appending it splays `section.todoapp`
 * and `footer.info` into the container as siblings. That sibling relationship is
 * part of what the official TodoMVC examples require, so the container is the
 * closest thing the test DOM has to a real `<body>`.
 *
 * @returns {HTMLDivElement} Container holding the fully rendered app.
 */
function renderTodoApp() {
	const container = document.createElement('div');
	document.body.appendChild(container);
	container.appendChild(App());

	return container;
}

/**
 * Reads the `.todo-list` rows rendered for the current store state.
 *
 * @param {HTMLDivElement} container - Rendered app container.
 * @returns {Array<HTMLLIElement>} Direct `<li>` children of `.todo-list`.
 */
function todoRows(container) {
	return [...container.querySelectorAll('ul.todo-list > li')];
}

describe('TodoMVC structural parity with the official examples (C12b)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		setEditingId(null);
		resetTodoIdsForTest();
		document.body.replaceChildren();
	});

	it('renders section.todoapp as the app root next to footer.info', () => {
		const container = renderTodoApp();

		const app = container.querySelector('section.todoapp');
		expect(app).not.toBeNull();
		expect(app.tagName).toBe('SECTION');
		expect(container.children[0]).toBe(app);
	});

	it('renders header.header with the h1 title inside section.todoapp', () => {
		const app = renderTodoApp().querySelector('section.todoapp');

		const header = app.querySelector(':scope > header.header');
		expect(header).not.toBeNull();
		expect(header.querySelector('h1').textContent).toBe('todos');
	});

	it('renders the autofocus .new-todo input with the official placeholder', () => {
		const newTodo = renderTodoApp().querySelector('section.todoapp input.new-todo');

		expect(newTodo).not.toBeNull();
		expect(newTodo.tagName).toBe('INPUT');
		expect(newTodo.getAttribute('placeholder')).toBe('What needs to be done?');
		expect(newTodo.hasAttribute('autofocus')).toBe(true);
	});

	it('renders section.main with #toggle-all and its sibling label', () => {
		const main = renderTodoApp().querySelector('section.todoapp > section.main');

		expect(main).not.toBeNull();

		const toggleAll = main.querySelector('input#toggle-all');
		expect(toggleAll).not.toBeNull();
		expect(toggleAll.classList.contains('toggle-all')).toBe(true);

		const label = main.querySelector('label[for="toggle-all"]');
		expect(label).not.toBeNull();
		expect(label.textContent).toBe('Mark all as complete');
	});

	it('renders ul.todo-list as the direct child of section.main', () => {
		const todoList = renderTodoApp().querySelector('section.todoapp section.main ul.todo-list');

		expect(todoList).not.toBeNull();
		expect(todoList.tagName).toBe('UL');
		expect(todoList.classList.contains('todo-list')).toBe(true);
	});

	it('renders exactly one li per todo inside ul.todo-list', () => {
		const container = renderTodoApp();
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
			{ id: 3, text: 'Third', completed: false },
		]);

		expect(todoRows(container)).toHaveLength(3);
	});

	it('gives every row the official .view toggle, label, destroy and .edit parts', () => {
		const container = renderTodoApp();
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);

		for (const row of todoRows(container)) {
			const view = row.querySelector('div.view');
			expect(view).not.toBeNull();

			const toggle = view.querySelector('input.toggle');
			expect(toggle).not.toBeNull();
			expect(toggle.getAttribute('type')).toBe('checkbox');

			const label = view.querySelector('label');
			expect(label).not.toBeNull();

			const destroy = view.querySelector('button.destroy');
			expect(destroy).not.toBeNull();

			const edit = row.querySelector('input.edit');
			expect(edit).not.toBeNull();
			expect(edit.getAttribute('value')).toBe(label.textContent);
		}
	});

	it('marks the completed row with li.completed and leaves the rest unclassed', () => {
		const container = renderTodoApp();
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: true },
			{ id: 3, text: 'Third', completed: false },
		]);

		const completed = container.querySelectorAll('ul.todo-list > li.completed');
		expect(completed).toHaveLength(1);
		expect(completed[0].querySelector('div.view label').textContent).toBe('Second');
	});

	it('renders the footer counter with singular and plural labels', () => {
		const container = renderTodoApp();

		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);

		const footer = container.querySelector('section.todoapp footer.footer');
		expect(footer).not.toBeNull();

		const todoCount = footer.querySelector('span.todo-count');
		expect(todoCount).not.toBeNull();
		expect(todoCount.querySelector('strong').textContent).toBe('2');
		expect(todoCount.textContent).toBe('2 items left');

		todoStore.setTodos([{ id: 1, text: 'Only one', completed: false }]);

		expect(todoCount.querySelector('strong').textContent).toBe('1');
		expect(todoCount.textContent).toBe('1 item left');
	});

	it('renders the three filter links in the official order with their hrefs', () => {
		const filters = renderTodoApp().querySelector('footer.footer ul.filters');

		expect(filters).not.toBeNull();

		const items = filters.querySelectorAll('li');
		expect(items).toHaveLength(3);

		const links = [...filters.querySelectorAll('li a')];
		expect(links.map((link) => link.getAttribute('href'))).toEqual([
			'#/',
			'#/active',
			'#/completed',
		]);
		expect(links.map((link) => link.textContent)).toEqual(['All', 'Active', 'Completed']);
	});

	it('keeps exactly one .selected filter link for every filter', () => {
		for (const filter of [FILTERS.ALL, FILTERS.ACTIVE, FILTERS.COMPLETED]) {
			const container = renderTodoApp();
			todoStore.setFilter(filter);

			const selected = container.querySelectorAll('footer.footer a.selected');
			expect(selected).toHaveLength(1);
			expect(selected[0].getAttribute('href')).toBe(
				filter === FILTERS.ALL ? '#/' : filter === FILTERS.ACTIVE ? '#/active' : '#/completed',
			);
		}
	});

	it('renders button.clear-completed with the official label', () => {
		const clearCompleted = renderTodoApp().querySelector('footer.footer button.clear-completed');

		expect(clearCompleted).not.toBeNull();
		expect(clearCompleted.tagName).toBe('BUTTON');
		expect(clearCompleted.textContent).toBe('Clear completed');
	});

	it('renders footer.info as a sibling of section.todoapp with three paragraphs', () => {
		const container = renderTodoApp();

		const app = container.querySelector('section.todoapp');
		const info = container.querySelector('footer.info');

		expect(info).not.toBeNull();
		expect(app.contains(info)).toBe(false);
		expect(app.nextElementSibling).toBe(info);
		expect(info.querySelectorAll('p')).toHaveLength(3);
	});

	it('renders the official info paragraph text and the TodoMVC link', () => {
		const paragraphs = [...renderTodoApp().querySelectorAll('footer.info p')].map(
			(paragraph) => paragraph.textContent,
		);

		expect(paragraphs).toContain('Double-click to edit a todo');
		expect(paragraphs).toContain('Part of TodoMVC');

		const link = renderTodoApp().querySelector('footer.info p a[href="http://todomvc.com"]');
		expect(link).not.toBeNull();
		expect(link.textContent).toBe('TodoMVC');
	});

	it('credits every contributor by name, ordered by the track each one owned', () => {
		const paragraph = renderTodoApp().querySelectorAll('footer.info p')[1];
		const link = paragraph.querySelector('a');

		expect(paragraph.textContent).toBe(
			'Created by Magnus Edvall, Sofia Busho, Alex Smyroglou and Ertval Karameta',
		);
		expect(paragraph.querySelectorAll('a')).toHaveLength(1);
		expect(link.getAttribute('href')).toBe('https://platform.zone01.gr/git/sbusho/mini-framework');
	});

	it('links the vendored todomvc-app.css stylesheet from index.html', () => {
		const indexHtml = readFileSync(resolveFromRoot('src/todoapp/index.html'), 'utf8');

		expect(indexHtml).toMatch(
			/<link\s+rel="stylesheet"\s+href="\.\/styles\/todomvc-app\.css"\s*\/?>/,
		);
	});

	it('vendors a non-empty todomvc-app.css with the adjacency rules the DOM needs', () => {
		const css = readFileSync(resolveFromRoot('src/todoapp/styles/todomvc-app.css'), 'utf8');

		expect(css.length).toBeGreaterThan(0);
		expect(css).toContain('.toggle-all + label');
		expect(css).toContain('.todo-list li .toggle:checked + label');
		expect(css).toContain('.todo-list li .edit');
		expect(css).toContain('.todo-list li.editing .edit');
		expect(css).toContain('.todo-list li.editing .view');
		expect(css).toContain('.todo-list li.completed label');
		expect(css).toContain('.todo-list li .destroy');
		expect(css).toContain('.todo-list li:hover .destroy');
		expect(css).toContain('.filters li a.selected');
	});
});
