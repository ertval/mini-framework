import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement, mount } from '../src/framework/dom.js';

describe('dom.js', () => {
	let container;

	beforeEach(() => {
		container = document.createElement('div');
	});

	describe('createElement', () => {
		it('creates a DOM element from string tag', () => {
			const el = createElement('div');
			expect(el).toBeInstanceOf(HTMLDivElement);
		});

		it('applies attributes to element', () => {
			const el = createElement('input', { type: 'text', id: 'my-input' });
			expect(el.getAttribute('type')).toBe('text');
			expect(el.id).toBe('my-input');
		});

		it('handles className attribute', () => {
			const el = createElement('div', { className: 'foo bar' });
			expect(el.className).toBe('foo bar');
		});

		it('handles style object', () => {
			const el = createElement('div', { style: { color: 'red', fontSize: '14px' } });
			expect(el.style.color).toBe('red');
			expect(el.style.fontSize).toBe('14px');
		});

		it('adds event listeners for on* attributes', () => {
			let clicked = false;
			const el = createElement('button', {
				onClick: () => {
					clicked = true;
				},
			});
			el.click();
			expect(clicked).toBe(true);
		});

		it('binds HTML-style lowercase onclick to the click event', () => {
			const handler = vi.fn();
			const el = createElement('button', { onclick: handler });
			el.click();
			expect(handler).toHaveBeenCalledTimes(1);
			expect(el.getAttribute('onclick')).toBeNull();
		});

		it('maps camelCase on* props to lowercase DOM event types', () => {
			let key = '';
			const el = createElement('input', {
				onKeyDown: (e) => {
					key = e.key;
				},
			});
			el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
			expect(key).toBe('Enter');
		});

		it('maps onDblClick to the dblclick event type', () => {
			let count = 0;
			const el = createElement('div', {
				onDblClick: () => {
					count += 1;
				},
			});
			el.dispatchEvent(new Event('dblclick', { bubbles: true }));
			expect(count).toBe(1);
		});

		it('passes the native Event instance to the handler', () => {
			let received;
			const el = createElement('button', {
				onClick: (e) => {
					received = e;
				},
			});
			el.click();
			expect(received).toBeInstanceOf(Event);
			expect(received?.type).toBe('click');
		});

		it('does not set inline HTML on* attributes for function handlers (declarative binding)', () => {
			const el = createElement('button', {
				onClick: vi.fn(),
			});
			expect(el.getAttribute('onclick')).toBeNull();
			expect(el.getAttribute('onClick')).toBeNull();
		});

		it('ignores non-function on* props, warns in non-production, and does not set inline attributes', () => {
			const spy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			const el = createElement('button', {
				onClick: 'should not become inline handler',
			});
			expect(el.getAttribute('onclick')).toBeNull();
			expect(spy).toHaveBeenCalledWith(
				'[mini-framework] createElement: "onClick" expects a function listener; received string. No listener was attached.',
			);
			spy.mockRestore();
		});

		it('does not warn for null or undefined on* values', () => {
			const spy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			createElement('button', { onClick: null, onKeyDown: undefined });
			expect(spy).not.toHaveBeenCalled();
			spy.mockRestore();
		});

		it('treats bare `on` as a normal attribute, not declarative event binding', () => {
			const el = createElement('div', { on: 'value' });
			expect(el.getAttribute('on')).toBe('value');
		});

		it('appends Node children', () => {
			const child = document.createElement('span');
			const parent = createElement('div', {}, child);
			expect(parent.children).toHaveLength(1);
			expect(parent.children[0]).toBe(child);
		});

		it('converts string children to text nodes', () => {
			const el = createElement('div', {}, 'hello');
			expect(el.textContent).toBe('hello');
		});

		it('flattens nested array children', () => {
			const el = createElement('div', {}, ['a', ['b', 'c']]);
			expect(el.textContent).toBe('abc');
		});

		it('handles null, false, undefined children', () => {
			const el = createElement('div', {}, null, false, undefined, 'text');
			expect(el.textContent).toBe('text');
		});
	});

	describe('mount', () => {
		it('appends element to container', () => {
			const el = createElement('div');
			mount(el, container);
			expect(container.children).toHaveLength(1);
			expect(container.children[0]).toBe(el);
		});

		it('returns the mounted element', () => {
			const el = createElement('div');
			const result = mount(el, container);
			expect(result).toBe(el);
		});
	});
});
