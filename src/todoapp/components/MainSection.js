import { createElement } from '../../framework/index.js';

/**
 * Builds the main TodoMVC list area.
 *
 * The list starts empty because C01 has no todo state yet. Later tickets will
 * create one `<li>` inside `.todo-list` for each todo item.
 */
export function MainSection() {
	return createElement(
		'section',
		{ class: 'main' },
		createElement('input', {
			id: 'toggle-all',
			class: 'toggle-all',
			type: 'checkbox',
		}),
		createElement('label', { for: 'toggle-all' }, 'Mark all as complete'),
		createElement('ul', { class: 'todo-list' }),
	);
}
