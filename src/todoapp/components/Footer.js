import { createElement } from '../../framework/index.js';
import { FILTERS, todoStore } from '../store.js';

/**
 * Checks whether the app has any todos.
 *
 * Reading `todoStore.todos()` inside a reactive binding subscribes that binding
 * to future todo changes through the framework's signal system.
 *
 * @returns {boolean} True when at least one todo exists.
 */
function hasTodos() {
	return todoStore.todos().length > 0;
}

/**
 * Counts todos that are still active.
 *
 * TodoMVC's footer counter is not the total number of todos; it is the number
 * that remain unchecked, so completed todos must not increase this count.
 *
 * @returns {number} Number of todos where `completed` is false.
 */
function countActiveTodos() {
	return todoStore.todos().filter(({ completed }) => !completed).length;
}

/**
 * Builds the text that follows the numeric active-todo count.
 *
 * The leading space is intentional because this text node appears directly
 * after the `<strong>` number inside `.todo-count`.
 *
 * @returns {string} Singular or plural remaining-count label.
 */
function remainingCountLabel() {
	return countActiveTodos() === 1 ? ' item left' : ' items left';
}

/**
 * Builds the inline style object that controls footer visibility.
 *
 * The footer node stays in the DOM for TodoMVC structure compliance; only its
 * display style changes when the todo list becomes empty or non-empty.
 *
 * @returns {{ display: string }} Style object consumed by `createElement`.
 */
function footerVisibilityStyle() {
	return {
		display: hasTodos() ? '' : 'none',
	};
}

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
 * Updates the shared filter signal when a footer filter is chosen.
 *
 * The visible list reacts to this state change. Browser history handling is
 * kept separate so this helper only describes the app-level filter choice.
 *
 * @param {string} filter - Next filter value to store.
 */
function handleFilterClick(filter) {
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
		{
			class: 'footer',
			style: footerVisibilityStyle,
		},
		createElement(
			'span',
			{ class: 'todo-count' },
			createElement('strong', {}, () => countActiveTodos()),
			remainingCountLabel,
		),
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
