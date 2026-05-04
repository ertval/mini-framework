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
export function selectedFilterClass(filter) {
	return todoStore.filter() === filter ? 'selected' : null;
}

/**
 * Updates the shared filter signal when a footer filter is chosen.
 *
 * The visible list reacts to this state change. Browser history handling is
 * kept separate so this helper only describes the app-level filter choice.
 *
 * @param {string} filter - Next filter value to store.
 */
export function handleFilterClick(filter) {
	todoStore.setFilter(filter);
}

/**
 * Builds the TodoMVC footer shell.
 *
 * The filter links update the shared filter signal and keep the `.selected`
 * class aligned with the current visible-list mode.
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
						onClick: () => handleFilterClick(FILTERS.ALL),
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
						onClick: () => handleFilterClick(FILTERS.ACTIVE),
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
						onClick: () => handleFilterClick(FILTERS.COMPLETED),
					},
					'Completed',
				),
			),
		),
		createElement('button', { class: 'clear-completed' }, 'Clear completed'),
	);
}
