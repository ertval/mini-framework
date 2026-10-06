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

/** @param {unknown} value @returns {boolean} True for real DOM Nodes; false in non-DOM environments. */
function isDomNode(value) {
	return typeof Node !== 'undefined' && value instanceof Node;
}

/**
 * Tears a DOM node down: stops every effect registered on the node **and on all of its
 * descendants**, drops their registry entries, then detaches the node from its parent.
 *
 * Unlike `createApp().unmount()` — which owns the root it created — `dispose()` is the
 * lifecycle primitive for nodes a component *borrowed* or built itself (adapter-owned
 * subtrees, list rows, entity sprite nodes). Child content is left intact so a late signal
 * write is inert but the detached tree stays inspectable.
 *
 * Teardown order is deliberate: effects are stopped **before** the node is detached, so an
 * effect that needs to read layout during its final run still sees a mounted node.
 *
 * Idempotent and total: calling it twice, on an already-detached node, on a text node, or on
 * a non-Node value (`null`, `undefined`, a plain object) never throws.
 *
 * @param {Node | null | undefined} node
 * @returns {boolean} True when a DOM Node was torn down; false for anything else.
 */
export function dispose(node) {
	if (!isDomNode(node)) {
		return false;
	}
	// Explicit stack (iterative DFS) rather than recursion: component trees can be deeper
	// than the JS call stack allows.
	const stack = [node];
	while (stack.length > 0) {
		const current = stack.pop();
		// Snapshot: a stop function could register a new effect on the same node.
		for (const stop of [...getElementEffects(current)]) {
			stop();
		}
		_elementEffects.delete(current);
		// Text nodes and other non-parent nodes expose no `children` collection.
		const children = current.children;
		if (children != null) {
			for (const child of children) {
				stack.push(child);
			}
		}
	}
	const parent = node.parentNode;
	if (parent !== null) {
		parent.removeChild(node);
	}
	return true;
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
