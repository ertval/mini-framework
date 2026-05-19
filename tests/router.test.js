import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRouter, createRouterSignalSync } from '../src/framework/router.js';
import { createSignal } from '../src/framework/store.js';

/** happy-dom may not emit `hashchange` when `location.hash` is assigned; real browsers do. */
function assignHashAndEmitHashchange(fragment) {
	window.location.hash = fragment;
	window.dispatchEvent(new Event('hashchange'));
}

describe('router.js (createRouter)', () => {
	afterEach(() => {
		window.location.hash = '';
	});

	it('throws if routes is not a non-null object', () => {
		expect(() => createRouter(null)).toThrow(TypeError);
		expect(() => createRouter(undefined)).toThrow(TypeError);
		expect(() => createRouter('x')).toThrow(TypeError);
	});

	it('throws if routes is an array', () => {
		expect(() => createRouter([])).toThrow(TypeError);
	});

	it('start runs the handler for the initial hash (e.g. #/active)', () => {
		window.location.hash = '#/active';
		const calls = [];
		const router = createRouter({
			'/active': () => {
				calls.push('active');
			},
		});
		router.start();
		router.stop();
		expect(calls).toEqual(['active']);
	});

	it('maps empty hash and "#" to "/"', () => {
		const calls = [];
		const router = createRouter({
			'/': () => {
				calls.push('all');
			},
		});

		window.location.hash = '';
		router.start();
		router.stop();

		window.location.hash = '#';
		router.start();
		router.stop();

		expect(calls).toEqual(['all', 'all']);
	});

	it('listens to hashchange and dispatches the matching callback', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => {
				calls.push('all');
			},
			'/active': () => {
				calls.push('active');
			},
		});
		router.start();
		expect(calls).toEqual(['all']);
		calls.length = 0;
		assignHashAndEmitHashchange('#/active');
		router.stop();
		expect(calls).toEqual(['active']);
	});

	it('does not throw when the hash path has no registered handler', () => {
		window.location.hash = '#/unknown';
		const router = createRouter({
			'/': () => undefined,
		});
		expect(() => {
			router.start();
			router.stop();
		}).not.toThrow();
	});

	it('normalizes trailing slashes by redirecting to the canonical hash', () => {
		window.location.hash = '#/active/';
		const calls = [];
		const router = createRouter({
			'/active': () => calls.push('active'),
		});

		router.start();
		router.stop();

		expect(calls).toEqual(['active']);
		expect(window.location.hash).toBe('#/active');
	});

	it('redirects unknown hashes to "#/" when a default "/" handler exists', () => {
		window.location.hash = '#/unknown';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		router.stop();

		expect(calls).toEqual(['all']);
		expect(window.location.hash).toBe('#/');
	});

	it('does not double-dispatch when normalizing while already started', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		expect(calls).toEqual(['all']);

		calls.length = 0;
		assignHashAndEmitHashchange('#/active/');
		expect(calls).toEqual(['active']);
		expect(window.location.hash).toBe('#/active');

		// Simulate the extra hashchange a real browser would emit after internal normalization.
		window.dispatchEvent(new Event('hashchange'));
		expect(calls).toEqual(['active']);

		router.stop();
	});

	it('does not double-dispatch when falling back while already started', () => {
		window.location.hash = '#/active';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		expect(calls).toEqual(['active']);

		calls.length = 0;
		assignHashAndEmitHashchange('#/unknown');
		expect(calls).toEqual(['all']);
		expect(window.location.hash).toBe('#/');

		// Simulate the extra hashchange a real browser would emit after internal fallback.
		window.dispatchEvent(new Event('hashchange'));
		expect(calls).toEqual(['all']);

		router.stop();
	});

	it('does not double-dispatch when normalizing and falling back together (e.g. "#/unknown/")', () => {
		window.location.hash = '#/active';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		expect(calls).toEqual(['active']);

		calls.length = 0;
		assignHashAndEmitHashchange('#/unknown/');
		expect(calls).toEqual(['all']);
		expect(window.location.hash).toBe('#/');

		// Simulate the extra hashchange(s) a real browser would emit after internal corrections.
		window.dispatchEvent(new Event('hashchange'));
		expect(calls).toEqual(['all']);

		router.stop();
	});

	it('warns in non-production when a route value is not a function', () => {
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		window.location.hash = '#/active';
		const router = createRouter({
			'/active': 'not-a-function',
		});
		router.start();
		router.stop();
		expect(warnSpy).toHaveBeenCalledTimes(1);
		expect(String(warnSpy.mock.calls[0]?.[0])).toContain('/active');
		expect(String(warnSpy.mock.calls[0]?.[0])).toContain('function');
		warnSpy.mockRestore();
	});

	it('start is idempotent (only one hashchange handler runs per navigation)', () => {
		window.location.hash = '#/';
		let n = 0;
		const router = createRouter({
			'/active': () => {
				n += 1;
			},
		});
		router.start();
		router.start();
		assignHashAndEmitHashchange('#/active');
		router.stop();
		expect(n).toBe(1);
	});

	it('stop removes the hashchange listener (subsequent hashchange does not dispatch)', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		expect(calls).toEqual(['all']);

		assignHashAndEmitHashchange('#/active');
		expect(calls).toEqual(['all', 'active']);

		router.stop();
		assignHashAndEmitHashchange('#/');
		assignHashAndEmitHashchange('#/active');

		expect(calls).toEqual(['all', 'active']);
	});

	it('stop called before start does not throw', () => {
		const router = createRouter({ '/': () => undefined });
		expect(() => router.stop()).not.toThrow();
	});
});

describe('router.js (createRouterSignalSync)', () => {
	afterEach(() => {
		window.location.hash = '';
	});

	it('syncs a signal setter to the active hash path', () => {
		const [filter, setFilter] = createSignal('all');
		window.location.hash = '#/active';

		const router = createRouterSignalSync({
			set: setFilter,
			map: { '/': 'all', '/active': 'active', '/completed': 'completed' },
		});

		router.start();
		expect(filter()).toBe('active');

		assignHashAndEmitHashchange('#/completed');
		expect(filter()).toBe('completed');

		router.stop();
	});

	it('falls back to "/" when the current hash path is not present in map (via router fallback)', () => {
		const [filter, setFilter] = createSignal('all');
		window.location.hash = '#/unknown';

		const router = createRouterSignalSync({
			set: setFilter,
			map: { '/': 'all', '/active': 'active', '/completed': 'completed' },
		});

		router.start();
		expect(filter()).toBe('all');

		assignHashAndEmitHashchange('#/active');
		expect(filter()).toBe('active');

		assignHashAndEmitHashchange('#/unknown-again');
		expect(filter()).toBe('all');

		router.stop();
	});

	it('throws on invalid options', () => {
		// @ts-expect-error - intentional
		expect(() => createRouterSignalSync(null)).toThrow(TypeError);
		// @ts-expect-error - intentional
		expect(() => createRouterSignalSync(undefined)).toThrow(TypeError);
		// @ts-expect-error - intentional
		expect(() => createRouterSignalSync({ set: () => undefined, map: [] })).toThrow(TypeError);
		// @ts-expect-error - intentional
		expect(() => createRouterSignalSync({ set: () => undefined, map: null })).toThrow(TypeError);
		// @ts-expect-error - intentional
		expect(() => createRouterSignalSync({ set: 'nope', map: {} })).toThrow(TypeError);
	});

	it('starts without throwing when map omits the "/" fallback', () => {
		const [filter, setFilter] = createSignal('all');
		window.location.hash = '#/active';

		const router = createRouterSignalSync({
			set: setFilter,
			map: { '/active': 'active', '/completed': 'completed' },
		});

		expect(() => router.start()).not.toThrow();
		expect(filter()).toBe('active');

		router.stop();
	});
});

/**
 * B06 — Router Unit Tests
 *
 * Acceptance criteria (per docs/ticket-tracker.md):
 *   - hash-to-callback mappings
 *   - URL normalization
 *   - programmatic navigation
 *
 * The following blocks group assertions per criterion so the audit can verify
 * each requirement maps to explicit, named tests.
 */

describe('router.js (B06: hash-to-callback mappings)', () => {
	afterEach(() => {
		window.location.hash = '';
	});

	it('dispatches each registered path to its own callback', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
			'/completed': () => calls.push('completed'),
		});

		router.start();
		assignHashAndEmitHashchange('#/active');
		assignHashAndEmitHashchange('#/completed');
		assignHashAndEmitHashchange('#/');
		router.stop();

		expect(calls).toEqual(['all', 'active', 'completed', 'all']);
	});

	it('invokes only the matching handler — sibling handlers are not called', () => {
		window.location.hash = '#/active';
		const activeFn = vi.fn();
		const completedFn = vi.fn();
		const allFn = vi.fn();

		const router = createRouter({
			'/': allFn,
			'/active': activeFn,
			'/completed': completedFn,
		});

		router.start();
		router.stop();

		expect(activeFn).toHaveBeenCalledTimes(1);
		expect(completedFn).not.toHaveBeenCalled();
		expect(allFn).not.toHaveBeenCalled();
	});

	it('passes no arguments to the route callback (callbacks are nullary)', () => {
		window.location.hash = '#/active';
		const handler = vi.fn();
		const router = createRouter({ '/active': handler });

		router.start();
		router.stop();

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler.mock.calls[0]).toEqual([]);
	});
});

describe('router.js (B06: URL normalization)', () => {
	afterEach(() => {
		window.location.hash = '';
	});

	it('canonicalizes a hash missing the leading slash (e.g. "#active" -> "#/active")', () => {
		window.location.hash = '#active';
		const calls = [];
		const router = createRouter({
			'/active': () => calls.push('active'),
		});

		router.start();
		router.stop();

		expect(calls).toEqual(['active']);
		expect(window.location.hash).toBe('#/active');
	});

	it('strips multiple trailing slashes ("#/active///" -> "#/active")', () => {
		window.location.hash = '#/active///';
		const calls = [];
		const router = createRouter({
			'/active': () => calls.push('active'),
		});

		router.start();
		router.stop();

		expect(calls).toEqual(['active']);
		expect(window.location.hash).toBe('#/active');
	});

	it('treats bare "#//" as the root path "/"', () => {
		window.location.hash = '#//';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
		});

		router.start();
		router.stop();

		expect(calls).toEqual(['all']);
		expect(window.location.hash).toBe('#/');
	});

	it('normalizes mid-session navigations, not just the initial dispatch', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/completed': () => calls.push('completed'),
		});

		router.start();
		calls.length = 0;

		assignHashAndEmitHashchange('#/completed/');
		expect(calls).toEqual(['completed']);
		expect(window.location.hash).toBe('#/completed');

		router.stop();
	});
});

describe('router.js (B06: programmatic navigation)', () => {
	afterEach(() => {
		window.location.hash = '';
	});

	it('responds to programmatic location.hash assignments while running', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
			'/completed': () => calls.push('completed'),
		});

		router.start();
		calls.length = 0;

		assignHashAndEmitHashchange('#/active');
		assignHashAndEmitHashchange('#/completed');
		assignHashAndEmitHashchange('#/');

		router.stop();

		expect(calls).toEqual(['active', 'completed', 'all']);
	});

	it('ignores programmatic navigation after stop() (no dispatch)', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		router.stop();

		calls.length = 0;
		assignHashAndEmitHashchange('#/active');
		assignHashAndEmitHashchange('#/');

		expect(calls).toEqual([]);
	});

	it('can be re-started after stop and resumes dispatching', () => {
		window.location.hash = '#/';
		const calls = [];
		const router = createRouter({
			'/': () => calls.push('all'),
			'/active': () => calls.push('active'),
		});

		router.start();
		router.stop();
		calls.length = 0;

		router.start();
		assignHashAndEmitHashchange('#/active');
		router.stop();

		expect(calls).toEqual(['all', 'active']);
	});

	it('stop() is idempotent (calling stop multiple times does not throw)', () => {
		window.location.hash = '#/';
		const router = createRouter({ '/': () => undefined });

		router.start();
		expect(() => {
			router.stop();
			router.stop();
			router.stop();
		}).not.toThrow();
	});

	it('programmatic navigation keeps the signal store in sync via createRouterSignalSync', () => {
		const [filter, setFilter] = createSignal('all');
		window.location.hash = '#/';

		const router = createRouterSignalSync({
			set: setFilter,
			map: { '/': 'all', '/active': 'active', '/completed': 'completed' },
		});
		router.start();
		expect(filter()).toBe('all');

		assignHashAndEmitHashchange('#/active');
		expect(filter()).toBe('active');

		assignHashAndEmitHashchange('#/completed');
		expect(filter()).toBe('completed');

		assignHashAndEmitHashchange('#/');
		expect(filter()).toBe('all');

		router.stop();
	});
});
