import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import { FILTERS, resetTodoIdsForTest, setEditingId, todoStore } from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * Mirrors the helper used by the other todo-flow tests so behavior here does not
 * depend on the happy-dom selector parser.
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
 * Mounts the TodoMVC app into an isolated container so each test starts clean.
 *
 * The container is attached to `document.body` so focus transitions triggered by
 * the reactive list sync resolve against `document.activeElement`.
 *
 * @returns {{ container: HTMLDivElement, todoList: HTMLUListElement }}
 */
function renderTodoApp() {
	const container = document.createElement('div');
	document.body.appendChild(container);
	container.appendChild(App());

	return {
		container,
		todoList: findByClassName(container, 'todo-list'),
	};
}

/**
 * Returns the row at the requested index plus the controls the edit flow uses.
 *
 * Rows are read fresh after every interaction because the list re-syncs from the
 * store and may replace or detach nodes.
 *
 * @param {HTMLUListElement} todoList - Rendered `.todo-list` element.
 * @param {number} index - Zero-based index of the row to read.
 * @returns {{ item: HTMLLIElement, label: HTMLLabelElement, edit: HTMLInputElement }}
 */
function rowAt(todoList, index) {
	const item = todoList.children[index];
	return {
		item,
		label: item.getElementsByTagName('label')[0],
		edit: findByClassName(item, 'edit'),
	};
}

/**
 * Puts one row into edit mode through the official double-click entry point.
 *
 * @param {Element} target - Element receiving the simulated double-click.
 */
function dblClick(target) {
	target.dispatchEvent(new Event('dblclick', { bubbles: true }));
}

/**
 * Dispatches the keyboard event shape used by the declarative `onKeyDown` binding.
 *
<<<<<<< HEAD
 * `cancelable: true` is mandatory here: a non-cancelable event ignores
 * `preventDefault()` and keeps `defaultPrevented` false, so the commit path's
 * default suppression would be completely unobservable without it.
 *
 * @param {HTMLInputElement} input - Input receiving the simulated key press.
 * @param {string} key - Keyboard key name, such as `Enter` or `a`.
 * @returns {KeyboardEvent} The dispatched event, so tests can read `defaultPrevented`.
 */
function pressKey(input, key) {
	const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
	input.dispatchEvent(event);
	return event;
=======
 * @param {HTMLInputElement} input - Input receiving the simulated key press.
 * @param {string} key - Keyboard key name, such as `Enter` or `a`.
 */
function pressKey(input, key) {
	input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
}

/**
 * Dispatches the native `focusout` event the browser emits when `.edit` loses focus.
 *
 * jsdom does not move focus on its own here, so the test drives the same `blur`
 * listener a real focus change would reach.
 *
 * @param {HTMLInputElement} input - Input losing focus.
 */
function blurInput(input) {
	input.dispatchEvent(new FocusEvent('blur'));
}

describe('TodoMVC edit commitment (C10)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		setEditingId(null);
		resetTodoIdsForTest();
		document.body.replaceChildren();
	});

	it('saves the trimmed text and leaves edit mode when Enter is pressed', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = '  Renamed  ';

<<<<<<< HEAD
		const event = pressKey(edit, 'Enter');

		expect(event.defaultPrevented).toBe(true);
=======
		pressKey(edit, 'Enter');

>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Renamed', completed: false }]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
		expect(rowAt(todoList, 0).label.textContent).toBe('Renamed');
		expect(rowAt(todoList, 0).edit.value).toBe('Renamed');
	});

	it('saves the text and leaves edit mode when the .edit input is blurred', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = '  Blurred away  ';

		blurInput(edit);

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Blurred away', completed: false }]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
		expect(rowAt(todoList, 0).label.textContent).toBe('Blurred away');
	});

	it('removes the todo when the committed text is empty after trimming', () => {
		todoStore.setTodos([
			{ id: 1, text: 'Delete me', completed: false },
			{ id: 2, text: 'Keep me', completed: false },
		]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = '   ';

		pressKey(edit, 'Enter');

		expect(todoStore.todos()).toEqual([{ id: 2, text: 'Keep me', completed: false }]);
		expect(todoList.children).toHaveLength(1);
		expect(rowAt(todoList, 0).label.textContent).toBe('Keep me');
	});

	it('removes the todo when a whitespace-only edit is blurred', () => {
		todoStore.setTodos([{ id: 1, text: 'Delete me', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
<<<<<<< HEAD
		edit.value = '   ';
=======
		edit.value = '';
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9

		blurInput(edit);

		expect(todoStore.todos()).toEqual([]);
		expect(todoList.children).toHaveLength(0);
	});

	it('keeps the completed flag when an edit is committed', () => {
		todoStore.setTodos([{ id: 1, text: 'Done task', completed: true }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = 'Still done';

		pressKey(edit, 'Enter');

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Still done', completed: true }]);
		expect(rowAt(todoList, 0).item.classList.contains('completed')).toBe(true);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
	});

	it('does not double-write or resurrect the row when blur follows Enter', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = 'Committed once';
		pressKey(edit, 'Enter');

		// The pending buffer would be the only thing left to save if the blur path
		// were not guarded by the editingId check.
		edit.value = 'Stale buffer';
		blurInput(edit);

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Committed once', completed: false }]);
		expect(todoList.children).toHaveLength(1);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
	});

	it('does not resurrect a todo deleted by a blank commit when blur follows', () => {
		todoStore.setTodos([{ id: 1, text: 'Delete me', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = '  ';
		pressKey(edit, 'Enter');

		blurInput(edit);

		expect(todoStore.todos()).toEqual([]);
		expect(todoList.children).toHaveLength(0);
	});

	it('commits only the row that is actually in edit mode', () => {
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const secondEdit = rowAt(todoList, 1).edit;
		secondEdit.value = 'Hijacked';

		pressKey(secondEdit, 'Enter');

		expect(todoStore.todos()).toEqual([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(true);
	});

	it('ignores non-Enter keys while editing', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = 'Still typing';

<<<<<<< HEAD
		const event = pressKey(edit, 'a');

		expect(event.defaultPrevented).toBe(false);
=======
		pressKey(edit, 'a');

>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Original', completed: false }]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(true);
		expect(rowAt(todoList, 0).edit.value).toBe('Still typing');
	});
<<<<<<< HEAD

	it('suppresses the browser default on Enter but not on ordinary typing keys', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;

		expect(pressKey(edit, 'a').defaultPrevented).toBe(false);
		expect(pressKey(edit, 'Backspace').defaultPrevented).toBe(false);

		edit.value = 'Committed';
		const enterEvent = pressKey(edit, 'Enter');

		expect(enterEvent.defaultPrevented).toBe(true);
		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Committed', completed: false }]);
	});
=======
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
});
