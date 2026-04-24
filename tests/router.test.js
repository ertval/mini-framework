import { afterEach, describe, expect, it } from 'vitest';
import { createRouter } from '../src/framework/router.js';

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
		window.location.hash = '';
		const calls = [];
		const router = createRouter({
			'/': () => {
				calls.push('all');
			},
		});
		router.start();
		router.stop();
		expect(calls).toEqual(['all']);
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
});
