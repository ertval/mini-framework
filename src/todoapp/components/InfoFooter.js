import { createElement } from '../../framework/index.js';

/**
 * The four people who built this, ordered by the track each one owned
 * (docs/ticket-tracker.md §2): A framework core, B router/events/ECS,
 * C TodoMVC app, D infrastructure, documentation and gates.
 *
 * @type {string[]}
 */
const AUTHORS = ['Magnus Edvall', 'Sofia Busho', 'Alex Smyroglou', 'Ertval Karameta'];

/**
 * The repository this TodoMVC ships in. The canonical TodoMVC template links a
 * single author's profile here; this project has four contributors spread
 * across several accounts, so the credit line points at the work rather than at
 * one person. The host requires a login to view it.
 *
 * @type {string}
 */
const REPOSITORY_URL = 'https://platform.zone01.gr/git/sbusho/mini-framework';

/**
 * Renders the author list as `A, B, C and D`.
 *
 * @param {string[]} names - People to credit, in order. Must hold at least two.
 * @returns {string} A human-readable, comma-separated list.
 */
function formatAuthors(names) {
	return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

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
			createElement('a', { href: REPOSITORY_URL }, formatAuthors(AUTHORS)),
		),
		createElement(
			'p',
			{},
			'Part of ',
			createElement('a', { href: 'http://todomvc.com' }, 'TodoMVC'),
		),
	);
}
