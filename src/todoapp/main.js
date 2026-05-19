import { createRouterSignalSync, mount } from '../framework/index.js';
import { App } from './App.js';
import { FILTERS, todoStore } from './store.js';

/**
 * Syncs URL hash to the shared filter signal so the visible list always reflects
 * the current route. Handles two cases:
 *   1. Initial page load — reads location.hash and sets the filter before first render.
 *   2. Back/forward navigation — hashchange fires and updates the filter signal.
 *
 * Filter links in Footer.js rely on their href attributes (e.g. href="#/active") to
 * update the hash; the router then picks that up via hashchange. This keeps the router
 * as the single source of truth for all filter state changes.
 */
const router = createRouterSignalSync({
	set: todoStore.setFilter,
	map: {
		'/': FILTERS.ALL,
		'/active': FILTERS.ACTIVE,
		'/completed': FILTERS.COMPLETED,
	},
});

// Must start before mount so the filter signal is correct before the first render.
router.start();

// `#app` is the empty mount point from index.html.
// App() returns the TodoMVC DOM skeleton built with the framework.
mount(App(), document.querySelector('#app'));
