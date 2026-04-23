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

export function createEffect(_fn) {
	throw new Error('createEffect not yet implemented (A05)');
}

export function createStore(_initial) {
	throw new Error('createStore not yet implemented (A06)');
}
