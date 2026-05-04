import { createEffect, createElement, registerEffect } from '../../framework/index.js';
import { FILTERS, todoStore } from '../store.js';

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
 * Updates the DOM properties that can change for an existing todo row.
 *
 * Active todos intentionally remove the class attribute instead of leaving
 * `class=""`, which keeps the generated markup closer to TodoMVC examples.
 *
 * @param {HTMLLIElement} todoItem - Existing keyed todo row.
 * @param {{ id: number, text: string, completed: boolean }} todo - Latest todo state.
 */
function updateTodoItem(todoItem, todo) {
	const parts = todoItemParts.get(todoItem);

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
 * Builds one TodoMVC list item from a todo object.
 *
 * C03 only needs the added todo to become visible. The checkbox, destroy button,
 * and edit input are rendered with the required TodoMVC structure, but their
 * behavior is intentionally left for later tickets.
 *
 * @param {{ id: number, text: string, completed: boolean }} todo - Todo state to display.
 * @returns {HTMLLIElement} The DOM node for one todo row.
 */
function createTodoItem(todo) {
	const toggle = createElement('input', {
		class: 'toggle',
		type: 'checkbox',
	});
	const label = createElement('label', {}, todo.text);
	const edit = createElement('input', {
		class: 'edit',
		value: todo.text,
	});

	const todoItem = createElement(
		'li',
		{},
		createElement(
			'div',
			{ class: 'view' },
			toggle,
			label,
			createElement('button', { class: 'destroy' }),
		),
		edit,
	);

	todoItemParts.set(todoItem, { toggle, label, edit });
	updateTodoItem(todoItem, todo);

	return todoItem;
}

/**
 * Reconciles `.todo-list` children by stable todo ID.
 *
 * Existing rows are updated and moved only when needed, so adding one todo does
 * not recreate every existing `<li>`.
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
			node = createTodoItem(todo);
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
 * The `<ul>` stays in place so later tickets can add behavior around it without
 * replacing the list container itself.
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
 * The list is bound to todo state and filter state. C06 filters which todos are
 * rendered, but it does not change the underlying todo array.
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
