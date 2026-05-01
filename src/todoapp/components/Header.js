import { createElement } from '../../framework/index.js';
import { addTodo } from '../store.js';

/**
 * Handles keyboard input for the new-todo field.
 *
 * TodoMVC only creates a todo when the user confirms the field with Enter.
 * Other keys are ignored so typing in the input remains normal browser behavior.
 *
 * @param {KeyboardEvent} event - Native keydown event from the `.new-todo` input.
 */
function handleNewTodoKeyDown(event) {
	if (event.key !== 'Enter') {
		return;
	}

	// The listener is attached directly to the input, so currentTarget is the field we need to read and clear.
	const input = event.currentTarget;
	const text = input.value.trim();

	addTodo(text);
	input.value = '';
}

/**
 * Builds the TodoMVC header.
 *
 * The `.new-todo` input owns only the C03 add flow. Rendering the new item in
 * `.todo-list` belongs to the next UI wiring step, so this function only creates state.
 */
export function Header() {
	return createElement(
		'header',
		{ class: 'header' },
		createElement('h1', {}, 'todos'),
		createElement('input', {
			class: 'new-todo',
			placeholder: 'What needs to be done?',
			autofocus: true,
			onKeyDown: handleNewTodoKeyDown,
		}),
	);
}
