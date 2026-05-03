import { createElement } from '../../framework/index.js';
import { todoStore } from '../store.js';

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
 * Builds the TodoMVC footer shell.
 *
 * C05 only makes the footer appear when todos exist. The counter, filters, and
 * clear-completed behavior remain scoped to later TodoMVC tickets.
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
			createElement('li', {}, createElement('a', { class: 'selected', href: '#/' }, 'All')),
			createElement('li', {}, createElement('a', { href: '#/active' }, 'Active')),
			createElement('li', {}, createElement('a', { href: '#/completed' }, 'Completed')),
		),
		createElement('button', { class: 'clear-completed' }, 'Clear completed'),
	);
}
