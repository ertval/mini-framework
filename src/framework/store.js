// State management - createSignal, createEffect, createStore

// Shared effect tracking context — written by createEffect (A05), read by createSignal
let _currentEffect = null;

export function _setCurrentEffect(effect) {
	_currentEffect = effect;
}

export function createSignal(initialValue) {
	let value = initialValue;
	const subscribers = new Set();

	const get = () => {
		if (_currentEffect !== null) {
			subscribers.add(_currentEffect);
			_currentEffect.deps?.add(subscribers);
		}
		return value;
	};

	const set = (next) => {
		value = typeof next === 'function' ? next(value) : next;
		for (const fn of [...subscribers]) {
			fn();
		}
	};

	return [get, set];
}

export function createEffect(fn) {
	let running = false;
	let active = true;
	let needsRerun = false;

	const cleanup = () => {
		for (const dep of effect.deps) {
			dep.delete(effect);
		}
		effect.deps.clear();
	};

	const effect = () => {
		if (!active) return;
		if (running) {
			needsRerun = true;
			return;
		}
		cleanup();
		const prev = _currentEffect;
		_currentEffect = effect;
		running = true;
		needsRerun = false;
		try {
			fn();
		} finally {
			_currentEffect = prev;
			running = false;
			if (needsRerun) {
				needsRerun = false;
				effect();
			}
		}
	};

	effect.deps = new Set();
	effect();

	return () => {
		active = false;
		cleanup();
	};
}

function isPlainObject(value) {
	return (
		value !== null &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		Object.getPrototypeOf(value) === Object.prototype
	);
}

export function createStore(initial) {
	if (!isPlainObject(initial)) {
		throw new TypeError('createStore: initial state must be a plain object');
	}
	const store = {};
	for (const [key, value] of Object.entries(initial)) {
		if (key.length === 0) {
			throw new TypeError('createStore: keys must be non-empty strings');
		}
		const setterKey = `set${key[0].toUpperCase()}${key.slice(1)}`;
		if (Object.hasOwn(store, key) || Object.hasOwn(store, setterKey)) {
			throw new TypeError(`createStore: key "${key}" collides with an existing getter or setter`);
		}
		const [get, set] = createSignal(value);
		store[key] = get;
		store[setterKey] = set;
	}
	return store;
}
