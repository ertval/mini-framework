import { getElementEffects } from './dom.js';

/**
 * Collects all reactive effect stop functions from `element` and its entire descendant subtree.
 * Uses an explicit stack (iterative DFS) instead of recursion to avoid call-stack overflow
 * on pathologically deep component trees.
 * @param {Element} element
 * @returns {Array<() => void>}
 */
function collectSubtreeEffects(element) {
	const stops = [];
	const stack = [element];
	while (stack.length > 0) {
		const el = stack.pop();
		stops.push(...getElementEffects(el));
		for (const child of el.children) {
			stack.push(child);
		}
	}
	return stops;
}

/**
 * Application bootstrapper — inversion of control entry point.
 *
 * The framework calls `root()` to obtain the root DOM element, mounts it into `container`,
 * and owns the lifecycle: reactive effect cleanup on unmount is handled automatically via
 * the effect registry built up during `createElement`.
 *
 * @param {{ root: () => Element, container: Element }} options
 * @returns {{ unmount: () => void }}
 *
 * @example
 * import { createApp, createElement } from './framework/index.js';
 *
 * createApp({
 *   root: () => createElement('section', { className: 'todoapp' }, ...),
 *   container: document.querySelector('#app'),
 * });
 */
export function createApp(options) {
	if (options == null || typeof options !== 'object') {
		throw new TypeError('createApp: options must be a non-null object');
	}

	const { root, container } = options;

	if (typeof root !== 'function') {
		throw new TypeError('createApp: root must be a function');
	}
	if (!(container instanceof Element)) {
		throw new TypeError('createApp: container must be a DOM Element');
	}

	const rootElement = root();

	if (!(rootElement instanceof Element)) {
		throw new TypeError('createApp: root() must return a DOM Element');
	}

	container.appendChild(rootElement);

	let mounted = true;

	return {
		unmount() {
			if (!mounted) {
				return;
			}
			mounted = false;
			for (const stop of collectSubtreeEffects(rootElement)) {
				stop();
			}
			rootElement.remove();
		},
	};
}
