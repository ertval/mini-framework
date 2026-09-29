import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { batch } from '../src/framework/index.js';
import { createTodoPersistence, PERSIST_KEY, PERSIST_VERSION } from '../src/todoapp/persist.js';
import {
	addTodo,
	FILTERS,
	resetTodoIdsForTest,
	todoStore,
	toggleTodo,
} from '../src/todoapp/store.js';

/**
 * The ambient happy-dom storage accessor, captured before any test replaces it,
 * so the real global can be restored exactly as it was found.
 */
const localStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

/**
 * Providers created by the current test.
 *
 * A live persistence effect stays subscribed to the module-level todo store, so
 * every provider is tracked and torn down afterwards — otherwise a writer leaked
 * by one test silently keeps writing during the next one.
 *
 * @type {Array<{ dispose: () => void }>}
 */
const trackedProviders = [];

/**
 * Creates a persistence provider and registers it for teardown.
 *
 * @param {{ key?: string, version?: number }} [options] - Storage overrides.
 * @returns {{ hydrate: () => boolean, start: () => () => void, dispose: () => void }} Provider handle.
 */
function trackPersistence(options) {
	const persistence = createTodoPersistence(options);
	trackedProviders.push(persistence);
	return persistence;
}

/**
 * Disposes every provider registered by the current test.
 *
 * @returns {void}
 */
function disposeTrackedProviders() {
	while (trackedProviders.length > 0) {
		trackedProviders.pop().dispose();
	}
}

/**
 * Builds an in-memory `Storage` stand-in with spy methods.
 *
 * Tests must never write real persisted data, and spying on the happy-dom
 * `Storage` instance does not expose a stable call log across environments — a
 * plain object does.
 *
 * @returns {{ getItem: import('vitest').Mock, setItem: import('vitest').Mock, removeItem: import('vitest').Mock, clear: import('vitest').Mock }} Fake storage.
 */
function createFakeStorage() {
	const entries = new Map();

	return {
		getItem: vi.fn((key) => (entries.has(key) ? entries.get(key) : null)),
		setItem: vi.fn((key, value) => {
			entries.set(key, String(value));
		}),
		removeItem: vi.fn((key) => {
			entries.delete(key);
		}),
		clear: vi.fn(() => {
			entries.clear();
		}),
	};
}

/**
 * Removes the storage global entirely, simulating a non-browser runtime or a
 * browser run with storage access denied.
 *
 * @returns {void}
 */
function removeLocalStorage() {
	delete globalThis.localStorage;
}

/**
 * Writes a snapshot envelope straight into the fake storage.
 *
 * @param {unknown} todos - Value to store as `todos`.
 * @param {{ key?: string, version?: unknown }} [options] - Envelope overrides.
 * @returns {void}
 */
function seedSnapshot(todos, { key = PERSIST_KEY, version = PERSIST_VERSION } = {}) {
	globalThis.localStorage.setItem(key, JSON.stringify({ version, todos }));
}

/**
 * Lets a queued `batch()` commit run before assertions.
 *
 * `batch()` defers effect runners to `queueMicrotask`, so a single microtask
 * tick is enough for the pending commit to land.
 *
 * @returns {Promise<void>} Resolves after the pending commit.
 */
async function flushCommit() {
	await Promise.resolve();
}

/**
 * Finds the first descendant with the requested class using manual traversal.
 *
 * Mirrors the app-level test idiom: the Happy DOM version in this project has
 * selector-parser issues for some dashed class names.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching element, or null when absent.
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

describe('todoapp/persist.js hydrate (C13)', () => {
	let storage = null;

	beforeEach(() => {
		storage = createFakeStorage();
		Object.defineProperty(globalThis, 'localStorage', {
			value: storage,
			configurable: true,
			writable: true,
		});
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	afterEach(() => {
		disposeTrackedProviders();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		document.body.replaceChildren();
		vi.restoreAllMocks();
	});

	it('round trips todos through storage and restores them with a fresh hydrate', () => {
		const writer = trackPersistence();
		writer.start();

		const first = addTodo('Buy milk');
		const second = addTodo('Write docs');
		toggleTodo(second.id);
		const saved = todoStore.todos();

		writer.dispose();

		todoStore.setTodos([]);
		resetTodoIdsForTest();

		const reader = trackPersistence();

		expect(reader.hydrate()).toBe(true);
		expect(todoStore.todos()).toEqual(saved);
		expect(todoStore.todos()).toEqual([
			{ id: first.id, text: 'Buy milk', completed: false },
			{ id: second.id, text: 'Write docs', completed: true },
		]);
	});

	it('round trips an emptied list so a cleared session stays cleared', () => {
		const writer = trackPersistence();
		writer.start();
		addTodo('Temporary');
		todoStore.setTodos([]);
		writer.dispose();

		todoStore.setTodos([{ id: 1, text: 'Unsaved session', completed: false }]);

		const reader = trackPersistence();

		expect(reader.hydrate()).toBe(true);
		expect(todoStore.todos()).toEqual([]);
	});

	it('returns false and leaves the store untouched when the key is absent', () => {
		const existing = addTodo('Untouched');

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false without throwing for corrupt JSON', () => {
		const existing = addTodo('Untouched');
		globalThis.localStorage.setItem(PERSIST_KEY, '{not json');

		const persistence = trackPersistence();
		let result = null;

		expect(() => {
			result = persistence.hydrate();
		}).not.toThrow();
		expect(result).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false and leaves the store untouched on a version mismatch', () => {
		const existing = addTodo('Untouched');
		seedSnapshot([{ id: 1, text: 'From the future', completed: false }], {
			version: PERSIST_VERSION + 1,
		});

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false when todos is not an array', () => {
		const existing = addTodo('Untouched');
		seedSnapshot('not a list');

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false when a todo entry is missing completed', () => {
		const existing = addTodo('Untouched');
		seedSnapshot([{ id: 1, text: 'No completion flag' }]);

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false when a todo entry has a non-boolean completed', () => {
		const existing = addTodo('Untouched');
		seedSnapshot([{ id: 1, text: 'Stringly typed', completed: 'yes' }]);

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false when a todo entry has a non-string text or invalid id', () => {
		const existing = addTodo('Untouched');
		seedSnapshot([{ id: 1, text: 42, completed: false }]);
		expect(trackPersistence().hydrate()).toBe(false);

		seedSnapshot([{ id: Number.NaN, text: 'Bad id', completed: false }]);
		expect(trackPersistence().hydrate()).toBe(false);

		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false when the snapshot is not an object envelope', () => {
		const existing = addTodo('Untouched');
		globalThis.localStorage.setItem(PERSIST_KEY, JSON.stringify(['a', 'b']));

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('returns false without throwing when localStorage is unavailable', () => {
		removeLocalStorage();
		const persistence = trackPersistence();
		let result = null;

		expect(() => {
			result = persistence.hydrate();
		}).not.toThrow();
		expect(result).toBe(false);
		expect(todoStore.todos()).toEqual([]);
	});

	it('hydrates from a custom key without touching the default one', () => {
		seedSnapshot([{ id: 7, text: 'Custom key', completed: false }], { key: 'other/app' });
		const existing = addTodo('Untouched');

		const persistence = trackPersistence({ key: 'other/app' });

		expect(persistence.hydrate()).toBe(true);
		expect(todoStore.todos()).toEqual([{ id: 7, text: 'Custom key', completed: false }]);
		expect(globalThis.localStorage.getItem(PERSIST_KEY)).toBeNull();
		expect(existing).toMatchObject({ text: 'Untouched' });
	});
});

describe('todoapp/persist.js write path (C13)', () => {
	let storage = null;

	beforeEach(() => {
		storage = createFakeStorage();
		Object.defineProperty(globalThis, 'localStorage', {
			value: storage,
			configurable: true,
			writable: true,
		});
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	afterEach(() => {
		disposeTrackedProviders();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.restoreAllMocks();
	});

	it('writes one versioned snapshot when started', () => {
		addTodo('Before start');

		trackPersistence().start();

		expect(storage.setItem).toHaveBeenCalledTimes(1);
		expect(JSON.parse(storage.setItem.mock.calls[0][1])).toEqual({
			version: PERSIST_VERSION,
			todos: [{ id: 1, text: 'Before start', completed: false }],
		});
	});

	it('persists a single store change with exactly one setItem call', () => {
		const persistence = trackPersistence();
		persistence.start();
		storage.setItem.mockClear();

		addTodo('One');

		expect(storage.setItem).toHaveBeenCalledTimes(1);

		storage.setItem.mockClear();
		toggleTodo(1);

		expect(storage.setItem).toHaveBeenCalledTimes(1);
		expect(JSON.parse(storage.setItem.mock.calls[0][1]).todos).toEqual([
			{ id: 1, text: 'One', completed: true },
		]);
		persistence.dispose();
	});

	it('coalesces a multi-write commit through batch into one setItem call', async () => {
		const persistence = trackPersistence();
		persistence.start();
		addTodo('One');
		addTodo('Two');
		storage.setItem.mockClear();

		batch(() => {
			todoStore.setTodos([
				{ id: 1, text: 'One', completed: true },
				{ id: 2, text: 'Two', completed: true },
			]);
			todoStore.setTodos([{ id: 2, text: 'Two', completed: true }]);
		});

		expect(storage.setItem).not.toHaveBeenCalled();
		await flushCommit();

		expect(storage.setItem).toHaveBeenCalledTimes(1);
		expect(JSON.parse(storage.setItem.mock.calls[0][1]).todos).toEqual([
			{ id: 2, text: 'Two', completed: true },
		]);
		persistence.dispose();
	});

	it('does not write while no writer is started', () => {
		addTodo('Unwatched');

		expect(storage.setItem).not.toHaveBeenCalled();
	});

	it('contains a QuotaExceededError without taking the app down', () => {
		const quotaError = new Error('The quota has been exceeded.');
		quotaError.name = 'QuotaExceededError';
		storage.setItem.mockImplementation(() => {
			throw quotaError;
		});
		const persistence = trackPersistence();

		expect(() => {
			persistence.start();
		}).not.toThrow();
		expect(() => {
			addTodo('Survives the quota');
		}).not.toThrow();

		expect(todoStore.todos()).toEqual([{ id: 1, text: 'Survives the quota', completed: false }]);
		persistence.dispose();
	});

	it('contains a throwing getItem and reports hydrate failure', () => {
		const existing = addTodo('Untouched');
		storage.getItem.mockImplementation(() => {
			throw new Error('SecurityError: storage access is denied');
		});

		expect(trackPersistence().hydrate()).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
	});

	it('does not throw when localStorage is unavailable', () => {
		removeLocalStorage();
		const persistence = trackPersistence();

		expect(() => {
			persistence.start();
		}).not.toThrow();
		expect(() => {
			addTodo('Still works');
		}).not.toThrow();

		expect(todoStore.todos()).toHaveLength(1);
		persistence.dispose();
	});
});

describe('todoapp/persist.js lifecycle (C13)', () => {
	let storage = null;

	beforeEach(() => {
		storage = createFakeStorage();
		Object.defineProperty(globalThis, 'localStorage', {
			value: storage,
			configurable: true,
			writable: true,
		});
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	afterEach(() => {
		disposeTrackedProviders();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		vi.restoreAllMocks();
	});

	it('dispose stops further writes', () => {
		const persistence = trackPersistence();
		persistence.start();
		persistence.dispose();
		storage.setItem.mockClear();

		addTodo('After dispose');
		toggleTodo(1);

		expect(storage.setItem).not.toHaveBeenCalled();
	});

	it('the stop function returned by start also halts writes', () => {
		const persistence = trackPersistence();
		const stop = persistence.start();
		stop();
		storage.setItem.mockClear();

		addTodo('After stop');

		expect(storage.setItem).not.toHaveBeenCalled();
	});

	it('is safe to dispose without ever starting', () => {
		const persistence = trackPersistence();

		expect(() => {
			persistence.dispose();
			persistence.dispose();
		}).not.toThrow();
	});

	it('restarting does not leave two writers attached', () => {
		const persistence = trackPersistence();
		persistence.start();
		persistence.start();
		storage.setItem.mockClear();

		addTodo('Single writer');

		expect(storage.setItem).toHaveBeenCalledTimes(1);
		persistence.dispose();
	});
});

describe('todoapp/persist.js ID continuity across hydration (C13)', () => {
	let storage = null;

	beforeEach(() => {
		storage = createFakeStorage();
		Object.defineProperty(globalThis, 'localStorage', {
			value: storage,
			configurable: true,
			writable: true,
		});
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	afterEach(() => {
		disposeTrackedProviders();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		document.body.replaceChildren();
		vi.restoreAllMocks();
	});

	it('advances the ID counter past a restored ID so a new todo cannot collide', () => {
		seedSnapshot([{ id: 1, text: 'One', completed: false }]);

		expect(trackPersistence().hydrate()).toBe(true);
		const added = addTodo('Added after reload');

		// The counter restarted at 1 when the module re-ran on reload; hydration
		// must have advanced it, or `addTodo` mints a duplicate and the earlier
		// todo silently disappears from the keyed list.
		expect(added.id).toBe(2);
		expect(todoStore.todos()).toEqual([
			{ id: 1, text: 'One', completed: false },
			{ id: 2, text: 'Added after reload', completed: false },
		]);
		expect(todoStore.todos()[0].text).toBe('One');
	});

	it('skips past non-contiguous restored IDs instead of assuming the last one', () => {
		seedSnapshot([
			{ id: 4, text: 'Four', completed: false },
			{ id: 17, text: 'Seventeen', completed: false },
		]);

		expect(trackPersistence().hydrate()).toBe(true);
		const added = addTodo('Added after reload');

		// A naive `lastId + 1` reads the highest ID as 4 and mints 5, which is
		// free here but wrong in general; the highest restored ID wins.
		expect(added.id).toBe(18);
		expect(todoStore.todos().map(({ id }) => id)).toEqual([4, 17, 18]);
	});

	it('counts a numeric string ID as occupying its numeric slot', () => {
		seedSnapshot([
			{ id: 2, text: 'Two', completed: false },
			{ id: '7', text: 'Seven as a string', completed: false },
		]);

		expect(trackPersistence().hydrate()).toBe(true);
		const added = addTodo('Added after reload');

		// `Math.max` over mixed types coerces with `Number`, which is what makes
		// '7' participate; a non-numeric string would poison the result to NaN.
		expect(added.id).toBe(8);
		expect(todoStore.todos().map(({ id }) => id)).toEqual([2, '7', 8]);
		expect(todoStore.todos().map(({ text }) => text)).toEqual([
			'Two',
			'Seven as a string',
			'Added after reload',
		]);
	});

	it('ignores non-numeric string IDs rather than poisoning the counter with NaN', () => {
		seedSnapshot([
			{ id: 3, text: 'Three', completed: false },
			{ id: 'legacy-uuid', text: 'Opaque string ID', completed: false },
		]);

		expect(trackPersistence().hydrate()).toBe(true);
		const added = addTodo('Added after reload');

		// `Math.max(3, 'legacy-uuid')` is NaN; the counter must stay a real number.
		expect(added.id).toBe(4);
		expect(todoStore.todos().map(({ id }) => id)).toEqual([3, 'legacy-uuid', 4]);
	});

	it('starts the counter at one when the restored snapshot is empty', () => {
		seedSnapshot([]);

		expect(trackPersistence().hydrate()).toBe(true);
		const added = addTodo('First after reload');

		expect(added.id).toBe(1);
		expect(todoStore.todos()).toEqual([{ id: 1, text: 'First after reload', completed: false }]);
	});

	it('rejects a snapshot with duplicate IDs and leaves the store untouched', () => {
		const existing = addTodo('Untouched');
		seedSnapshot([
			{ id: 1, text: 'Duplicate A', completed: false },
			{ id: 1, text: 'Duplicate B', completed: false },
		]);

		const persistence = trackPersistence();
		let result = null;

		expect(() => {
			result = persistence.hydrate();
		}).not.toThrow();
		// Duplicate IDs are refused, not repaired: the keyed reconciler would
		// render them as one row, so the list would silently disagree with itself.
		expect(result).toBe(false);
		expect(todoStore.todos()).toEqual([existing]);
		// A refused snapshot must not move the counter either.
		expect(addTodo('After rejection').id).toBe(2);
	});

	it('treats 1 and "1" as distinct IDs, matching the reconciler key identity', () => {
		seedSnapshot([
			{ id: 1, text: 'Number one', completed: false },
			{ id: '1', text: 'String one', completed: false },
		]);

		expect(trackPersistence().hydrate()).toBe(true);
		const added = addTodo('Added after reload');

		// SameValueZero — the same identity a `Map` uses — keeps these two rows
		// separate in the DOM, so the snapshot is honest and must be accepted.
		expect(todoStore.todos().map(({ id }) => id)).toEqual([1, '1', 2]);
		expect(added.id).toBe(2);
	});
});

describe('todoapp/main.js boot integration (C13)', () => {
	let storage = null;

	beforeEach(() => {
		storage = createFakeStorage();
		Object.defineProperty(globalThis, 'localStorage', {
			value: storage,
			configurable: true,
			writable: true,
		});
	});

	afterEach(() => {
		disposeTrackedProviders();
		if (localStorageDescriptor !== undefined) {
			Object.defineProperty(globalThis, 'localStorage', localStorageDescriptor);
		}
		document.body.replaceChildren();
		vi.restoreAllMocks();
		vi.resetModules();
	});

	it('hydrates before mount so the first render already lists the restored todos', async () => {
		vi.resetModules();
		seedSnapshot([
			{ id: 1, text: 'Restored one', completed: false },
			{ id: 2, text: 'Restored two', completed: true },
		]);

		const bootStore = await import('../src/todoapp/store.js');
		bootStore.resetTodoIdsForTest();

		const reads = [];
		const readTodos = bootStore.todoStore.todos;
		bootStore.todoStore.todos = () => {
			const value = readTodos();
			reads.push(value.length);
			return value;
		};

		const container = document.createElement('div');
		container.id = 'app';
		document.body.appendChild(container);

		await import('../src/todoapp/main.js');

		// The very first read of the todos signal in the app's lifetime already sees
		// the restored rows, so the first paint cannot be an empty list.
		expect(reads[0]).toBe(2);

		const todoList = findByClassName(container, 'todo-list');
		expect(todoList.children).toHaveLength(2);
		expect(todoList.children[0].getElementsByTagName('label')[0]?.textContent).toBe('Restored one');
		expect(todoList.children[1].getElementsByTagName('label')[0]?.textContent).toBe('Restored two');
	});

	it('boots an empty first render when there is no snapshot, then persists changes', async () => {
		vi.resetModules();

		const bootStore = await import('../src/todoapp/store.js');
		bootStore.resetTodoIdsForTest();

		const container = document.createElement('div');
		container.id = 'app';
		document.body.appendChild(container);

		await import('../src/todoapp/main.js');

		const todoList = findByClassName(container, 'todo-list');
		expect(todoList.children).toHaveLength(0);

		bootStore.addTodo('Added after boot');

		expect(todoList.children).toHaveLength(1);
		expect(JSON.parse(storage.setItem.mock.calls.at(-1)[1]).todos).toEqual([
			{ id: 1, text: 'Added after boot', completed: false },
		]);
	});
});
