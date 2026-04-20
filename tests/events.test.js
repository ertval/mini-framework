import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/framework/events.js';

describe('events.js (EventBus)', () => {
	it('emit is a safe no-op when no handlers exist', () => {
		expect(() => {
			EventBus.emit('unknown-event', { any: 'payload' });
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
});

