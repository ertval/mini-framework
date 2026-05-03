import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/framework/app.js';
import { createElement, getElementEffects, mount, registerEffect } from '../src/framework/dom.js';
import { createEffect, createSignal } from '../src/framework/store.js';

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

	describe('reactive bindings (A07)', () => {
		it('reactive child updates text content when signal changes', () => {
			const [count, setCount] = createSignal(0);
			const el = createElement('span', {}, () => `Count: ${count()}`);
			container.appendChild(el);

			expect(el.textContent).toBe('Count: 0');
			setCount(1);
			expect(el.textContent).toBe('Count: 1');
		});

		it('reactive child handles null/false/undefined as empty string', () => {
			const [val, setVal] = createSignal(null);
			const el = createElement('span', {}, () => val());
			container.appendChild(el);

			expect(el.textContent).toBe('');
			setVal(false);
			expect(el.textContent).toBe('');
			setVal('hello');
			expect(el.textContent).toBe('hello');
		});

		it('reactive attribute updates when signal changes', () => {
			const [active, setActive] = createSignal(false);
			const el = createElement('div', {
				className: () => (active() ? 'active' : ''),
			});
			container.appendChild(el);

			expect(el.className).toBe('');
			setActive(true);
			expect(el.className).toBe('active');
		});

		it('reactive attribute updates a plain attribute', () => {
			const [label, setLabel] = createSignal('hello');
			const el = createElement('input', { placeholder: () => label() });
			container.appendChild(el);

			expect(el.getAttribute('placeholder')).toBe('hello');
			setLabel('world');
			expect(el.getAttribute('placeholder')).toBe('world');
		});

		it('multiple reactive bindings on the same element are independent', () => {
			const [text, setText] = createSignal('a');
			const [cls, setCls] = createSignal('x');
			const el = createElement('div', { className: () => cls() }, () => text());
			container.appendChild(el);

			expect(el.textContent).toBe('a');
			expect(el.className).toBe('x');

			setText('b');
			expect(el.textContent).toBe('b');
			expect(el.className).toBe('x');

			setCls('y');
			expect(el.className).toBe('y');
			expect(el.textContent).toBe('b');
		});

		it('static attrs and children still work alongside reactive ones', () => {
			const [count, setCount] = createSignal(0);
			const el = createElement(
				'div',
				{ id: 'app', className: () => (count() > 0 ? 'positive' : '') },
				'static',
			);
			container.appendChild(el);

			expect(el.id).toBe('app');
			expect(el.textContent).toBe('static');
			expect(el.className).toBe('');
			setCount(1);
			expect(el.className).toBe('positive');
			expect(el.id).toBe('app');
		});

		it('on* handlers are not treated as reactive attrs', () => {
			const handler = vi.fn();
			const el = createElement('button', { onClick: handler });
			el.click();
			expect(handler).toHaveBeenCalledTimes(1);
		});

		it('reactive className returning null/false/undefined renders as empty string', () => {
			const [val, setVal] = createSignal(null);
			const el = createElement('div', { className: () => val() });
			container.appendChild(el);

			expect(el.className).toBe('');
			setVal(false);
			expect(el.className).toBe('');
			setVal('active');
			expect(el.className).toBe('active');
			setVal(undefined);
			expect(el.className).toBe('');
		});

		it('reactive boolean attribute is removed when value is false/null', () => {
			const [disabled, setDisabled] = createSignal(false);
			const el = createElement('button', { disabled: () => disabled() });
			container.appendChild(el);

			expect(el.hasAttribute('disabled')).toBe(false);
			setDisabled(true);
			expect(el.hasAttribute('disabled')).toBe(true);
			setDisabled(false);
			expect(el.hasAttribute('disabled')).toBe(false);
			setDisabled(null);
			expect(el.hasAttribute('disabled')).toBe(false);
		});

		it('reactive style replaces all properties on each update — no accumulation', () => {
			const [theme, setTheme] = createSignal({ color: 'red', fontSize: '12px' });
			const el = createElement('div', { style: () => theme() });
			container.appendChild(el);

			expect(el.style.color).toBe('red');
			expect(el.style.fontSize).toBe('12px');

			setTheme({ color: 'blue' });
			expect(el.style.color).toBe('blue');
			expect(el.style.fontSize).toBe('');
		});

		it('reactive bindings register stop functions accessible via getElementEffects', () => {
			const [count, _setCount] = createSignal(0);
			const el = createElement('div', { className: () => (count() > 0 ? 'pos' : '') }, () =>
				count(),
			);

			const stops = getElementEffects(el);
			expect(stops).toHaveLength(2); // one for className attr, one for child
			expect(stops.every((fn) => typeof fn === 'function')).toBe(true);
		});

		it('signal update after element removal does not throw', () => {
			const [count, setCount] = createSignal(0);
			const el = createElement('span', {}, () => `Count: ${count()}`);
			container.appendChild(el);

			expect(el.textContent).toBe('Count: 0');
			container.removeChild(el);

			// Effects still run until A08 wires teardown via getElementEffects — must not throw
			expect(() => setCount(1)).not.toThrow();
		});
	});

	describe('registerEffect', () => {
		it('registered stop is returned by getElementEffects', () => {
			const el = document.createElement('div');
			const stop = vi.fn();
			registerEffect(el, stop);
			expect(getElementEffects(el)).toContain(stop);
		});

		it('multiple stops can be registered on the same element', () => {
			const el = document.createElement('div');
			const stop1 = vi.fn();
			const stop2 = vi.fn();
			registerEffect(el, stop1);
			registerEffect(el, stop2);
			const effects = getElementEffects(el);
			expect(effects).toContain(stop1);
			expect(effects).toContain(stop2);
			expect(effects).toHaveLength(2);
		});

		it('does not interfere with effects registered by createElement on the same element', () => {
			const [val, _setVal] = createSignal(0);
			const el = createElement('div', { className: () => (val() ? 'on' : '') });
			const stop = vi.fn();
			registerEffect(el, stop);
			const effects = getElementEffects(el);
			expect(effects).toHaveLength(2); // one from reactive className, one manual
			expect(effects).toContain(stop);
		});

		it('stop registered via registerEffect is called by createApp.unmount()', () => {
			const [val, setVal] = createSignal(0);
			const inner = document.createElement('div');
			let effectRunCount = 0;
			const stop = createEffect(() => {
				val(); // subscribe
				effectRunCount += 1;
			});
			registerEffect(inner, stop);

			const container = document.createElement('div');
			const app = createApp({ root: () => inner, container });

			effectRunCount = 0; // reset after initial run
			setVal(1);
			expect(effectRunCount).toBe(1); // effect is still live

			app.unmount();
			effectRunCount = 0;
			setVal(2);
			expect(effectRunCount).toBe(0); // effect was stopped on unmount
		});

		it('throws TypeError if element is not a DOM Element', () => {
			expect(() => registerEffect(null, () => undefined)).toThrow(TypeError);
			expect(() => registerEffect('div', () => undefined)).toThrow(TypeError);
			expect(() => registerEffect({}, () => undefined)).toThrow(TypeError);
		});

		it('throws TypeError if stop is not a function', () => {
			const el = document.createElement('div');
			expect(() => registerEffect(el, null)).toThrow(TypeError);
			expect(() => registerEffect(el, 'stop')).toThrow(TypeError);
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
