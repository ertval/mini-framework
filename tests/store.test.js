import { describe, expect, it, vi } from 'vitest';
import {
	_setCurrentEffect,
	batch,
	createEffect,
	createSignal,
	createStore,
} from '../src/framework/store.js';

describe('store.js', () => {
	describe('createSignal (A04)', () => {
		it('returns a [getter, setter] tuple', () => {
			const signal = createSignal(0);
			expect(signal).toHaveLength(2);
			expect(typeof signal[0]).toBe('function');
			expect(typeof signal[1]).toBe('function');
		});

		it('getter returns the initial value', () => {
			const [count] = createSignal(42);
			expect(count()).toBe(42);
		});

		it('setter updates the value', () => {
			const [count, setCount] = createSignal(0);
			setCount(5);
			expect(count()).toBe(5);
		});

		it('setter accepts a function receiving the current value', () => {
			const [count, setCount] = createSignal(3);
			setCount((prev) => prev * 2);
			expect(count()).toBe(6);
		});

		it('notifies subscribed effects when value changes', () => {
			const [count, setCount] = createSignal(0);
			const effect = vi.fn();

			_setCurrentEffect(effect);
			count(); // registers effect as subscriber
			_setCurrentEffect(null);

			setCount(1);
			expect(effect).toHaveBeenCalledTimes(1);
		});

		it('does not register a subscriber when no effect is active', () => {
			const [count, setCount] = createSignal(0);
			const effect = vi.fn();

			count(); // no active effect — should not subscribe

			setCount(99);
			expect(effect).not.toHaveBeenCalled();
		});

		it('notifies multiple subscribers independently', () => {
			const [count, setCount] = createSignal(0);
			const a = vi.fn();
			const b = vi.fn();

			_setCurrentEffect(a);
			count();
			_setCurrentEffect(b);
			count();
			_setCurrentEffect(null);

			setCount(1);
			expect(a).toHaveBeenCalledTimes(1);
			expect(b).toHaveBeenCalledTimes(1);
		});

		it('does not duplicate a subscriber registered twice', () => {
			const [count, setCount] = createSignal(0);
			const effect = vi.fn();

			_setCurrentEffect(effect);
			count();
			count(); // second read — Set deduplication should apply
			_setCurrentEffect(null);

			setCount(1);
			expect(effect).toHaveBeenCalledTimes(1);
		});
	});

	describe('createEffect (A05)', () => {
		it('runs the effect immediately on creation', () => {
			const fn = vi.fn();
			createEffect(fn);
			expect(fn).toHaveBeenCalledTimes(1);
		});

		it('re-runs when a dependency signal changes', () => {
			const [count, setCount] = createSignal(0);
			const fn = vi.fn(() => count());

			createEffect(fn);
			expect(fn).toHaveBeenCalledTimes(1);

			setCount(1);
			expect(fn).toHaveBeenCalledTimes(2);
		});

		it('does not re-run for signals it did not read', () => {
			const [a, _setA] = createSignal(0);
			const [_b, setB] = createSignal(0);
			const fn = vi.fn(() => a());

			createEffect(fn);
			setB(99);
			expect(fn).toHaveBeenCalledTimes(1);
		});

		it('tracks nested effects independently', () => {
			const [outer, _setOuter] = createSignal(0);
			const [inner, setInner] = createSignal(0);
			const outerFn = vi.fn();
			const innerFn = vi.fn(() => inner());

			createEffect(() => {
				outer();
				outerFn();
				createEffect(innerFn);
			});

			setInner(1);
			expect(innerFn).toHaveBeenCalledTimes(2);
			expect(outerFn).toHaveBeenCalledTimes(1);
		});

		it('clears stale subscriptions on re-run (dynamic dependencies)', () => {
			const [flag, setFlag] = createSignal(true);
			const [a, setA] = createSignal(0);
			const [b, setB] = createSignal(0);
			const fn = vi.fn();

			createEffect(() => {
				fn();
				if (flag()) {
					a();
				} else {
					b();
				}
			});

			expect(fn).toHaveBeenCalledTimes(1);
			setFlag(false); // effect now only depends on b
			expect(fn).toHaveBeenCalledTimes(2);
			setA(99); // stale — should NOT re-run
			expect(fn).toHaveBeenCalledTimes(2);
			setB(1); // active — should re-run
			expect(fn).toHaveBeenCalledTimes(3);
		});

		it('returned cleanup stops the effect from re-running', () => {
			const [count, setCount] = createSignal(0);
			const fn = vi.fn(() => count());

			const stop = createEffect(fn);
			expect(fn).toHaveBeenCalledTimes(1);

			stop();
			setCount(1);
			expect(fn).toHaveBeenCalledTimes(1);
		});

		it('cleanup unsubscribes from all signals', () => {
			const [a, setA] = createSignal(0);
			const [b, setB] = createSignal(0);
			const fn = vi.fn(() => {
				a();
				b();
			});

			const stop = createEffect(fn);
			stop();
			setA(1);
			setB(1);
			expect(fn).toHaveBeenCalledTimes(1);
		});

		it('queues one rerun when notified during execution (conditional write converges)', () => {
			const [count, setCount] = createSignal(0);
			const values = [];

			createEffect(() => {
				const v = count();
				values.push(v);
				if (v < 2) setCount(v + 1);
			});

			expect(values).toEqual([0, 1, 2]);
		});

		it('converges when a conditional write eventually stops (no infinite loop)', () => {
			const [count, setCount] = createSignal(0);
			expect(() => {
				createEffect(() => {
					if (count() < 5) setCount(count() + 1);
				});
			}).not.toThrow();
		});

		it('restores outer effect context after inner effect runs', () => {
			const [sig, setSig] = createSignal(0);
			const log = [];

			createEffect(() => {
				sig();
				log.push('outer');
				createEffect(() => {
					log.push('inner');
				});
			});

			setSig(1);
			expect(log).toEqual(['outer', 'inner', 'outer', 'inner']);
		});
	});

	describe('createStore (A06)', () => {
		it('exposes a getter for each initial key', () => {
			const store = createStore({ todos: [], filter: 'all' });
			expect(store.todos()).toEqual([]);
			expect(store.filter()).toBe('all');
		});

		it('exposes a camelCase setter for each initial key', () => {
			const store = createStore({ todos: [], filter: 'all' });
			expect(typeof store.setTodos).toBe('function');
			expect(typeof store.setFilter).toBe('function');
		});

		it('setter updates the getter value', () => {
			const store = createStore({ filter: 'all' });
			store.setFilter('active');
			expect(store.filter()).toBe('active');
		});

		it('setter accepts a function receiving the current value', () => {
			const store = createStore({ count: 1 });
			store.setCount((prev) => prev * 10);
			expect(store.count()).toBe(10);
		});

		it('signals are independent — updating one does not notify the other', () => {
			const store = createStore({ todos: [], filter: 'all' });
			const fn = vi.fn(() => store.filter());
			createEffect(fn);
			expect(fn).toHaveBeenCalledTimes(1);
			store.setTodos([{ id: 1 }]);
			expect(fn).toHaveBeenCalledTimes(1);
		});

		it('throws if initial is not a plain object', () => {
			expect(() => createStore(null)).toThrow(TypeError);
			expect(() => createStore(undefined)).toThrow(TypeError);
			expect(() => createStore('string')).toThrow(TypeError);
			expect(() => createStore([])).toThrow(TypeError);
			expect(() => createStore(new Map())).toThrow(TypeError);
			expect(() => createStore(Object.create(null))).toThrow(TypeError);
		});

		it('throws if a key is an empty string', () => {
			expect(() => createStore({ '': 0 })).toThrow(TypeError);
		});

		it('throws if a key collides with a generated setter name', () => {
			expect(() => createStore({ filter: 'all', setFilter: 'bad' })).toThrow(TypeError);
		});

		it('works with createEffect — effect re-runs when store value changes', () => {
			const store = createStore({ filter: 'all' });
			const values = [];
			createEffect(() => values.push(store.filter()));
			store.setFilter('active');
			store.setFilter('completed');
			expect(values).toEqual(['all', 'active', 'completed']);
		});
	});

	describe('batch (B08)', () => {
		async function flushMicrotasks() {
			await Promise.resolve();
		}

		it('returns the callback result', () => {
			expect(batch(() => 42)).toBe(42);
		});

		it('does not defer notifications outside batch()', async () => {
			const [count, setCount] = createSignal(0);
			const fn = vi.fn(() => count());
			createEffect(fn);
			fn.mockClear();

			setCount(1);
			expect(fn).toHaveBeenCalledTimes(1);
			await flushMicrotasks();
			expect(fn).toHaveBeenCalledTimes(1);
		});

		it('updates signal values synchronously inside batch()', () => {
			const [count, setCount] = createSignal(0);
			batch(() => {
				setCount(1);
				setCount(2);
				expect(count()).toBe(2);
			});
		});

		it('defers effect notifications until the microtask flush', async () => {
			const [count, setCount] = createSignal(0);
			const fn = vi.fn(() => count());
			createEffect(fn);
			fn.mockClear();

			batch(() => {
				setCount(1);
				setCount(2);
				setCount(3);
			});

			expect(fn).not.toHaveBeenCalled();
			expect(count()).toBe(3);

			await flushMicrotasks();
			expect(fn).toHaveBeenCalledTimes(1);
			expect(count()).toBe(3);
		});

		it('coalesces multiple signal updates into one effect run per subscriber', async () => {
			const [a, setA] = createSignal(0);
			const [b, setB] = createSignal(0);
			const fn = vi.fn(() => a() + b());
			createEffect(fn);
			fn.mockClear();

			batch(() => {
				setA(1);
				setB(2);
				setA(3);
				setB(4);
			});

			await flushMicrotasks();
			expect(fn).toHaveBeenCalledTimes(1);
			expect(fn).toHaveReturnedWith(7);
		});

		it('runs independent effects once each after a batched commit', async () => {
			const [a, setA] = createSignal(0);
			const [b, setB] = createSignal(0);
			const effectA = vi.fn(() => a());
			const effectB = vi.fn(() => b());
			createEffect(effectA);
			createEffect(effectB);
			effectA.mockClear();
			effectB.mockClear();

			batch(() => {
				setA(1);
				setB(2);
			});

			await flushMicrotasks();
			expect(effectA).toHaveBeenCalledTimes(1);
			expect(effectB).toHaveBeenCalledTimes(1);
		});

		it('merges nested batch() calls into a single microtask flush', async () => {
			const [count, setCount] = createSignal(0);
			const fn = vi.fn(() => count());
			createEffect(fn);
			fn.mockClear();

			batch(() => {
				setCount(1);
				batch(() => {
					setCount(2);
				});
				setCount(3);
			});

			await flushMicrotasks();
			expect(fn).toHaveBeenCalledTimes(1);
			expect(count()).toBe(3);
		});

		it('batches createStore setter notifications', async () => {
			const store = createStore({ filter: 'all', todos: [] });
			const values = [];
			createEffect(() => values.push(`${store.filter()}:${store.todos().length}`));
			values.length = 0;

			batch(() => {
				store.setFilter('active');
				store.setTodos([{ id: 1 }]);
				store.setFilter('completed');
			});

			expect(values).toEqual([]);
			await flushMicrotasks();
			expect(values).toEqual(['completed:1']);
		});

		it('coalesces batched DOM binding updates into one commit phase', async () => {
			const { createElement } = await import('../src/framework/dom.js');
			const [label, setLabel] = createSignal('a');
			const [count, setCount] = createSignal(0);
			const span = createElement('span', {}, () => `${label()}:${count()}`);

			batch(() => {
				setLabel('b');
				setCount(1);
				setCount(2);
			});

			expect(span.textContent).toBe('a:0');
			await flushMicrotasks();
			expect(span.textContent).toBe('b:2');
		});
	});

	describe('batch error isolation (A11)', () => {
		/**
		 * Yields one microtask tick so a scheduled batch flush can run.
		 * @returns {Promise<void>}
		 */
		async function flushMicrotasks() {
			await Promise.resolve();
		}

		/**
		 * Captures the microtask callback `batch()` schedules, so the flush can be
		 * invoked synchronously and its re-thrown error can be asserted on directly.
		 *
		 * `restore()` drains a callback the test never flushed, because the module
		 * keeps a "flush already scheduled" guard that a skipped flush would leave
		 * latched for every later test in this file. The drained error is returned
		 * rather than thrown so an already-failing test does not report it twice.
		 *
		 * @returns {{ flush: () => void, restore: () => unknown }}
		 */
		function captureBatchFlush() {
			const pending = [];
			let flushed = false;
			const spy = vi
				.spyOn(globalThis, 'queueMicrotask')
				.mockImplementation((callback) => pending.push(callback));
			return {
				flush: () => {
					flushed = true;
					return pending[0]();
				},
				restore: () => {
					spy.mockRestore();
					if (flushed || pending.length === 0) {
						return null;
					}
					flushed = true;
					try {
						pending[0]();
						return null;
					} catch (error) {
						return error;
					}
				},
			};
		}

		it('runs every queued effect even when one of them throws', () => {
			const [count, setCount] = createSignal(0);
			const order = [];
			let shouldThrow = false;

			createEffect(() => {
				count();
				order.push('A');
				if (shouldThrow) {
					throw new Error('A failed');
				}
			});
			createEffect(() => {
				count();
				order.push('B');
			});
			createEffect(() => {
				count();
				order.push('C');
			});
			order.length = 0; // drop the initial createEffect run

			shouldThrow = true;
			const { flush, restore } = captureBatchFlush();
			batch(() => setCount(1));

			// Nothing ran during the batch itself.
			expect(order).toEqual([]);

			// The first error surfaces only after the queue is fully drained.
			expect(() => flush()).toThrow('A failed');
			expect(order).toEqual(['A', 'B', 'C']);
			restore();
		});

		it('reports the first error when several effects throw', () => {
			const [count, setCount] = createSignal(0);
			const order = [];
			let shouldThrow = false;

			createEffect(() => {
				count();
				order.push('A');
				if (shouldThrow) {
					throw new Error('first failure');
				}
			});
			createEffect(() => {
				count();
				order.push('B');
				if (shouldThrow) {
					throw new Error('second failure');
				}
			});
			order.length = 0; // drop the initial createEffect runs

			shouldThrow = true;
			const { flush, restore } = captureBatchFlush();
			batch(() => setCount(1));

			expect(() => flush()).toThrow('first failure');
			expect(order).toEqual(['A', 'B']);
			restore();
		});

		it('keeps a healthy queue working after an earlier batch threw', async () => {
			const [boom, setBoom] = createSignal(0);
			const [count, setCount] = createSignal(0);
			let armed = false;
			const survivor = vi.fn(() => count());
			createEffect(survivor);
			createEffect(() => {
				boom();
				if (armed) {
					throw new Error('always broken');
				}
			});
			survivor.mockClear();
			armed = true;

			const { flush, restore } = captureBatchFlush();
			batch(() => setBoom(1));
			expect(() => flush()).toThrow('always broken');
			restore();

			// A later, non-batched write still reaches the healthy subscriber.
			setCount(1);
			await flushMicrotasks();
			expect(survivor).toHaveBeenCalledTimes(1);
		});

		it('dispose() before the pending batch flush prevents the queued effect from running', async () => {
			const { createElement, dispose } = await import('../src/framework/dom.js');
			const [count, setCount] = createSignal(0);
			const el = createElement('span', {}, () => `${count()}`);

			batch(() => setCount(1));
			expect(el.textContent).toBe('0');

			dispose(el);
			await flushMicrotasks();

			expect(el.textContent).toBe('0');
		});

		it('the same effect does run when it was not disposed before the flush', async () => {
			const { createElement } = await import('../src/framework/dom.js');
			const [count, setCount] = createSignal(0);
			const el = createElement('span', {}, () => `${count()}`);

			batch(() => setCount(1));
			await flushMicrotasks();

			expect(el.textContent).toBe('1');
		});
	});
});
