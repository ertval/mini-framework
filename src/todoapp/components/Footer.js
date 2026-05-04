import { createElement } from '../../framework/index.js';
import { todoStore } from '../store.js';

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
 * C06 uses this state change to filter visible rows. Full browser hash
 * synchronization is intentionally left for C07.
 *
 * @param {string} filter - Next filter value to store.
 */
export function handleFilterClick(filter) {
	todoStore.setFilter(filter);
}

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
