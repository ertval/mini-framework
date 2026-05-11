import { createElement } from '../../framework/index.js';

/**
 * Builds the TodoMVC footer shell.
 *
 * The count and selected filter are static placeholders in C01. Later tickets
 * will make them update from todo state and the URL filter.
 */
export function Footer() {
	return createElement(
		'footer',
		{ class: 'footer' },
		createElement('span', { class: 'todo-count' }, createElement('strong', {}, '0'), ' items left'),
		createElement(
			'ul',
			{ class: 'filters' },
			createElement('li', {}, createElement('a', { class: 'selected', href: '#/' }, 'All')),
			createElement('li', {}, createElement('a', { href: '#/active' }, 'Active')),
			createElement('li', {}, createElement('a', { href: '#/completed' }, 'Completed')),
		),
		createElement('button', { class: 'clear-completed' }, 'Clear completed'),
	);
}
