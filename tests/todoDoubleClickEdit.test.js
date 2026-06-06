import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/todoapp/App.js';
import { FILTERS, resetTodoIdsForTest, setEditingId, todoStore } from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * Mirrors the helper used by other todo-flow tests so behavior here does not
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
 * The container is attached to `document.body` so focus assertions can rely on
 * `document.activeElement`, which only resolves to elements that are connected
 * to the document.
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
 * Returns the row at the requested index plus the controls C09 exercises.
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
 * Dispatches a bubbling `dblclick` event matching the native DOM contract.
 *
 * @param {Element} target - Element receiving the simulated double-click.
 */
function dblClick(target) {
	target.dispatchEvent(new Event('dblclick', { bubbles: true }));
}

describe('TodoMVC double-click edit entry (C09)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		setEditingId(null);
		resetTodoIdsForTest();
		document.body.replaceChildren();
	});

	it('adds the .editing class to the li when the label is double-clicked', () => {
		todoStore.setTodos([{ id: 1, text: 'Edit me', completed: false }]);
		const { todoList } = renderTodoApp();
		const { item, label } = rowAt(todoList, 0);

		expect(item.classList.contains('editing')).toBe(false);

		dblClick(label);

		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(true);
	});

	it('focuses the .edit input on the same row that was double-clicked', () => {
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);
		const { todoList } = renderTodoApp();

		dblClick(rowAt(todoList, 1).label);

		expect(document.activeElement).toBe(rowAt(todoList, 1).edit);
	});

	it('seeds the .edit input value with the current todo text on entering edit mode', () => {
		todoStore.setTodos([{ id: 1, text: 'Original text', completed: false }]);
		const { todoList } = renderTodoApp();
		const initialEdit = rowAt(todoList, 0).edit;
		initialEdit.value = 'stale buffer';

		dblClick(rowAt(todoList, 0).label);

		expect(rowAt(todoList, 0).edit.value).toBe('Original text');
	});

	it('keeps .editing on a completed row alongside the .completed class', () => {
		todoStore.setTodos([{ id: 1, text: 'Done one', completed: true }]);
		const { todoList } = renderTodoApp();

		dblClick(rowAt(todoList, 0).label);
		const { item } = rowAt(todoList, 0);

		expect(item.classList.contains('completed')).toBe(true);
		expect(item.classList.contains('editing')).toBe(true);
	});

	it("does not clobber the user's pending .edit value on unrelated store updates", () => {
		todoStore.setTodos([
			{ id: 1, text: 'Stays editable', completed: false },
			{ id: 2, text: 'Other row', completed: false },
		]);
		const { todoList } = renderTodoApp();

		dblClick(rowAt(todoList, 0).label);
		const editInput = rowAt(todoList, 0).edit;
		editInput.value = 'user has typed';

		todoStore.setTodos((todos) => [...todos, { id: 3, text: 'Newly added', completed: false }]);

		expect(rowAt(todoList, 0).edit.value).toBe('user has typed');
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(true);
	});

	it('moves the .editing class when a different row is double-clicked', () => {
		todoStore.setTodos([
			{ id: 1, text: 'First', completed: false },
			{ id: 2, text: 'Second', completed: false },
		]);
		const { todoList } = renderTodoApp();

		dblClick(rowAt(todoList, 0).label);
		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(true);

		dblClick(rowAt(todoList, 1).label);

		expect(rowAt(todoList, 0).item.classList.contains('editing')).toBe(false);
		expect(rowAt(todoList, 1).item.classList.contains('editing')).toBe(true);
		expect(document.activeElement).toBe(rowAt(todoList, 1).edit);
	});
});
