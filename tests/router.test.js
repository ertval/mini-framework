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
});
