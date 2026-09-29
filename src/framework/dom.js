import { createEffect } from './store.js';

/**
 * Maps a declarative `on*` prop (e.g. `onClick`, `onkeydown`) to the DOM event type
 * used with `addEventListener` (e.g. `click`, `keydown`).
 * @param {string} key
 * @returns {string | null} Lowercase event type, or null if the key is not an `on*` pattern.
 */
function eventTypeFromOnProperty(key) {
	if (!key.startsWith('on') || key.length <= 2) {
		return null;
	}
	return key.slice(2).toLowerCase();
}

function setNonEventAttribute(element, key, value) {
	if (key === 'className') {
		element.className = value != null && value !== false ? String(value) : '';
	} else if (key === 'style' && typeof value === 'object' && value !== null) {
		element.style.cssText = '';
		Object.assign(element.style, value);
	} else if (value == null || value === false) {
		element.removeAttribute(key);
	} else {
		element.setAttribute(key, String(value));
	}
}

/**
 * Registry of reactive effect stop functions keyed by element.
 * A08 component lifecycle calls these during teardown to prevent stale effects on detached nodes.
 * @type {WeakMap<Element, Array<() => void>>}
 */
const _elementEffects = new WeakMap();

/**
 * Registers a reactive effect stop function against a DOM element so that
 * `createApp.unmount()` can clean it up when the component is torn down.
 *
 * Use this when calling `createEffect` outside of `createElement` — for example,
 * in a component setup function that creates a list-rendering or side-effect.
 * Pass the element whose lifecycle the effect is tied to, and the stop function
 * returned by `createEffect`.
 *
 * @param {Element} element
 * @param {() => void} stop - Stop function returned by `createEffect`.
 */
export function registerEffect(element, stop) {
	if (!(element instanceof Element)) {
		throw new TypeError('registerEffect: element must be a DOM Element');
	}
	if (typeof stop !== 'function') {
		throw new TypeError('registerEffect: stop must be a function');
	}
	let stops = _elementEffects.get(element);
	if (stops === undefined) {
		stops = [];
		_elementEffects.set(element, stops);
	}
	stops.push(stop);
}

/**
 * Returns all reactive effect stop functions registered on `element`.
 * Called by A08 lifecycle to stop effects when a component is unmounted.
 * @param {Element} element
 * @returns {Array<() => void>}
 */
export function getElementEffects(element) {
	return _elementEffects.get(element) ?? [];
}

/**
 * Collects `root` and every descendant node using an explicit stack (iterative DFS)
 * so a pathologically deep tree cannot overflow the call stack.
 *
 * `childNodes` is walked rather than `children` so text nodes and comment nodes
 * are visited too, and so a `DocumentFragment` root works the same as an element.
 *
 * @param {Node} root
 * @returns {Array<Node>} Every node in the subtree, root first.
 */
function collectSubtreeNodes(root) {
	const nodes = [];
	const stack = [root];
	while (stack.length > 0) {
		const node = stack.pop();
		nodes.push(node);
		for (const child of node.childNodes) {
			stack.push(child);
		}
	}
	return nodes;
}

/**
 * Tears down a DOM subtree: stops every reactive effect registered anywhere inside
 * it, drops the per-element effect registry, and detaches the node from its parent.
 *
 * A signal keeps a strong reference to the effect functions it notifies, and every
 * effect closure transitively captures the node it writes to. Removing a node with
 * `node.remove()` therefore leaks the node, its subtree, and its event listeners
 * forever, and each later signal write still performs DOM work for the dead node.
 * Calling `dispose` before (or instead of) detaching breaks that reference chain,
 * so subsequent signal writes are true no-ops.
 *
 * @param {Node} element - Root of the subtree to dispose. May be a `DocumentFragment`.
 * @returns {Node} The same node, now detached, so callers can chain teardown.
 * @throws {TypeError} When `element` is not a DOM `Node`.
 *
 * @example
 * const row = createElement('li', { className: () => (done() ? 'completed' : '') });
 * // ...later, replacing the row:
 * dispose(row);
 */
export function dispose(element) {
	if (!(element instanceof Node)) {
		throw new TypeError('dispose: element must be a DOM Node');
	}

	for (const node of collectSubtreeNodes(element)) {
		for (const stop of getElementEffects(node)) {
			stop();
		}
		_elementEffects.delete(node);
	}

	if (element.parentNode !== null) {
		element.parentNode.removeChild(element);
	}

	return element;
}

function applyReactiveChild(element, childFn) {
	const textNode = document.createTextNode('');
	const stop = createEffect(() => {
		const result = childFn();
		textNode.nodeValue =
			result !== null && result !== false && result !== undefined ? String(result) : '';
	});
	registerEffect(element, stop);
	element.appendChild(textNode);
}

function processChildren(element, children) {
	const flatChildren = children.flat(Infinity);
	for (const child of flatChildren) {
		if (typeof child === 'function') {
			applyReactiveChild(element, child);
		} else if (child instanceof Node) {
			element.appendChild(child);
		} else if (child !== null && child !== false && child !== undefined) {
			element.appendChild(document.createTextNode(String(child)));
		}
	}
}

export function createElement(tag, attrs = {}, ...children) {
	const element = typeof tag === 'string' ? document.createElement(tag) : tag();

	for (const [key, value] of Object.entries(attrs)) {
		const eventType = eventTypeFromOnProperty(key);
		if (eventType !== null) {
			if (typeof value === 'function') {
				element.addEventListener(eventType, value);
			} else if (value != null && !import.meta.env.PROD) {
				// biome-ignore lint/suspicious/noConsole: non-production diagnostic for invalid declarative `on*` props
				console.warn(
					`[mini-framework] createElement: "${key}" expects a function listener; received ${typeof value}. No listener was attached.`,
				);
			}
			continue;
		}
		if (typeof value === 'function') {
			const stop = createEffect(() => setNonEventAttribute(element, key, value()));
			registerEffect(element, stop);
		} else {
			setNonEventAttribute(element, key, value);
		}
	}

	processChildren(element, children);

	return element;
}

export function mount(element, container) {
	container.appendChild(element);
	return element;
}
