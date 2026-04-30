import { createElement } from '../../framework/index.js';

/**
 * Builds the informational footer required by the TodoMVC spec.
 *
 * This footer is static page information. It is separate from `.footer`, which
 * belongs to the interactive todo app area.
 */
export function InfoFooter() {
	return createElement(
		'footer',
		{ class: 'info' },
		createElement('p', {}, 'Double-click to edit a todo'),
		createElement(
			'p',
			{},
			'Created by ',
			createElement('a', { href: 'https://github.com/user' }, 'Your Name'),
		),
		createElement(
			'p',
			{},
			'Part of ',
			createElement('a', { href: 'http://todomvc.com' }, 'TodoMVC'),
		),
	);
}
