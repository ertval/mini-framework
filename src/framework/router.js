/**
 * Hash router: maps the path segment of `location.hash` (after `#`) to callbacks.
 * Keys must match the path string, e.g. `'/'`, `'/active'`, `'/completed'` for `#/`, `#/active`, `#/completed`.
 *
 * @param {Record<string, () => void>} routes
 * @returns {{ start: () => void, stop: () => void }}
 */
export function createRouter(routes) {
	if (routes === null || typeof routes !== 'object') {
		throw new TypeError('createRouter: routes must be a non-null object');
	}
	if (Array.isArray(routes)) {
		throw new TypeError('createRouter: routes must be a plain object');
	}

	let started = false;
	/** @type {(() => void) | null} */
	let onHashChange = null;

	function pathFromLocationHash() {
		const { hash } = window.location;
		if (hash === '' || hash === '#') {
			return '/';
		}
		const raw = hash.startsWith('#') ? hash.slice(1) : hash;
		return raw === '' ? '/' : raw;
	}

	function dispatch() {
		const path = pathFromLocationHash();
		const handler = routes[path];
		if (typeof handler === 'function') {
			handler();
		} else if (Object.hasOwn(routes, path) && handler !== undefined && !import.meta.env.PROD) {
			// biome-ignore lint/suspicious/noConsole: non-production diagnostic for invalid route handlers
			console.warn(
				`[mini-framework] createRouter: route "${path}" expects a function callback; received ${typeof handler}. No handler was run.`,
			);
		}
	}

	return {
		start() {
			if (started) {
				return;
			}
			started = true;
			onHashChange = () => {
				dispatch();
			};
			dispatch();
			window.addEventListener('hashchange', onHashChange);
		},
		stop() {
			if (!started || !onHashChange) {
				return;
			}
			window.removeEventListener('hashchange', onHashChange);
			started = false;
			onHashChange = null;
		},
	};
}
