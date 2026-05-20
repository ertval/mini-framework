import { createElement } from '../../framework/index.js';
import { removeTodo, toggleTodo } from '../store.js';

/**
 * Handles a checkbox change for one todo item.
 *
 * The store owns the actual state change, so the component only passes the
 * stable todo ID instead of mutating the todo object directly.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 */
function handleTodoToggle(id) {
	toggleTodo(id);
}

/**
 * Handles the destroy button for one todo item.
 *
 * Removing by ID keeps the UI independent from the todo's current array index,
 * which can change after filtering or deleting other todos.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 */
function handleTodoDestroy(id) {
	removeTodo(id);
}

/**
 * Builds the official TodoMVC DOM structure for a single todo row.
 *
 * C04 only wires the checkbox and destroy button. The `.edit` input is included
 * because the SDS requires it in each todo item, but edit behavior belongs to
 * later tickets C09-C11.
 *
 * @param {{ id: number, text: string, completed: boolean }} todo - Todo data from the shared store.
 * @returns {HTMLLIElement} A TodoMVC `<li>` item.
 */
export function TodoItem(todo) {
	return createElement(
		'li',
		{ class: todo.completed ? 'completed' : null },
		createElement(
			'div',
			{ class: 'view' },
			createElement('input', {
				class: 'toggle',
				type: 'checkbox',
				checked: todo.completed,
				onChange: () => handleTodoToggle(todo.id),
			}),
			createElement('label', {}, todo.text),
			createElement('button', {
				class: 'destroy',
				onClick: () => handleTodoDestroy(todo.id),
			}),
		),
		createElement('input', {
			class: 'edit',
			value: todo.text,
		}),
	);
}
