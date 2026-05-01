import { describe, expect, it, vi } from 'vitest';
import { createElement } from '../src/framework/dom.js';
import { EventBus } from '../src/framework/events.js';

describe('events.js (EventBus)', () => {
	it('emit is a safe no-op when no handlers exist', () => {
		expect(() => {
			EventBus.emit('unknown-event', { any: 'payload' });
		}).not.toThrow();
	});

	it('off is a safe no-op when event/handler do not exist', () => {
		const handler = () => undefined;
		expect(() => {
			EventBus.off('missing-event', handler);
		}).not.toThrow();
	});

	it('emit calls subscribed handlers with the payload', () => {
		const event = 'test:payload';
		const payload = { ok: true };
		let received;

		const handler = (data) => {
			received = data;
		};

		EventBus.on(event, handler);
		EventBus.emit(event, payload);
		EventBus.off(event, handler);

		expect(received).toBe(payload);
	});

	it('calls all handlers registered for the same event', () => {
		const event = 'test:multi';
		const payload = { n: 1 };
		const received = [];

		const h1 = (data) => received.push(['h1', data]);
		const h2 = (data) => received.push(['h2', data]);

		EventBus.on(event, h1);
		EventBus.on(event, h2);
		EventBus.emit(event, payload);
		EventBus.off(event, h1);
		EventBus.off(event, h2);

		expect(received).toEqual([
			['h1', payload],
			['h2', payload],
		]);
	});

	it('off removes a handler so it no longer fires', () => {
		const event = 'test:off';
		let calls = 0;
		const handler = () => {
			calls += 1;
		};

		EventBus.on(event, handler);
		EventBus.emit(event);
		EventBus.off(event, handler);
		EventBus.emit(event);

		expect(calls).toBe(1);
	});

	it('dedupes the same handler when registered twice (Set semantics)', () => {
		const event = 'test:dedupe';
		let calls = 0;
		const handler = () => {
			calls += 1;
		};

		EventBus.on(event, handler);
		EventBus.on(event, handler);
		EventBus.emit(event);
		EventBus.off(event, handler);

		expect(calls).toBe(1);
	});

	it('is safe if a handler unsubscribes itself during emit', () => {
		const event = 'test:reentrant-off';
		const order = [];

		const h1 = () => {
			order.push('h1');
			EventBus.off(event, h1);
		};
		const h2 = () => {
			order.push('h2');
		};

		EventBus.on(event, h1);
		EventBus.on(event, h2);
		EventBus.emit(event);
		EventBus.off(event, h2);

		expect(order).toEqual(['h1', 'h2']);
	});
});

describe('declarative DOM event binding (createElement on*)', () => {
	it('binds handler with `this` set to the created element', () => {
		let receivedThis;
		let receivedType;
		const handlerCalls = vi.fn();

		function handler(e) {
			handlerCalls();
			receivedThis = this;
			receivedType = e.type;
		}

		const el = createElement('button', { onClick: handler }, 'Click');
		expect(handlerCalls).toHaveBeenCalledTimes(0);

		el.click();

		expect(handlerCalls).toHaveBeenCalledTimes(1);
		expect(receivedThis).toBe(el);
		expect(receivedType).toBe('click');
	});

	it('binds handler context correctly for non-click events', () => {
		let receivedThis;
		const handlerCalls = vi.fn();
		function handler() {
			handlerCalls();
			receivedThis = this;
		}

		const el = createElement('div', { onDblClick: handler });
		expect(handlerCalls).toHaveBeenCalledTimes(0);

		el.dispatchEvent(new Event('dblclick', { bubbles: true }));

		expect(handlerCalls).toHaveBeenCalledTimes(1);
		expect(receivedThis).toBe(el);
	});
});
