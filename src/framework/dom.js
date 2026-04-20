function setAttribute(element, key, value) {
	if (key === 'className') {
		element.className = value;
	} else if (key.startsWith('on') && typeof value === 'function') {
		const event = key.slice(2).toLowerCase();
		element.addEventListener(event, value);
	} else if (key === 'style' && typeof value === 'object') {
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
		setAttribute(element, key, value);
	}

	processChildren(element, children);

	return element;
}

export function mount(element, container) {
	container.appendChild(element);
	return element;
}
