import { createElement } from '../../framework/index.js';
import { FILTERS, todoStore } from '../store.js';

/**
 * Returns the TodoMVC selected class for the matching filter link.
 *
 * TodoMVC expects only the active filter link to have `.selected`; returning
 * null lets `createElement` omit the class attribute for inactive links.
 *
 * @param {string} filter - Filter represented by one footer link.
 * @returns {'selected' | null} Link class for the current filter state.
 */
function selectedFilterClass(filter) {
	return todoStore.filter() === filter ? 'selected' : null;
}

/**
 * Builds the TodoMVC footer shell.
 *
 * Clicking a filter link updates location.hash via the href attribute. The router
 * started in main.js listens for hashchange and updates the shared filter signal,
 * making the router the single source of truth for all filter state changes.
 */
export function Footer() {
	return createElement(
		'footer',
		{ class: 'footer' },
		createElement('span', { class: 'todo-count' }, createElement('strong', {}, '0'), ' items left'),
		createElement(
			'ul',
			{ class: 'filters' },
			createElement(
				'li',
				{},
				createElement(
					'a',
					{
						class: () => selectedFilterClass(FILTERS.ALL),
						href: '#/',
					},
					'All',
				),
			),
			createElement(
				'li',
				{},
				createElement(
					'a',
					{
						class: () => selectedFilterClass(FILTERS.ACTIVE),
						href: '#/active',
					},
					'Active',
				),
			),
			createElement(
				'li',
				{},
				createElement(
					'a',
					{
						class: () => selectedFilterClass(FILTERS.COMPLETED),
						href: '#/completed',
					},
					'Completed',
				),
			),
		),
		createElement('button', { class: 'clear-completed' }, 'Clear completed'),
	);
}
