import { beforeEach, describe, expect, it } from 'vitest';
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
