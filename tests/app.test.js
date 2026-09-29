import { beforeEach, describe, expect, it } from 'vitest';
import { createApp, createElement } from '../src/framework/index.js';
import { createSignal } from '../src/framework/store.js';
import { App } from '../src/todoapp/App.js';
import { MainSection } from '../src/todoapp/components/MainSection.js';
import { FILTERS, resetTodoIdsForTest, todoStore } from '../src/todoapp/store.js';

/**
 * Finds the first descendant with the requested class without using CSS selectors.
 *
 * The Happy DOM version in this project has selector-parser issues for some
 * dashed class names, so app-level tests use manual traversal.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching element, or null when no match exists.
 */
function findByClassName(root, className) {
	if (root.classList?.contains(className)) {
		return root;
	}

	for (const child of root.children) {
		const match = findByClassName(child, className);
		if (match !== null) {
			return match;
		}
	}

	return null;
}

describe('app.js (createApp)', () => {
	let container;

	beforeEach(() => {
		container = document.createElement('div');
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	describe('mounting', () => {
		it('appends the root element into the container', () => {
			createApp({ root: () => createElement('section'), container });
			expect(container.children).toHaveLength(1);
			expect(container.children[0].tagName).toBe('SECTION');
		});

		it('returns an object with an unmount function', () => {
			const app = createApp({ root: () => createElement('div'), container });
			expect(typeof app.unmount).toBe('function');
		});

		it('framework calls root() — user does not mount manually', () => {
			let called = false;
			createApp({
				root: () => {
					called = true;
					return createElement('div');
				},
				container,
			});
			expect(called).toBe(true);
		});
	});

	describe('unmount', () => {
		it('removes the root element from the container', () => {
			const app = createApp({ root: () => createElement('div'), container });
			expect(container.children).toHaveLength(1);
			app.unmount();
			expect(container.children).toHaveLength(0);
		});

		it('stops reactive effects on the root element', () => {
			const [count, setCount] = createSignal(0);
			const app = createApp({
				root: () => createElement('span', { className: () => `c-${count()}` }),
				container,
			});
			const rootEl = container.firstElementChild;
			expect(rootEl.className).toBe('c-0');

			app.unmount();
			setCount(1);
			// Effect stopped — detached element not updated
			expect(rootEl.className).toBe('c-0');
		});

		it('stops reactive effects on descendant elements', () => {
			const [count, setCount] = createSignal(0);
			let span;
			const app = createApp({
				root: () => {
					span = createElement('span', { className: () => `c-${count()}` });
					return createElement('div', {}, span);
				},
				container,
			});
			expect(span.className).toBe('c-0');

			app.unmount();
			setCount(1);
			expect(span.className).toBe('c-0');
		});

		it('stops reactive text child effects on unmount', () => {
			const [count, setCount] = createSignal(0);
			const app = createApp({
				root: () => createElement('span', {}, () => `${count()}`),
				container,
			});
			const rootEl = container.firstElementChild;
			expect(rootEl.textContent).toBe('0');

			app.unmount();
			setCount(1);
			expect(rootEl.textContent).toBe('0');
		});

		it('stops effects on deeply nested descendants (grandchild)', () => {
			const [count, setCount] = createSignal(0);
			let grandchild;
			const app = createApp({
				root: () => {
					grandchild = createElement('em', { className: () => `g-${count()}` });
					return createElement('div', {}, createElement('span', {}, grandchild));
				},
				container,
			});
			expect(grandchild.className).toBe('g-0');

			app.unmount();
			setCount(1);
			expect(grandchild.className).toBe('g-0');
		});

		it('stops all effects when an element has multiple reactive bindings', () => {
			const [count, setCount] = createSignal(0);
			const app = createApp({
				root: () => createElement('div', { className: () => `c-${count()}` }, () => `${count()}`),
				container,
			});
			const rootEl = container.firstElementChild;
			expect(rootEl.className).toBe('c-0');
			expect(rootEl.textContent).toBe('0');

			app.unmount();
			setCount(1);
			// Both the attr effect and the child effect must be stopped
			expect(rootEl.className).toBe('c-0');
			expect(rootEl.textContent).toBe('0');
		});

		it('is idempotent — second call does not throw or double-remove', () => {
			const app = createApp({ root: () => createElement('div'), container });
			app.unmount();
			expect(() => app.unmount()).not.toThrow();
			expect(container.children).toHaveLength(0);
		});

		it('stops TodoMVC MainSection list effect after unmount', () => {
			const app = createApp({ root: MainSection, container });
			const todoList = findByClassName(container, 'todo-list');

			todoStore.setTodos([{ id: 1, text: 'Before unmount', completed: false }]);

			expect(todoList.children).toHaveLength(1);
			expect(todoList.children[0].getElementsByTagName('label')[0]?.textContent).toBe(
				'Before unmount',
			);

			app.unmount();
			todoStore.setTodos([
				{ id: 1, text: 'Changed after unmount', completed: true },
				{ id: 2, text: 'Added after unmount', completed: false },
			]);

			// The detached list stays unchanged because MainSection registered its direct effect for cleanup.
			expect(todoList.children).toHaveLength(1);
			expect(todoList.children[0].getElementsByTagName('label')[0]?.textContent).toBe(
				'Before unmount',
			);
			expect(todoList.children[0].hasAttribute('class')).toBe(false);
		});
	});

	describe('DocumentFragment roots (A11)', () => {
		it('accepts a DocumentFragment root and mounts its children as siblings', () => {
			const app = createApp({
				root: () => {
					const fragment = document.createDocumentFragment();
					fragment.appendChild(createElement('section', { className: 'todoapp' }));
					fragment.appendChild(createElement('footer', { className: 'info' }));
					return fragment;
				},
				container,
			});

			expect(typeof app.unmount).toBe('function');
			expect(container.children).toHaveLength(2);
			expect(container.children[0].className).toBe('todoapp');
			expect(container.children[1].className).toBe('info');
		});

		it('unmount() stops all effects under a DocumentFragment root', () => {
			const [count, setCount] = createSignal(0);
			let section;
			let info;
			const app = createApp({
				root: () => {
					const fragment = document.createDocumentFragment();
					section = createElement(
						'section',
						{ className: () => `s-${count()}` },
						() => `c-${count()}`,
					);
					info = createElement('footer', { className: () => `i-${count()}` });
					fragment.appendChild(section);
					fragment.appendChild(info);
					return fragment;
				},
				container,
			});

			expect(section.className).toBe('s-0');
			expect(section.textContent).toBe('c-0');
			expect(info.className).toBe('i-0');

			app.unmount();
			setCount(1);

			expect(container.children).toHaveLength(0);
			expect(section.className).toBe('s-0');
			expect(section.textContent).toBe('c-0');
			expect(info.className).toBe('i-0');
		});

		it('mounts the real TodoMVC App() fragment and tears its list effect down on unmount', () => {
			const app = createApp({ root: App, container });

			expect(container.children).toHaveLength(2);
			expect(container.children[0].className).toBe('todoapp');
			expect(container.children[1].className).toBe('info');

			const todoList = findByClassName(container, 'todo-list');
			todoStore.setTodos([{ id: 1, text: 'Before unmount', completed: false }]);
			expect(todoList.children).toHaveLength(1);

			app.unmount();
			todoStore.setTodos([{ id: 1, text: 'After unmount', completed: true }]);

			expect(container.children).toHaveLength(0);
			expect(todoList.children).toHaveLength(1);
			expect(todoList.children[0].getElementsByTagName('label')[0]?.textContent).toBe(
				'Before unmount',
			);
		});
	});

	describe('input validation', () => {
		it('throws TypeError when options is null or not an object', () => {
			expect(() => createApp(null)).toThrow(TypeError);
			expect(() => createApp(undefined)).toThrow(TypeError);
			expect(() => createApp('div')).toThrow(TypeError);
		});

		it('throws TypeError when root is not a function', () => {
			expect(() => createApp({ root: null, container })).toThrow(TypeError);
			expect(() => createApp({ root: 'div', container })).toThrow(TypeError);
		});

		it('throws TypeError when container is not a DOM Element', () => {
			expect(() => createApp({ root: () => createElement('div'), container: null })).toThrow(
				TypeError,
			);
			expect(() => createApp({ root: () => createElement('div'), container: document })).toThrow(
				TypeError,
			);
		});

		it('throws TypeError when root() does not return a DOM Node', () => {
			expect(() => createApp({ root: () => 'not an element', container })).toThrow(TypeError);
			expect(() => createApp({ root: () => null, container })).toThrow(TypeError);
		});
	});
});
