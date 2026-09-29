import { getElementEffects } from './dom.js';

/**
 * Collects all reactive effect stop functions from `element` and its entire descendant subtree.
 * Uses an explicit stack (iterative DFS) instead of recursion to avoid call-stack overflow
 * on pathologically deep component trees.
 *
 * `children` only lists element children, which is enough for effect collection and works
 * for a `DocumentFragment` root as well as an element root.
 *
 * @param {Node} element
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
 * Stops every reactive effect under `nodes`, then detaches whatever is still mounted.
 *
 * Detaching goes through `parentNode` rather than `ChildNode.remove()` because a
 * `DocumentFragment` is not a `ChildNode` in every DOM implementation.
 *
 * @param {Array<Node>} nodes - Subtree roots to tear down.
 * @returns {void}
 */
function teardownNodes(nodes) {
	for (const node of nodes) {
		for (const stop of collectSubtreeEffects(node)) {
			stop();
		}
	}

	for (const node of nodes) {
		if (node.parentNode !== null) {
			node.parentNode.removeChild(node);
		}
	}
}

/**
 * Resolves the nodes that must be mounted and later torn down for a given root.
 *
 * An element root mounts itself. A non-element root (a `DocumentFragment`) is emptied
 * by `appendChild`, so its children are captured up front — they are the real mount
 * targets and the real effect scope.
 *
 * @param {Node} rootElement
 * @returns {Array<Node>}
 */
function resolveMountTargets(rootElement) {
	return rootElement instanceof Element ? [rootElement] : [...rootElement.childNodes];
}

/**
 * Application bootstrapper — inversion of control entry point.
 *
 * The framework calls `root()` to obtain the root DOM node, mounts it into `container`,
 * and owns the lifecycle: reactive effect cleanup on unmount is handled automatically via
 * the effect registry built up during `createElement`.
 *
 * `root()` may return any `Node`, which lets a `DocumentFragment` root render several
 * top-level siblings (for example `.todoapp` next to `.info`) without an extra wrapper.
 * The mount `container` must still be a real `Element`.
 *
 * @param {{ root: () => Node, container: Element }} options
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

	if (!(rootElement instanceof Node)) {
		throw new TypeError('createApp: root() must return a DOM Node');
	}

	const mountTargets = resolveMountTargets(rootElement);

	container.appendChild(rootElement);

	let mounted = true;

	return {
		unmount() {
			if (!mounted) {
				return;
			}
			mounted = false;
			teardownNodes(mountTargets);
		},
	};
}
