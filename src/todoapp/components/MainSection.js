import { createEffect, createElement, registerEffect } from '../../framework/index.js';
import { FILTERS, todoStore } from '../store.js';
import { TodoItem } from './TodoItem.js';

/**
 * Stores references to the dynamic parts inside each todo `<li>`.
 *
 * A WeakMap lets the browser collect a row after it is removed from the DOM and
 * from the keyed list map.
 *
 * @type {WeakMap<HTMLLIElement, { toggle: HTMLInputElement, label: HTMLLabelElement, edit: HTMLInputElement }>}
 */
const todoItemParts = new WeakMap();

/**
 * Returns the todos that should be rendered for the current TodoMVC filter.
 *
 * The store always keeps the full todo array. Filtering happens only at render
 * time so switching back to "All" can show the same todo objects again.
 *
 * @returns {Array<{ id: number, text: string, completed: boolean }>} Todos visible under the active filter.
 */
function visibleTodos() {
	const filter = todoStore.filter();
	const todos = todoStore.todos();

	if (filter === FILTERS.ACTIVE) {
		return todos.filter(({ completed }) => !completed);
	}

	if (filter === FILTERS.COMPLETED) {
		return todos.filter(({ completed }) => completed);
	}

	return todos;
}

/**
 * Finds the first descendant with a specific class using manual traversal.
 *
 * The test DOM used by this project has known selector issues, so this avoids
 * selector-backed helpers while still keeping the production logic simple.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching descendant, or null when absent.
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
 * Finds and caches the DOM parts that need updates inside an existing todo row.
 *
 * `TodoItem` creates the official row structure and event handlers. This helper
 * only reads that structure so keyed updates can avoid recreating unchanged rows.
 *
 * @param {HTMLLIElement} todoItem - Existing todo row created by `TodoItem`.
 * @returns {{ toggle: HTMLInputElement, label: HTMLLabelElement, edit: HTMLInputElement }} Cached row parts.
 */
function getTodoItemParts(todoItem) {
	const cachedParts = todoItemParts.get(todoItem);

	if (cachedParts !== undefined) {
		return cachedParts;
	}

	const toggle = findByClassName(todoItem, 'toggle');
	const label = todoItem.getElementsByTagName('label')[0];
	const edit = findByClassName(todoItem, 'edit');

	if (toggle === null || label === undefined || edit === null) {
		throw new Error('MainSection: TodoItem row is missing required TodoMVC parts');
	}

	const parts = {
		toggle,
		label,
		edit,
	};

	todoItemParts.set(todoItem, parts);

	return parts;
}

/**
 * Updates the DOM properties that can change for an existing todo row.
 *
 * Active todos intentionally remove the class attribute instead of leaving
 * `class=""`, which keeps the generated markup closer to TodoMVC examples.
 *
 * @param {HTMLLIElement} todoItem - Existing keyed todo row.
 * @param {{ id: number, text: string, completed: boolean }} todo - Latest todo state.
 */
function updateTodoItem(todoItem, todo) {
	const parts = getTodoItemParts(todoItem);

	if (todo.completed) {
		todoItem.className = 'completed';
		parts.toggle.checked = true;
		parts.toggle.setAttribute('checked', 'true');
	} else {
		todoItem.removeAttribute('class');
		parts.toggle.checked = false;
		parts.toggle.removeAttribute('checked');
	}

	parts.label.textContent = todo.text;
	parts.edit.value = todo.text;
	parts.edit.setAttribute('value', todo.text);
}

/**
 * Reconciles `.todo-list` children by stable todo ID.
 *
 * Existing rows are updated and moved only when needed, so adding or toggling
 * one todo does not recreate every existing `<li>`.
 *
 * @param {HTMLUListElement} todoList - Stable list container.
 * @param {Array<{ id: number, text: string, completed: boolean }>} todos - Latest todo state.
 * @param {Map<number, HTMLLIElement>} nodesById - Existing keyed row nodes.
 */
function syncTodoList(todoList, todos, nodesById) {
	const currentIds = new Set(todos.map(({ id }) => id));

	for (const [id, node] of nodesById) {
		if (!currentIds.has(id)) {
			node.remove();
			nodesById.delete(id);
		}
	}

	for (const [index, todo] of todos.entries()) {
		let node = nodesById.get(todo.id);
		if (node === undefined) {
			node = TodoItem(todo);
			nodesById.set(todo.id, node);
		} else {
			updateTodoItem(node, todo);
		}

		if (todoList.children[index] !== node) {
			todoList.insertBefore(node, todoList.children[index] ?? null);
		}
	}
}

/**
 * Keeps the visible list aligned with the current todo signal.
 *
 * The `<ul>` stays in place so list item controls and reactive effects remain
 * attached while only child rows are added, removed, or moved.
 *
 * @param {HTMLUListElement} todoList - Stable `.todo-list` element to update.
 */
function bindTodoList(todoList) {
	// The map lives beside the effect so repeated signal updates can reuse keyed rows.
	const nodesById = new Map();

	const stop = createEffect(() => {
		syncTodoList(todoList, visibleTodos(), nodesById);
	});
	registerEffect(todoList, stop);
}

/**
 * Builds the main TodoMVC list area.
 *
 * The list is bound to todo state and filter state. Filtering chooses which
 * todos are rendered without changing the underlying todo array.
 */
export function MainSection() {
	const todoList = createElement('ul', { class: 'todo-list' });

	bindTodoList(todoList);

	return createElement(
		'section',
		{ class: 'main' },
		createElement('input', {
			id: 'toggle-all',
			class: 'toggle-all',
			type: 'checkbox',
		}),
		createElement('label', { for: 'toggle-all' }, 'Mark all as complete'),
		todoList,
	);
}
