/**
 * C14 — end-to-end integration suite for the TodoMVC reference app.
 *
 * ## Why this file boots `src/todoapp/main.js`
 *
 * Every other TodoMVC suite in `tests/` mounts `App()` directly and drives the
 * shared `todoStore` by hand. That proves the *components* work but never the
 * *application*. `src/todoapp/main.js` is the only module that runs the real
 * boot sequence an auditor actually exercises in a browser:
 *
 *   1. `createRouterSignalSync(...)` + `router.start()` — attaches the
 *      `hashchange` listener and seeds the filter signal from `location.hash`
 *      **before** the first render.
 *   2. `persistence.hydrate()` — restores `localStorage` **before** mount, so the
 *      first paint is never an empty list.
 *   3. `createApp({ root: App, container })` — mounts into `#app`.
 *   4. `persistence.start()` — subscribes the writer **after** mount.
 *
 * ## The boot idiom established here
 *
 * `main.js` has import-time side effects, so it is loaded with a **dynamic
 * `import()` between `vi.resetModules()` calls** rather than a static import.
 * That is the only way to re-run the boot sequence inside a single test (the
 * reload journey boots it twice). The helper `bootApp()` performs, in order:
 *
 *   - `vi.resetModules()` — fresh module registry, so `store.js` hands out a NEW
 *     `todoStore` and `main.js` re-executes instead of being served from cache.
 *   - `document.body.innerHTML = '<div id="app"></div>'` — the `#app` mount point
 *     must exist before `createApp` runs, or `createApp` throws
 *     (`container must be a DOM Element`).
 *   - install a fresh fake `localStorage` — `hydrate()` reads storage at import
 *     time, so the stub has to be in place **before** the import.
 *   - set `window.location.hash` to a canonical route (`#/`, `#/active`,
 *     `#/completed`) — `router.start()` reads it synchronously on boot.
 *   - `import('../src/todoapp/store.js')` — grabs the SAME fresh store instance
 *     that `main.js` will then import, so assertions target the live signal.
 *   - `import('../src/todoapp/main.js')` — runs the real boot.
 *
 * Every test re-boots from scratch, so no test depends on execution order or on
 * state left by another file. Canonical hashes are used exclusively: `main.js`
 * never exposes its router for `stop()`, so each boot leaves one `hashchange`
 * listener behind. Those leaked listeners are inert here because
 * `vi.resetModules()` gives every boot a private `todoStore` — a stale router
 * can only ever write to its own dead store — and because the router only
 * rewrites `location.hash` for non-canonical input, which this file never
 * produces.
 *
 * ## Environment notes (mirrored from the existing suites)
 *
 * - happy-dom does **not** fire `hashchange` when `location.hash` is assigned, so
 *   filter navigation sets the hash and dispatches the event by hand
 *   (`tests/todoHashSync.test.js:12`).
 * - `batch()` defers effect notification to a microtask, so any DOM assertion
 *   after `toggleAll` / `clearCompleted` must `await flushCommit()`
 *   (`tests/todoToggleAll.test.js:113`).
 * - un-batched writes (`addTodo`, `toggleTodo`, `editTodo`, `setFilter`) commit
 *   synchronously and need no flush.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { PERSIST_KEY, PERSIST_VERSION } from '../src/todoapp/persist.js';

/**
 * The ambient happy-dom `localStorage` accessor, captured before any test
 * replaces it, so the real global can be restored exactly as it was found.
 */
const localStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

/**
 * Builds an in-memory `Storage` stand-in.
 *
 * A plain object is used rather than spying on happy-dom's `Storage` instance
 * because it exposes a stable call surface and a readable backing map, so the
 * reload journey can assert exactly what the boot wrote.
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
 * Boots the real application through `src/todoapp/main.js`.
 *
 * See the file header for the full rationale. The returned `bootStore` is the
 * live module instance the booted app renders from — a statically imported
 * `todoStore` would be a *different* object after `vi.resetModules()` and would
 * silently never receive a write.
 *
 * `reads` records the length of `todoStore.todos()` on every read during boot.
 * `reads[0]` is the value the very first render observed, which is how the
 * reload journey proves there is no empty-first-render flash.
 *
 * @param {{ hash?: string, seed?: Array<object> | null, storage?: object | null }} [options] - Boot options.
 * @param {string} [options.hash] - Canonical hash to boot with; defaults to `#/`.
 * @param {Array<object>} [options.seed] - Todos to pre-seed into storage, forcing a hydration.
 * @param {object} [options.storage] - Reuse an existing storage object instead of creating a fresh one.
 * @returns {Promise<{ bootStore: object, storage: object, reads: number[], app: Element }>} Boot handles.
 */
async function bootApp({ hash = '#/', seed = null, storage = null } = {}) {
	vi.resetModules();
	document.body.innerHTML = '<div id="app"></div>';
	window.location.hash = hash;

	const bootStorage = storage ?? createFakeStorage();
	Object.defineProperty(globalThis, 'localStorage', {
		value: bootStorage,
		configurable: true,
		writable: true,
	});

	if (seed !== null) {
		bootStorage.setItem(PERSIST_KEY, JSON.stringify({ version: PERSIST_VERSION, todos: seed }));
	}

	const bootStore = await import('../src/todoapp/store.js');
	bootStore.resetTodoIdsForTest();

	const reads = [];
	const readTodos = bootStore.todoStore.todos;
	bootStore.todoStore.todos = () => {
		const value = readTodos();
		reads.push(value.length);
		return value;
	};

	await import('../src/todoapp/main.js');

	return { bootStore, storage: bootStorage, reads, app: document.querySelector('#app') };
}

/**
 * Lets a queued `batch()` commit run before DOM assertions.
 *
 * @returns {Promise<void>} Resolves after the pending microtask commit.
 */
async function flushCommit() {
	await Promise.resolve();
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
 * Reads the todo rows currently rendered in `.todo-list`, in order.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @returns {Element[]} Direct `<li>` children of `ul.todo-list`.
 */
function rows(app) {
	return [...app.querySelectorAll('ul.todo-list > li')];
}

/**
 * Reads the label text of every visible todo row, in render order.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @returns {string[]} One label string per visible row.
 */
function rowLabels(app) {
	return rows(app).map((row) => row.querySelector('label').textContent);
}

/**
 * Toggles one todo by dispatching `change` on its `.toggle` checkbox.
 *
 * The row handler ignores the event object and calls `toggleTodo(id)`, so — as in
 * `tests/todoToggleAll.test.js:86` — no pre-set `checked` is required.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @param {number} index - Zero-based index of the row to toggle.
 */
function toggleRow(app, index) {
	rows(app)
		[index].querySelector('input.toggle')
		.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Clicks the `#toggle-all` checkbox.
 *
 * happy-dom does not flip `checked` for a synthetic click, so the property is
 * set first and the `change` event dispatched afterwards — the sequence a
 * browser produces (`tests/todoToggleAll.test.js:65`).
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @param {boolean} checked - Checked state the click should produce.
 */
function clickToggleAll(app, checked) {
	const toggleAll = app.querySelector('input#toggle-all');
	toggleAll.checked = checked;
	toggleAll.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Navigates to a filter route the way clicking a footer link does.
 *
 * Filter links carry only an `href`; the real navigation is performed by the
 * router's `hashchange` listener. happy-dom does not fire `hashchange` on its
 * own when `location.hash` is assigned, so the event is dispatched by hand.
 *
 * @param {string} hash - Canonical route hash, such as `#/active`.
 */
function navigateTo(hash) {
	window.location.hash = hash;
	window.dispatchEvent(new Event('hashchange'));
}

/**
 * Reads the `href` of the single `.selected` filter link.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @returns {string | null} Selected link href, or null when none is selected.
 */
function selectedFilterHref(app) {
	const selected = app.querySelector('footer.footer a.selected');
	return selected === null ? null : selected.getAttribute('href');
}

/**
 * Reads the full `.todo-count` text, e.g. `2 items left` or `1 item left`.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @returns {string} Counter text.
 */
function counterText(app) {
	return app.querySelector('span.todo-count').textContent;
}

/**
 * Reads the inline `display` style that controls a visibility-toggled element.
 *
 * @param {Element} app - The `#app` mount point of the booted app.
 * @param {string} selector - Selector for the element to inspect.
 * @returns {string} The element's `display` value.
 */
function displayOf(app, selector) {
	return app.querySelector(selector).style.display;
}

/**
 * Puts one row into edit mode through the official double-click entry point.
 *
 * @param {Element} row - The `<li>` to enter edit mode on.
 * @returns {HTMLInputElement} The row's `.edit` input, now focused.
 */
function startEditing(row) {
	row.querySelector('label').dispatchEvent(new Event('dblclick', { bubbles: true }));
	return row.querySelector('input.edit');
}

/**
 * Dispatches the keyboard event shape used by the declarative `onKeyDown` binding.
 *
 * @param {HTMLInputElement} input - Input receiving the simulated key press.
 * @param {string} key - Keyboard key name, such as `Enter` or `Escape`.
 */
function pressKey(input, key) {
	input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

/**
 * Canonical selectors an auditor types into the DevTools console, paired with the
 * tag name each must resolve to (AQ7, `docs/audit.md:21`).
 *
 * The row-scoped selectors need at least one todo, so the selector-parity test
 * seeds storage before booting rather than rendering an empty list.
 *
 * @type {Array<[string, string]>}
 */
const CANONICAL_SELECTORS = [
	['section.todoapp', 'SECTION'],
	['header.header', 'HEADER'],
	['header.header h1', 'H1'],
	['input.new-todo', 'INPUT'],
	['section.main', 'SECTION'],
	['input#toggle-all', 'INPUT'],
	['ul.todo-list', 'UL'],
	['ul.todo-list > li', 'LI'],
	['li .view', 'DIV'],
	['li input.toggle', 'INPUT'],
	['li label', 'LABEL'],
	['li button.destroy', 'BUTTON'],
	['li input.edit', 'INPUT'],
	['footer.footer', 'FOOTER'],
	['span.todo-count > strong', 'STRONG'],
	['ul.filters', 'UL'],
	['footer.footer button.clear-completed', 'BUTTON'],
	['footer.info', 'FOOTER'],
];

describe('TodoMVC integration boot path (C14)', () => {
	afterEach(() => {
		document.body.replaceChildren();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.resetModules();
	});

	it('boots the real app through main.js into the #app mount point', async () => {
		const { app } = await bootApp();

		// main.js mounted `App()` into `#app`; nothing in this test mounted it.
		expect(app.children).toHaveLength(2);
		expect(app.querySelector('section.todoapp')).not.toBeNull();
		expect(app.querySelector('section.main').style.display).toBe('none');
		expect(app.querySelector('footer.footer').style.display).toBe('none');
		expect(rows(app)).toHaveLength(0);
	});

	it('resolves every canonical TodoMVC selector after a real boot', async () => {
		const { app } = await bootApp({
			seed: [{ id: 1, text: 'Restored todo', completed: false }],
		});

		for (const [selector, tagName] of CANONICAL_SELECTORS) {
			const element = app.querySelector(selector);

			expect(element, `selector ${selector} should resolve`).not.toBeNull();
			expect(element.tagName, `selector ${selector} should be a ${tagName}`).toBe(tagName);
		}

		expect(app.querySelector('input.new-todo').getAttribute('placeholder')).toBe(
			'What needs to be done?',
		);
		expect(app.querySelector('span.todo-count > strong').textContent).toBe('1');
		expect(app.querySelector('footer.footer button.clear-completed').textContent).toBe(
			'Clear completed',
		);
		expect(
			[...app.querySelectorAll('ul.filters a')].map((link) => link.getAttribute('href')),
		).toEqual(['#/', '#/active', '#/completed']);
	});

	it('keeps footer.info a sibling of section.todoapp inside #app', async () => {
		const { app } = await bootApp();

		const todoapp = app.querySelector('section.todoapp');
		const info = app.querySelector('footer.info');

		// `.info` must sit OUTSIDE `.todoapp` — `App()` returns a DocumentFragment
		// precisely so no wrapper element is introduced (AQ6, `src/todoapp/App.js:15`).
		expect(todoapp.contains(info)).toBe(false);
		expect(todoapp.nextElementSibling).toBe(info);
		expect(info.querySelectorAll('p')).toHaveLength(3);
	});

	it('starts the filter from the boot hash, before the first render', async () => {
		const seed = [
			{ id: 1, text: 'Done', completed: true },
			{ id: 2, text: 'Open', completed: false },
		];

		const active = await bootApp({ hash: '#/active', seed });
		expect(active.bootStore.todoStore.filter()).toBe('active');
		expect(selectedFilterHref(active.app)).toBe('#/active');
		expect(rowLabels(active.app)).toEqual(['Open']);

		const completed = await bootApp({ hash: '#/completed', storage: active.storage });
		expect(completed.bootStore.todoStore.filter()).toBe('completed');
		expect(selectedFilterHref(completed.app)).toBe('#/completed');
		expect(rowLabels(completed.app)).toEqual(['Done']);
	});
});

describe('TodoMVC end-to-end user journey (C14)', () => {
	afterEach(() => {
		document.body.replaceChildren();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.resetModules();
	});

	it('walks add → toggle → Active → Completed → All → Clear completed in one session', async () => {
		const { app, bootStore } = await bootApp();

		// AQ9 — before any todo the footer exists but is hidden.
		expect(displayOf(app, 'footer.footer')).toBe('none');
		expect(displayOf(app, 'section.main')).toBe('none');

		// AQ8 — type into `.new-todo` and press Enter.
		addTodoViaInput(app, '  Write the audit walkthrough  ');

		expect(rowLabels(app)).toEqual(['Write the audit walkthrough']);
		expect(app.querySelector('input.new-todo').value).toBe('');
		// AQ9 — the footer appears as soon as the first todo exists.
		expect(displayOf(app, 'footer.footer')).toBe('');
		expect(displayOf(app, 'section.main')).toBe('');
		// AQ17 — singular label for a count of one.
		expect(counterText(app)).toBe('1 item left');

		// AQ8 — a second todo appends without recreating the first row.
		addTodoViaInput(app, 'Ship the integration suite');
		const firstRow = rows(app)[0];

		expect(rowLabels(app)).toEqual(['Write the audit walkthrough', 'Ship the integration suite']);
		expect(rows(app)[0]).toBe(firstRow);
		// AQ17 — the counter counts ACTIVE todos, pluralised at two.
		expect(counterText(app)).toBe('2 items left');

		// AQ10 — complete exactly one of the two, via its `.toggle` checkbox.
		toggleRow(app, 0);

		expect(bootStore.todoStore.todos().map(({ completed }) => completed)).toEqual([true, false]);
		expect(rows(app)[0].getAttribute('class')).toBe('completed');
		expect(rows(app)[0].querySelector('input.toggle').checked).toBe(true);
		// AQ17 — completing a todo drops the counter by one.
		expect(counterText(app)).toBe('1 item left');
		// AQ14 — Clear completed becomes visible once one todo is completed.
		expect(displayOf(app, 'footer.footer button.clear-completed')).toBe('');

		// AQ16 — completing a todo never moves the URL.
		expect(window.location.hash).toBe('#/');

		// AQ12 — click Active: only unchecked todos remain listed.
		navigateTo('#/active');

		expect(window.location.hash).toBe('#/active');
		expect(bootStore.todoStore.filter()).toBe('active');
		expect(rowLabels(app)).toEqual(['Ship the integration suite']);
		expect(selectedFilterHref(app)).toBe('#/active');
		// AQ17 — filtering never changes the count of active todos.
		expect(counterText(app)).toBe('1 item left');

		// AQ13 — click Completed: the inverse view.
		navigateTo('#/completed');

		expect(window.location.hash).toBe('#/completed');
		expect(bootStore.todoStore.filter()).toBe('completed');
		expect(rowLabels(app)).toEqual(['Write the audit walkthrough']);
		expect(selectedFilterHref(app)).toBe('#/completed');
		expect(counterText(app)).toBe('1 item left');

		// AQ12 — back to All, the completed todo is only hidden, never removed.
		navigateTo('#/');

		expect(window.location.hash).toBe('#/');
		expect(selectedFilterHref(app)).toBe('#/');
		expect(rowLabels(app)).toEqual(['Write the audit walkthrough', 'Ship the integration suite']);
		expect(bootStore.todoStore.todos()).toHaveLength(2);

		// AQ15 — Clear completed removes only the checked todo.
		app
			.querySelector('button.clear-completed')
			.dispatchEvent(new Event('click', { bubbles: true }));
		// clearCompleted commits inside batch(), so effects flush in a microtask.
		await flushCommit();

		expect(bootStore.todoStore.todos().map(({ text }) => text)).toEqual([
			'Ship the integration suite',
		]);
		expect(rowLabels(app)).toEqual(['Ship the integration suite']);
		expect(counterText(app)).toBe('1 item left');
		// AQ14 — the button hides again now that nothing is completed.
		expect(displayOf(app, 'footer.footer button.clear-completed')).toBe('none');
		expect(window.location.hash).toBe('#/');
	});

	it('commits a rename with Enter, then reverts a second edit with Escape', async () => {
		const { app, bootStore } = await bootApp();

		addTodoViaInput(app, 'Original text');
		expect(rowLabels(app)).toEqual(['Original text']);

		// AQ18 entry — double-click the label to enter edit mode.
		const edit = startEditing(rows(app)[0]);

		expect(rows(app)[0].classList.contains('editing')).toBe(true);
		expect(document.activeElement).toBe(edit);
		expect(edit.value).toBe('Original text');

		// AQ18 / C10 commit — retype and press Enter.
		edit.value = '  Renamed through the booted app  ';
		pressKey(edit, 'Enter');

		expect(bootStore.todoStore.todos().map(({ text }) => text)).toEqual([
			'Renamed through the booted app',
		]);
		expect(rowLabels(app)).toEqual(['Renamed through the booted app']);
		expect(rows(app)[0].classList.contains('editing')).toBe(false);
		expect(counterText(app)).toBe('1 item left');

		// AQ18 / C11 cancel — re-enter edit mode, type garbage, press Escape.
		const secondEdit = startEditing(rows(app)[0]);
		expect(secondEdit.value).toBe('Renamed through the booted app');

		secondEdit.value = 'GARBAGE THAT MUST NOT BE SAVED';
		pressKey(secondEdit, 'Escape');

		// The store is untouched: cancel never writes.
		expect(bootStore.todoStore.todos().map(({ text }) => text)).toEqual([
			'Renamed through the booted app',
		]);
		expect(rowLabels(app)).toEqual(['Renamed through the booted app']);
		expect(rows(app)[0].classList.contains('editing')).toBe(false);
		expect(secondEdit.value).toBe('Renamed through the booted app');
	});
});

describe('TodoMVC reload and toggle-all journeys (C14)', () => {
	afterEach(() => {
		document.body.replaceChildren();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.resetModules();
	});

	it('restores the persisted todos on reload with no empty first render', async () => {
		const first = await bootApp();

		addTodoViaInput(first.app, 'Persisted one');
		addTodoViaInput(first.app, 'Persisted two');
		toggleRow(first.app, 1);

		// The booted writer has already flushed this session to storage.
		expect(JSON.parse(first.storage.getItem(PERSIST_KEY))).toEqual({
			version: PERSIST_VERSION,
			todos: [
				{ id: 1, text: 'Persisted one', completed: false },
				{ id: 2, text: 'Persisted two', completed: true },
			],
		});

		// Reload: drop the DOM and re-run the whole boot through main.js, reusing
		// the same storage exactly as a browser would.
		document.body.replaceChildren();
		const second = await bootApp({ storage: first.storage });

		// `hydrate()` runs before `createApp`, so the very first read of the todos
		// signal during the entire boot already sees both rows. A zero here would
		// mean the first paint was an empty `.todo-list`.
		expect(second.reads[0]).toBe(2);
		expect(second.reads).not.toContain(0);

		expect(rowLabels(second.app)).toEqual(['Persisted one', 'Persisted two']);
		expect(second.app.querySelectorAll('ul.todo-list > li')).toHaveLength(2);
		expect(rows(second.app)[1].getAttribute('class')).toBe('completed');
		expect(counterText(second.app)).toBe('1 item left');
		expect(displayOf(second.app, 'footer.footer')).toBe('');
		expect(displayOf(second.app, 'footer.footer button.clear-completed')).toBe('');
	});

	it('does not lose a restored todo when a new one is added after the reload', async () => {
		const first = await bootApp();

		addTodoViaInput(first.app, 'One');

		// Session one persisted exactly one todo, holding the lowest free ID.
		expect(JSON.parse(first.storage.getItem(PERSIST_KEY)).todos).toEqual([
			{ id: 1, text: 'One', completed: false },
		]);

		// Reload: same storage, fresh module registry — the ID counter is back to
		// its initial value exactly as it would be on a real page load.
		document.body.replaceChildren();
		const second = await bootApp({ storage: first.storage });

		expect(rowLabels(second.app)).toEqual(['One']);

		// The regression: typing into `.new-todo` after the reload used to mint a
		// duplicate id, and the keyed reconciler rendered one row instead of two —
		// silently deleting 'One' while the counter still counted it.
		addTodoViaInput(second.app, 'Added after reload');

		expect(second.bootStore.todoStore.todos()).toEqual([
			{ id: 1, text: 'One', completed: false },
			{ id: 2, text: 'Added after reload', completed: false },
		]);
		expect(rows(second.app)).toHaveLength(2);
		expect(rowLabels(second.app)).toEqual(['One', 'Added after reload']);
		// The list and the counter must agree — one row per todo, no silent loss.
		expect(counterText(second.app)).toBe('2 items left');
		expect(new Set(second.bootStore.todoStore.todos().map(({ id }) => id)).size).toBe(2);
	});

	it('completes and restores every todo through #toggle-all', async () => {
		const { app, bootStore } = await bootApp();

		for (const text of ['First', 'Second', 'Third']) {
			addTodoViaInput(app, text);
		}

		expect(counterText(app)).toBe('3 items left');
		expect(app.querySelector('input#toggle-all').checked).toBe(false);
		expect(displayOf(app, 'footer.footer button.clear-completed')).toBe('none');

		// AQ10 — check every todo in one action.
		clickToggleAll(app, true);
		// toggleAll commits inside batch(), so effects flush in a microtask.
		await flushCommit();

		expect(bootStore.todoStore.todos().map(({ completed }) => completed)).toEqual([
			true,
			true,
			true,
		]);
		expect(rows(app).map((row) => row.getAttribute('class'))).toEqual([
			'completed',
			'completed',
			'completed',
		]);
		// AQ17 — the counter counts active todos, so it reads zero.
		expect(counterText(app)).toBe('0 items left');
		expect(app.querySelector('input#toggle-all').checked).toBe(true);
		// AQ14 — the clear button appears with completed todos present.
		expect(displayOf(app, 'footer.footer button.clear-completed')).toBe('');

		// The rows were updated in place, not recreated.
		expect(rows(app)).toHaveLength(3);

		// AQ10 — unchecking returns the list to its original state.
		clickToggleAll(app, false);
		await flushCommit();

		expect(bootStore.todoStore.todos().map(({ completed }) => completed)).toEqual([
			false,
			false,
			false,
		]);
		expect(rows(app).map((row) => row.hasAttribute('class'))).toEqual([false, false, false]);
		expect(counterText(app)).toBe('3 items left');
		expect(app.querySelector('input#toggle-all').checked).toBe(false);
		expect(displayOf(app, 'footer.footer button.clear-completed')).toBe('none');
	});
});
