import { createApp, createRouterSignalSync } from '../framework/index.js';
import { App } from './App.js';
import { createTodoPersistence } from './persist.js';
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

const persistence = createTodoPersistence();

// Must hydrate before mount so the FIRST render already shows the restored todos.
// Hydrating afterwards would paint an empty `.todo-list` for one frame and then
// fill it in, which reads as a flash of lost data on every reload.
persistence.hydrate();

// `#app` is the empty mount point from index.html.
// App() returns the TodoMVC DOM skeleton built with the framework (a DocumentFragment
// so `.todoapp` and `.info` render as siblings). createApp owns the mount, so the
// framework's effect teardown path applies to this app instead of being dead code.
createApp({ root: App, container: document.querySelector('#app') });

// Must start after mount so the first persisted snapshot is the hydrated state
// itself; the writer only ever observes changes the user makes from here on.
persistence.start();
