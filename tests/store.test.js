import { describe, expect, it, vi } from 'vitest';
import { _setCurrentEffect, createSignal } from '../src/framework/store.js';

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
});
