/**
 * Locks the row-part lookup that `MainSection` uses to update a keyed todo row
 * in place.
 *
 * ## Why this suite exists
 *
 * `MainSection.getTodoItemParts` used to be backed by a hand-rolled **recursive**
 * `findByClassName` walk. Its doc comment justified that with the claim that the
 * project's test DOM "has known selector issues" — a claim that is false. Every
 * selector this lookup needs resolves under happy-dom, dashed class names
 * included, so the walk was pure cost in the row-update hot path. The helper is
 * now three `querySelector` calls scoped to the row element.
 *
 * ## Why the DETACHED cases are the interesting ones
 *
 * `syncTodoList` runs `updateTodoItem` on a freshly created `<li>` **before**
 * `insertBefore` puts it into `.todo-list`, so the very first lookup for every
 * new row happens while that row is still detached. The whole app is also mounted
 * into a detached container by `tests/todoMainVisibility.test.js` and
 * `tests/app.test.js`. Those are the cases a document-scoped query would fail, so
 * they are covered explicitly here rather than left to the other suites.
 *
 * ## Boot idiom
 *
 * Copied from `tests/todoIntegration.test.js`: `main.js` has import-time side
 * effects, so it is loaded with a dynamic `import()` between `vi.resetModules()`
 * calls. `MainSection` and `TodoItem` are imported dynamically *after* the boot so
 * the helper under test belongs to the same fresh module instance as the booted
 * app, and its `todoItemParts` WeakMap is the one the render path actually uses.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PERSIST_KEY, PERSIST_VERSION } from '../src/todoapp/persist.js';

/**
 * The ambient happy-dom `localStorage` accessor, captured before any test
 * replaces it, so the real global can be restored exactly as it was found.
 */
const localStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

/**
 * Location of the module under test, for the structural guard in the last block.
 */
const MAIN_SECTION_PATH = resolve(process.cwd(), 'src/todoapp/components/MainSection.js');

/**
 * Builds an in-memory `Storage` stand-in.
 *
 * @returns {object} Fake storage with a readable `entries` map.
 */
function createFakeStorage() {
	const entries = new Map();

	return {
		entries,
		getItem: (key) => (entries.has(key) ? entries.get(key) : null),
		setItem: (key, value) => entries.set(key, String(value)),
		removeItem: (key) => entries.delete(key),
		clear: () => entries.clear(),
	};
}

/**
 * Boots the real application through `src/todoapp/main.js` into `#app`.
 *
 * @param {{ seed?: Array<object> | null }} [options] - Boot options.
 * @param {Array<object>} [options.seed] - Todos to pre-seed into storage, forcing a hydration.
 * @returns {Promise<object>} Boot handles: `app`, `mainSection`, `store` and `TodoItem`.
 */
async function bootApp({ seed = null } = {}) {
	vi.resetModules();
	document.body.innerHTML = '<div id="app"></div>';
	window.location.hash = '#/';

	const storage = createFakeStorage();
	Object.defineProperty(globalThis, 'localStorage', {
		value: storage,
		configurable: true,
		writable: true,
	});

	if (seed !== null) {
		storage.setItem(PERSIST_KEY, JSON.stringify({ version: PERSIST_VERSION, todos: seed }));
	}

	const store = await import('../src/todoapp/store.js');
	await import('../src/todoapp/main.js');

	return {
		app: document.querySelector('#app'),
		mainSection: await import('../src/todoapp/components/MainSection.js'),
		store,
		TodoItem: (await import('../src/todoapp/components/TodoItem.js')).TodoItem,
	};
}

/**
 * Mounts the app into a container that is never attached to the document.
 *
 * This is the mount shape used by `tests/todoMainVisibility.test.js` and
 * `tests/app.test.js`, and it is what forces the row lookup to work with no
 * document to consult.
 *
 * @returns {Promise<object>} Detached mount handles: `container`, `mainSection` and `store`.
 */
async function mountDetached() {
	vi.resetModules();

	const store = await import('../src/todoapp/store.js');
	store.resetTodoIdsForTest();
	const { App } = await import('../src/todoapp/App.js');

	const container = document.createElement('div');
	container.appendChild(App());

	return {
		container,
		mainSection: await import('../src/todoapp/components/MainSection.js'),
		store,
	};
}

/**
 * Reads the direct `<li>` children of a `.todo-list`, in render order.
 *
 * @param {Element} root - Element containing the todo list.
 * @returns {Element[]} Rendered rows.
 */
function rows(root) {
	return [...root.querySelectorAll('ul.todo-list > li')];
}

/**
 * Types a todo into `.new-todo` and confirms it with Enter, the way a user does.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @param {string} text - Todo text to submit.
 */
function addTodoViaInput(app, text) {
	const input = app.querySelector('input.new-todo');
	input.value = text;
	input.dispatchEvent(
		new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
	);
}

/**
 * Extracts one top-level function declaration and its body from module source.
 *
 * Braces are counted, so a nested call inside an `if` is part of the body and a
 * sibling function that shares a name fragment is not.
 *
 * @param {string} source - Full module source.
 * @param {string} name - Declared function name.
 * @returns {string} The declaration from `function` through its closing brace.
 */
function declarationOf(source, name) {
	const start = source.indexOf(`function ${name}(`);
	if (start === -1) {
		return '';
	}

	let depth = 0;
	for (let index = source.indexOf('{', start); index < source.length; index += 1) {
		if (source[index] === '{') {
			depth += 1;
		} else if (source[index] === '}') {
			depth -= 1;
			if (depth === 0) {
				return source.slice(start, index + 1);
			}
		}
	}

	return '';
}

describe('MainSection row-part lookup (attached rows)', () => {
	afterEach(() => {
		document.body.replaceChildren();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.resetModules();
	});

	it('returns the official TodoMVC nodes for a row rendered in the document', async () => {
		const { app, mainSection } = await bootApp({
			seed: [{ id: 1, text: 'Row one', completed: false }],
		});
		const [row] = rows(app);

		const found = mainSection.getTodoItemParts(row);

		expect(found.toggle).toBe(row.querySelector('input.toggle'));
		expect(found.label).toBe(row.querySelector('.view label'));
		expect(found.edit).toBe(row.querySelector('input.edit'));
		expect(found.toggle.getAttribute('type')).toBe('checkbox');
		expect(found.label.textContent).toBe('Row one');
		expect(found.edit.value).toBe('Row one');
	});

	it('resolves the dashed TodoMVC class selectors that replaced the walk', async () => {
		const { app } = await bootApp({ seed: [{ id: 1, text: 'Row one', completed: false }] });
		const [row] = rows(app);

		// The four row-scoped class selectors the old doc comment claimed were
		// unresolvable in this project's test DOM. All four resolve.
		for (const selector of ['.toggle', '.view', '.edit', '.view label']) {
			expect(row.querySelector(selector), `row-scoped ${selector}`).not.toBeNull();
		}
	});

	it('never leaves the row it was given', async () => {
		const { app, mainSection } = await bootApp({
			seed: [
				{ id: 1, text: 'Row one', completed: false },
				{ id: 2, text: 'Row two', completed: false },
			],
		});
		const [first, second] = rows(app);

		const found = mainSection.getTodoItemParts(first);

		expect(found.toggle).not.toBe(second.querySelector('input.toggle'));
		expect(found.edit).not.toBe(second.querySelector('input.edit'));
		expect(found.label).not.toBe(second.querySelector('label'));
	});

	it('caches the parts per row so a re-sync costs no further lookups', async () => {
		const { app, mainSection } = await bootApp({
			seed: [{ id: 1, text: 'Row one', completed: false }],
		});
		const [row] = rows(app);

		const first = mainSection.getTodoItemParts(row);

		expect(mainSection.getTodoItemParts(row)).toBe(first);
	});

	it('keeps each row on its own parts across a keyed update', async () => {
		const { app, mainSection, store } = await bootApp();
		addTodoViaInput(app, 'First');
		addTodoViaInput(app, 'Second');

		const [firstRow, secondRow] = rows(app);
		const firstParts = mainSection.getTodoItemParts(firstRow);
		const secondParts = mainSection.getTodoItemParts(secondRow);

		expect(firstParts).not.toBe(secondParts);

		store.toggleTodo(2);

		// Keyed reuse: neither row was recreated, so the cached parts still match.
		expect(rows(app)[0]).toBe(firstRow);
		expect(rows(app)[1]).toBe(secondRow);
		expect(mainSection.getTodoItemParts(firstRow)).toBe(firstParts);
		expect(mainSection.getTodoItemParts(secondRow)).toBe(secondParts);
	});

	it('writes every part it looked up, so the lookup is not dead weight', async () => {
		const { app, mainSection, store } = await bootApp({
			seed: [{ id: 1, text: 'Row one', completed: false }],
		});
		const [row] = rows(app);
		const found = mainSection.getTodoItemParts(row);

		store.toggleTodo(1);

		expect(found.toggle.checked).toBe(true);
		expect(found.toggle.getAttribute('checked')).toBe('true');
		expect(row.getAttribute('class')).toBe('completed');
	});
});

describe('MainSection row-part lookup (detached rows)', () => {
	afterEach(() => {
		document.body.replaceChildren();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.resetModules();
	});

	it('resolves the parts of a row that was never inserted anywhere', async () => {
		const { mainSection, TodoItem } = await bootApp();
		const row = TodoItem({ id: 7, text: 'Detached', completed: false });

		expect(row.isConnected).toBe(false);
		expect(row.parentNode).toBeNull();

		const found = mainSection.getTodoItemParts(row);

		expect(found.toggle.getAttribute('class')).toBe('toggle');
		expect(found.label.textContent).toBe('Detached');
		expect(found.edit.value).toBe('Detached');
	});

	it('resolves the parts of a row whose whole list is detached from the document', async () => {
		const { container, mainSection, store } = await mountDetached();

		store.addTodo('Detached list');

		const [row] = rows(container);
		expect(row.isConnected).toBe(false);
		expect(container.isConnected).toBe(false);

		// The render path itself already performed this lookup: `syncTodoList`
		// calls `updateTodoItem` on a fresh row before `insertBefore` runs.
		const found = mainSection.getTodoItemParts(row);

		expect(found.toggle).toBe(row.querySelector('.toggle'));
		expect(found.label.textContent).toBe('Detached list');
		expect(found.edit.value).toBe('Detached list');
	});

	it('still updates a detached row in place after the lookup was cached', async () => {
		const { container, mainSection, store } = await mountDetached();

		store.addTodo('Detached list');
		const [row] = rows(container);
		const found = mainSection.getTodoItemParts(row);

		store.toggleTodo(1);
		store.editTodo(1, '  Renamed  ');

		expect(found.toggle.checked).toBe(true);
		expect(found.label.textContent).toBe('Renamed');
		expect(found.edit.value).toBe('Renamed');
		expect(mainSection.getTodoItemParts(row)).toBe(found);
	});

	it('scopes the label to .view and ignores a label elsewhere in the row', async () => {
		const { mainSection, TodoItem } = await bootApp();
		const row = TodoItem({ id: 8, text: 'Inner label', completed: false });
		const stray = document.createElement('label');
		stray.textContent = 'Outer label';
		// Prepended, so a bare `label` lookup would hit the stray one first.
		row.prepend(stray);

		expect(mainSection.getTodoItemParts(row).label.textContent).toBe('Inner label');
	});

	it('rejects a row that is missing a required TodoMVC part', async () => {
		const { mainSection } = await bootApp();
		const broken = document.createElement('li');
		broken.appendChild(document.createElement('div'));

		expect(() => mainSection.getTodoItemParts(broken)).toThrow(
			'MainSection: TodoItem row is missing required TodoMVC parts',
		);
	});
});

describe('MainSection source shape', () => {
	it('has no function that calls itself', () => {
		const source = readFileSync(MAIN_SECTION_PATH, 'utf8');
		const names = [...source.matchAll(/^(?:export )?function (\w+)/gm)].map((match) => match[1]);

		expect(names.length).toBeGreaterThan(0);

		for (const name of names) {
			const declaration = declarationOf(source, name);
			const calls = declaration.match(new RegExp(`(?<![\\w.])${name}\\(`, 'g')) ?? [];

			// Exactly one occurrence: the declaration itself, never a self-call.
			expect(calls, `${name} must not be recursive`).toHaveLength(1);
		}
	});
});
