import { createElement } from '../../framework/index.js';
import { clearCompleted, FILTERS, todoStore } from '../store.js';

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
 * Counts todos that have been marked complete.
 *
 * Reading `todoStore.todos()` inside a reactive binding subscribes the binding
 * to future todo changes so `.clear-completed` visibility updates automatically.
 *
 * @returns {number} Number of todos where `completed` is true.
 */
function countCompletedTodos() {
	return todoStore.todos().filter(({ completed }) => completed).length;
}

/**
 * Builds the inline style object that controls `.clear-completed` visibility.
 *
 * TodoMVC hides the button when there are no completed todos. The button stays
 * in the DOM for structure compliance; only its display style changes.
 *
 * @returns {{ display: string }} Style object consumed by `createElement`.
 */
function clearCompletedVisibilityStyle() {
	return {
		display: countCompletedTodos() > 0 ? '' : 'none',
	};
}

/**
 * Handles the `.clear-completed` button click.
 *
 * The store owns the removal logic, so the component only delegates without
 * touching the todos array directly.
 */
function handleClearCompleted() {
	clearCompleted();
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
 * Builds the TodoMVC footer shell.
 *
 * Clicking a filter link updates location.hash via the href attribute. The router
 * started in main.js listens for hashchange and updates the shared filter signal,
 * making the router the single source of truth for all filter state changes.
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
		createElement(
			'button',
			{
				class: 'clear-completed',
				style: clearCompletedVisibilityStyle,
				onClick: handleClearCompleted,
			},
			'Clear completed',
		),
	);
}
