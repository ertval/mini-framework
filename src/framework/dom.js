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
		element.className = value;
	} else if (key === 'style' && typeof value === 'object' && value !== null) {
		Object.assign(element.style, value);
	} else {
		element.setAttribute(key, value);
	}
}

function processChildren(element, children) {
	const flatChildren = children.flat(Infinity);
	for (const child of flatChildren) {
		if (child instanceof Node) {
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
		setNonEventAttribute(element, key, value);
	}

	processChildren(element, children);

	return element;
}

export function mount(element, container) {
	container.appendChild(element);
	return element;
}
