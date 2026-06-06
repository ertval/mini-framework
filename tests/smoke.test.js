import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createElement } from '../src/framework/index.js';
import { createSignal } from '../src/framework/store.js';

const innerHTMLDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');

afterEach(() => {
	if (innerHTMLDescriptor !== undefined) {
		Object.defineProperty(Element.prototype, 'innerHTML', innerHTMLDescriptor);
	}
	vi.restoreAllMocks();
});

describe('smoke test', () => {
	it('keeps render path off innerHTML and updates through signals', () => {
		const setInnerHTML = vi.fn(() => {
			throw new Error('innerHTML write detected');
		});

		Object.defineProperty(Element.prototype, 'innerHTML', {
			...innerHTMLDescriptor,
			configurable: true,
			set: setInnerHTML,
		});

		const container = document.createElement('div');
		const [count, setCount] = createSignal(0);

		const app = createApp({
			root: () =>
				createElement(
					'section',
					{ className: () => `count-${count()}` },
					createElement('span', {}, () => `Count: ${count()}`),
				),
			container,
		});

		const root = container.firstElementChild;
		expect(root?.className).toBe('count-0');
		expect(root?.textContent).toBe('Count: 0');

		setCount(1);

		expect(setInnerHTML).not.toHaveBeenCalled();
		expect(root?.className).toBe('count-1');
		expect(root?.textContent).toBe('Count: 1');

		app.unmount();
	});
});
