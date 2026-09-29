// State management - createSignal, createEffect, createStore, batch

// Shared effect tracking context — written by createEffect (A05), read by createSignal
let _currentEffect = null;

/** @type {number} Nested batch() depth — notifications defer while > 0. */
let _batchDepth = 0;

/** @type {Set<() => void>} Effect runners queued for the next microtask flush. */
let _batchQueue = new Set();

/** @type {boolean} Whether a microtask flush is already scheduled. */
let _batchScheduled = false;

function scheduleBatchFlush() {
	if (_batchScheduled) {
		return;
	}
	_batchScheduled = true;
	queueMicrotask(flushBatchQueue);
}

/**
 * Drains every effect runner queued during the batch window.
 *
 * A throwing effect must not discard the rest of the queue, so the first error is
 * remembered, the remaining runners still execute, and the error is re-thrown once
 * the queue is empty. Without this, one bad subscriber silently drops every later
 * commit and leaves the UI half-updated.
 *
 * @returns {void}
 * @throws The first error thrown by a queued effect, after the queue is fully drained.
 */
function flushBatchQueue() {
	_batchScheduled = false;
	const queue = _batchQueue;
	_batchQueue = new Set();
	let firstError = null;

	for (const fn of queue) {
		try {
			fn();
		} catch (error) {
			firstError ??= error;
		}
	}

	if (firstError !== null) {
		throw firstError;
	}
}

function notifySubscriber(fn) {
	if (_batchDepth > 0) {
		_batchQueue.add(fn);
		scheduleBatchFlush();
		return;
	}
	fn();
}

/**
 * Coalesce signal-driven effect notifications into a single microtask commit.
 * Signal values update synchronously; dependent effects run once after `fn` returns.
 *
 * @template T
 * @param {() => T} fn
 * @returns {T}
 */
export function batch(fn) {
	_batchDepth++;
	try {
		return fn();
	} finally {
		_batchDepth--;
	}
}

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
			notifySubscriber(fn);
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
