import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRouterSignalSync } from '../src/framework/router.js';
import { FILTERS, todoStore } from '../src/todoapp/store.js';

/**
 * Simulates back/forward navigation by assigning location.hash and dispatching
 * hashchange. happy-dom does not fire hashchange automatically on hash assignment,
 * so the event must be dispatched manually to match real browser behavior.
 *
 * @param {string} hash - Full hash string including '#', e.g. '#/active'.
 */
function navigateTo(hash) {
	window.location.hash = hash;
	window.dispatchEvent(new Event('hashchange'));
}

/**
 * Creates the same router config used by main.js so tests cover the real
 * production integration path between URL hash and filter signal.
 *
 * @returns {{ start: () => void, stop: () => void }}
 */
function createAppRouter() {
	return createRouterSignalSync({
		set: todoStore.setFilter,
		map: {
			'/': FILTERS.ALL,
			'/active': FILTERS.ACTIVE,
			'/completed': FILTERS.COMPLETED,
		},
	});
}

describe('TodoMVC hash synchronization (C07)', () => {
	/** Router instance kept per-test so hashchange events reach the filter signal. */
	let router;

	beforeEach(() => {
		todoStore.setFilter(FILTERS.ALL);
	});

	afterEach(() => {
		router?.stop();
		window.location.hash = '';
	});

	describe('initial hash sets filter on page load', () => {
		it('sets filter to "all" when hash is "#/"', () => {
			window.location.hash = '#/';
			router = createAppRouter();
			router.start();

			expect(todoStore.filter()).toBe(FILTERS.ALL);
		});

		it('sets filter to "active" when hash is "#/active"', () => {
			window.location.hash = '#/active';
			router = createAppRouter();
			router.start();

			expect(todoStore.filter()).toBe(FILTERS.ACTIVE);
		});

		it('sets filter to "completed" when hash is "#/completed"', () => {
			window.location.hash = '#/completed';
			router = createAppRouter();
			router.start();

			expect(todoStore.filter()).toBe(FILTERS.COMPLETED);
		});
	});

	describe('hashchange updates filter (back/forward navigation)', () => {
		it('updates filter to "active" on hashchange to "#/active"', () => {
			window.location.hash = '#/';
			router = createAppRouter();
			router.start();

			navigateTo('#/active');

			expect(todoStore.filter()).toBe(FILTERS.ACTIVE);
		});

		it('updates filter to "completed" on hashchange to "#/completed"', () => {
			window.location.hash = '#/';
			router = createAppRouter();
			router.start();

			navigateTo('#/completed');

			expect(todoStore.filter()).toBe(FILTERS.COMPLETED);
		});

		it('reverts filter to "all" when navigating back to "#/"', () => {
			window.location.hash = '#/active';
			router = createAppRouter();
			router.start();

			navigateTo('#/');

			expect(todoStore.filter()).toBe(FILTERS.ALL);
		});

		it('tracks a full back/forward sequence', () => {
			window.location.hash = '#/';
			router = createAppRouter();
			router.start();

			navigateTo('#/active');
			expect(todoStore.filter()).toBe(FILTERS.ACTIVE);

			navigateTo('#/completed');
			expect(todoStore.filter()).toBe(FILTERS.COMPLETED);

			navigateTo('#/');
			expect(todoStore.filter()).toBe(FILTERS.ALL);
		});
	});
});
