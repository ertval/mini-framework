import { createEffect, createElement } from '../../framework/index.js';
import { todoStore } from '../store.js';
import { TodoItem } from './TodoItem.js';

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
		const items = todoStore.todos().map((todo) => TodoItem(todo));

		// replaceChildren updates only the list contents; it does not recreate the surrounding `.main` shell.
		todoList.replaceChildren(...items);
	});
}

/**
 * Builds the main TodoMVC list area.
 *
 * The list is bound to todo state so C03 additions and C04 item interactions
 * both update the visible rows. Filtering is intentionally left for C06.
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
