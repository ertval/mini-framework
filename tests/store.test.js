import { describe, expect, it, vi } from 'vitest';
import {
	_setCurrentEffect,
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
});
