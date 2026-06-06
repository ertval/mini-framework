import { createElement } from '../../framework/index.js';
import { removeTodo, setEditingId, toggleTodo } from '../store.js';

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
 * Handles the double-click that puts one todo row into edit mode.
 *
 * Edit mode is a single, application-wide UI flag, so this only marks the active
 * ID. The actual `.editing` class and `.edit` focus are applied by `MainSection`
 * as part of the reactive list sync — that way the transition still works after
 * filter changes or other re-renders.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 */
function handleTodoStartEdit(id) {
	setEditingId(id);
}

/**
 * Builds the official TodoMVC DOM structure for a single todo row.
 *
 * C04 wired the checkbox and destroy button. C09 adds the double-click on the
 * `<label>` that enters edit mode; the `.editing` class on the `<li>` and the
 * focus transition for `.edit` are driven from `MainSection` so they survive
 * filter changes and other re-renders.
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
			createElement('label', { onDblClick: () => handleTodoStartEdit(todo.id) }, todo.text),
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
