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
 * `preventDefault()` and keeps `defaultPrevented` false, so the cancel path's
 * default suppression would be completely unobservable without it.
 *
 * @param {HTMLInputElement} input - Input receiving the simulated key press.
 * @param {string} key - Keyboard key name, such as `Enter` or `Escape`.
 * @returns {KeyboardEvent} The dispatched event, so tests can read `defaultPrevented`.
 */
function pressKey(input, key) {
	const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
	input.dispatchEvent(event);
	return event;
=======
 * @param {HTMLInputElement} input - Input receiving the simulated key press.
 * @param {string} key - Keyboard key name, such as `Enter` or `Escape`.
 */
function pressKey(input, key) {
	input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
}

/**
 * Dispatches the native `focusout` event the browser emits when `.edit` loses focus.
 *
 * @param {HTMLInputElement} input - Input losing focus.
 */
function blurInput(input) {
	input.dispatchEvent(new FocusEvent('blur'));
}

describe('TodoMVC edit cancel (C11)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		setEditingId(null);
		resetTodoIdsForTest();
		document.body.replaceChildren();
	});

	it('reverts the typed text and leaves edit mode when Escape is pressed', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = 'WRONG';

<<<<<<< HEAD
		const event = pressKey(edit, 'Escape');

		expect(event.defaultPrevented).toBe(true);
		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Original', completed: false }]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
		expect(rowAt(todoList, 0).label.textContent).toBe('Original');
		// The re-seed of `.edit` is performed by the reactive list effect in
		// `MainSection` when `editingId` returns to null, not by the cancel handler.
=======
		pressKey(edit, 'Escape');

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Original', completed: false }]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
		expect(rowAt(todoList, 0).label.textContent).toBe('Original');
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
		expect(rowAt(todoList, 0).edit.value).toBe('Original');
	});

	it('does not commit the typed value when blur follows Escape', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = 'WRONG';

		pressKey(edit, 'Escape');
		edit.value = 'Stale buffer';
		blurInput(edit);

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Original', completed: false }]);
		expect(rowAt(todoList, 0).label.textContent).toBe('Original');
		expect(todoList.children).toHaveLength(1);
	});

	it('does not delete the todo when Escape is pressed on a cleared input', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = '';

		pressKey(edit, 'Escape');

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Original', completed: false }]);
		expect(todoList.children).toHaveLength(1);
<<<<<<< HEAD
		// Restored by the list effect in `MainSection` on the `editingId` reset.
		expect(rowAt(todoList, 0).edit.value).toBe('Original');
	});

	it('suppresses the browser default on Escape but not on ordinary typing keys', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;

		expect(pressKey(edit, 'a').defaultPrevented).toBe(false);
		expect(pressKey(edit, 'Backspace').defaultPrevented).toBe(false);

		edit.value = 'WRONG';
		const escapeEvent = pressKey(edit, 'Escape');

		expect(escapeEvent.defaultPrevented).toBe(true);
		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Original', completed: false }]);
	});

=======
		expect(rowAt(todoList, 0).edit.value).toBe('Original');
	});

>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
	it('ignores Escape pressed on a row that is not the editing row', () => {
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const secondEdit = rowAt(todoList, 1).edit;
		secondEdit.value = 'WRONG';

		pressKey(secondEdit, 'Escape');

		expect(todoStore.todos()).toEqual([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(true);
		expect(rowAt(todoList, 1).item.classList.contains('editing')).toBe(false);
	});

	it('stops the Escape keydown from bubbling to outer handlers', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { container, todoList } = renderTodoApp();
		let bubbled = false;
		container.addEventListener('keydown', () => {
			bubbled = true;
		});
		dblClick(rowAt(todoList, 0).label);
		const edit = rowAt(todoList, 0).edit;
		edit.value = 'WRONG';

		pressKey(edit, 'Escape');

		expect(bubbled).toBe(false);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
	});

	it('allows a later edit session to commit normally after a cancel', () => {
		todoStore.setTodos([{ id: 1, text: 'Original', completed: false }]);
		const { todoList } = renderTodoApp();
		dblClick(rowAt(todoList, 0).label);
		const firstSession = rowAt(todoList, 0).edit;
		firstSession.value = 'WRONG';
		pressKey(firstSession, 'Escape');

		dblClick(rowAt(todoList, 0).label);
		const secondSession = rowAt(todoList, 0).edit;
		secondSession.value = 'Actually this';
		pressKey(secondSession, 'Enter');

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Actually this', completed: false }]);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
		expect(rowAt(todoList, 0).label.textContent).toBe('Actually this');
	});
});
