/**
 * Hash router: maps the path segment of `location.hash` (after `#`) to callbacks.
 * Keys must match the path string, e.g. `'/'`, `'/active'`, `'/completed'` for `#/`, `#/active`, `#/completed`.
 *
 * Callback contract: route handlers are invoked with **no arguments** (`() => void`).
 * The router exposes the current path implicitly via `window.location.hash` —
 * handlers that need the path should read it from there. This keeps handlers
 * trivially composable with state setters (e.g. `() => setFilter('active')`).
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
	let suppressNextHashchange = false;
	/** @type {string | null} */
	let suppressedHash = null;

	function normalizePath(path) {
		if (path === '' || path === '#') {
			return '/';
		}
		let p = path.startsWith('/') ? path : `/${path}`;
		while (p.length > 1 && p.endsWith('/')) {
			p = p.slice(0, -1);
		}
		return p;
	}

	function canonicalHashForPath(path) {
		const normalized = normalizePath(path);
		return `#${normalized === '/' ? '/' : normalized}`;
	}

	function normalizedPathFromLocationHash() {
		const { hash } = window.location;
		if (hash === '' || hash === '#') {
			return '/';
		}
		const raw = hash.startsWith('#') ? hash.slice(1) : hash;
		return normalizePath(raw);
	}

	function dispatch() {
		const incomingPath = normalizedPathFromLocationHash();

		let handlerPath = incomingPath;
		let handler = routes[handlerPath];
		if (handler === undefined && handlerPath !== '/' && typeof routes['/'] === 'function') {
			handlerPath = '/';
			handler = routes['/'];
		}

		const canonicalHash = canonicalHashForPath(handlerPath);
		if (window.location.hash !== canonicalHash) {
			suppressNextHashchange = true;
			suppressedHash = canonicalHash;
			window.location.hash = canonicalHash;
		}

		if (typeof handler === 'function') {
			handler();
		} else if (
			Object.hasOwn(routes, handlerPath) &&
			handler !== undefined &&
			!import.meta.env.PROD
		) {
			// biome-ignore lint/suspicious/noConsole: non-production diagnostic for invalid route handlers
			console.warn(
				`[mini-framework] createRouter: route "${handlerPath}" expects a function callback; received ${typeof handler}. No handler was run.`,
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
				if (suppressNextHashchange) {
					// Only suppress the hashchange corresponding to an internal correction.
					// Some DOM test environments may not emit hashchange for `location.hash = ...`;
					// in that case we must not suppress the next user-driven navigation.
					if (suppressedHash !== null && window.location.hash === suppressedHash) {
						suppressNextHashchange = false;
						suppressedHash = null;
						return;
					}
					suppressNextHashchange = false;
					suppressedHash = null;
				}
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

function isPlainObject(value) {
	return (
		value !== null &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		Object.getPrototypeOf(value) === Object.prototype
	);
}

/**
 * Utility: sync a signal setter with the current route.
 *
 * Creates a router instance that, on matching paths, sets the provided signal
 * to the configured value for that path.
 *
 * @param {{
 *   set: (value: any) => void,
 *   map: Record<string, any>,
 * }} options
 * @returns {{ start: () => void, stop: () => void }}
 *
 * @example
 * const [filter, setFilter] = createSignal('all');
 * const router = createRouterSignalSync({
 *   set: setFilter,
 *   map: { '/': 'all', '/active': 'active', '/completed': 'completed' },
 * });
 * router.start();
 */
export function createRouterSignalSync(options) {
	if (options === null || typeof options !== 'object') {
		throw new TypeError('createRouterSignalSync: options must be a non-null object');
	}
	const { set, map } = options;
	if (typeof set !== 'function') {
		throw new TypeError('createRouterSignalSync: set must be a function');
	}
	if (!isPlainObject(map)) {
		throw new TypeError('createRouterSignalSync: map must be a plain object');
	}

	/** @type {Record<string, () => void>} */
	const routes = {};
	for (const [path, value] of Object.entries(map)) {
		routes[path] = () => {
			set(value);
		};
	}

	return createRouter(routes);
}
