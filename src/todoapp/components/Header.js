import { createElement } from '../../framework/index.js';

/**
 * Builds the TodoMVC header.
 *
 * The `.new-todo` input is only structural in C01. Later tickets will attach
 * keyboard behavior so pressing Enter can create a todo.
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
		}),
	);
}
