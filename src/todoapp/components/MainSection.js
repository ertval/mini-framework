import { createEffect, createElement } from '../../framework/index.js';
import { todoStore } from '../store.js';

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
	return createElement(
		'li',
		{ class: todo.completed ? 'completed' : '' },
		createElement(
			'div',
			{ class: 'view' },
			createElement('input', {
				class: 'toggle',
				type: 'checkbox',
				checked: todo.completed,
			}),
			createElement('label', {}, todo.text),
			createElement('button', { class: 'destroy' }),
		),
		createElement('input', {
			class: 'edit',
			value: todo.text,
		}),
	);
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
	createEffect(() => {
		const items = todoStore.todos().map((todo) => createTodoItem(todo));

		// replaceChildren updates only the list contents; it does not recreate the surrounding `.main` shell.
		todoList.replaceChildren(...items);
	});
}

/**
 * Builds the main TodoMVC list area.
 *
 * The list is now bound to todo state for C03 so newly added todos become
 * visible. Later tickets will add item interactions and filtering.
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
