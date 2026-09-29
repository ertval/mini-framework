import { batch, createEffect } from '../framework/index.js';
import { rewindTodoIds, todoStore } from './store.js';

/**
 * Default localStorage key for the persisted todo snapshot.
 *
 * Namespaced so it cannot collide with anything else stored on the same origin.
 *
 * @type {string}
 */
export const PERSIST_KEY = 'mini-framework/todos';

/**
 * Envelope version written next to every snapshot.
 *
 * Bumping this invalidates every previously stored snapshot: `hydrate()` then
 * reports failure and leaves the store untouched instead of guessing how to read
 * an older shape.
 *
 * @type {number}
 */
export const PERSIST_VERSION = 1;

/**
 * Resolves the ambient `Storage` object, or null when persistence is unavailable.
 *
 * Reading `globalThis.localStorage` is itself guarded: browsers throw a
 * `SecurityError` on the *property access* inside a sandboxed iframe or when
 * cookies are blocked, and non-browser runtimes have no such property at all. In
 * both cases persistence degrades to a no-op instead of taking the app down.
 *
 * Resolution happens per call rather than once at construction so a runtime that
 * gains storage later still persists.
 *
 * @returns {Storage | null} Usable storage, or null when unavailable.
 */
function resolveStorage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

/**
 * Validates one persisted todo entry against the store's todo contract.
 *
 * A todo is `{ id: number | string, text: string, completed: boolean }`. Anything
 * else is treated as corruption — a partially trusted snapshot would push rows
 * into the list whose fields are `undefined`, which the TodoMVC DOM bindings
 * cannot render.
 *
 * @param {unknown} todo - Parsed entry to validate.
 * @returns {boolean} True when the entry matches the todo schema.
 */
function isValidTodo(todo) {
	if (todo === null || typeof todo !== 'object' || Array.isArray(todo)) {
		return false;
	}

	const { id, text, completed } = todo;
	const idIsValid = typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));

	return idIsValid && typeof text === 'string' && typeof completed === 'boolean';
}

/**
 * Reports whether every restored todo has a distinct ID.
 *
 * Duplicate IDs are corruption, not a recoverable state: `MainSection`'s
 * reconciler keys rows by ID, so two todos sharing one ID collapse into a
 * single row and the other vanishes from the list while still being counted by
 * the footer. A snapshot that cannot be represented faithfully is refused at
 * validation time rather than hydrated into a list that lies about itself.
 *
 * Distinctness uses `Set` (SameValueZero), the same identity the reconciler's
 * `Map` uses, so `1` and `'1'` count as different IDs — they render as two
 * rows, which is what the DOM will actually show.
 *
 * @param {Array<{ id: number | string }>} todos - Schema-valid todo entries.
 * @returns {boolean} True when no two entries share an ID.
 */
function hasUniqueIds(todos) {
	return new Set(todos.map(({ id }) => id)).size === todos.length;
}

/**
 * Computes the smallest ID `addTodo` can safely mint after `todos` are restored.
 *
 * The store's ID counter is module-level, so a reload restarts it at 1 while
 * the hydrated list already holds higher IDs. The counter must be advanced past
 * every restored ID, or the next `addTodo` mints a duplicate and silently
 * deletes a todo from the UI.
 *
 * IDs are `number | string` per the todo schema, so `Math.max` is unusable here:
 * it coerces with `Number`, which yields `NaN` for a non-numeric string ID and
 * would poison the counter to `NaN` forever. Each ID is therefore converted
 * individually and only finite numeric values participate. A numeric string
 * (`'7'`) contributes `7`, so the counter skips past the number that would sit
 * next to it; a non-numeric string (`'abc'`) can never equal a number and is
 * skipped. A snapshot with no numeric IDs at all leaves the counter at 1.
 *
 * @param {Array<{ id: number | string }>} todos - Todos about to enter the store.
 * @returns {number} First ID no restored todo can collide with.
 */
function nextFreeTodoId(todos) {
	let highest = 0;

	for (const { id } of todos) {
		const numeric = Number(id);

		if (Number.isFinite(numeric) && numeric > highest) {
			highest = numeric;
		}
	}

	return highest + 1;
}

/**
 * Validates a parsed snapshot envelope: a plain object whose `version` matches and
 * whose `todos` is an array of schema-valid entries with distinct IDs.
 *
 * @param {unknown} snapshot - Parsed JSON value.
 * @param {number} version - Version this build understands.
 * @returns {boolean} True when the whole snapshot is safe to hydrate.
 */
function isValidSnapshot(snapshot, version) {
	if (snapshot === null || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
		return false;
	}

	if (snapshot.version !== version || !Array.isArray(snapshot.todos)) {
		return false;
	}

	if (!snapshot.todos.every((todo) => isValidTodo(todo))) {
		return false;
	}

	return hasUniqueIds(snapshot.todos);
}

/**
 * Reads and validates the snapshot stored under `key`.
 *
 * Every failure mode — missing key, unreadable storage, corrupt JSON, wrong shape,
 * version mismatch — collapses to `null` so `hydrate()` can refuse uniformly and
 * never throw at boot.
 *
 * @param {Storage} storage - Resolved storage object.
 * @param {string} key - Storage key to read.
 * @param {number} version - Version this build understands.
 * @returns {Array<{ id: number | string, text: string, completed: boolean }> | null} Validated todos, or null when unusable.
 */
function readSnapshot(storage, key, version) {
	try {
		const raw = storage.getItem(key);

		if (raw === null || raw === undefined) {
			return null;
		}

		const parsed = JSON.parse(raw);

		return isValidSnapshot(parsed, version) ? parsed.todos : null;
	} catch {
		return null;
	}
}

/**
 * Creates the localStorage persistence provider for the todo store.
 *
 * Two phases, matching the boot order used in `main.js`:
 *   1. `hydrate()` runs BEFORE mount so the very first render already shows the
 *      restored todos instead of flashing an empty list.
 *   2. `start()` runs AFTER mount and subscribes to the todos signal, writing a
 *      snapshot on every change.
 *
 * Persistence is strictly best-effort: a full disk, a quota error, or a runtime
 * with no `localStorage` at all costs the user their saved list, never the app.
 *
 * @param {{ key?: string, version?: number }} [options] - Storage overrides.
 * @param {string} [options.key] - Storage key; defaults to {@link PERSIST_KEY}.
 * @param {number} [options.version] - Envelope version; defaults to {@link PERSIST_VERSION}.
 * @returns {{ hydrate: () => boolean, start: () => () => void, dispose: () => void }} Provider handle.
 *
 * @example
 * const persistence = createTodoPersistence();
 * persistence.hydrate();
 * createApp({ root: App, container });
 * persistence.start();
 */
export function createTodoPersistence({ key = PERSIST_KEY, version = PERSIST_VERSION } = {}) {
	/** @type {(() => void) | null} Stop function of the running persistence effect. */
	let stop = null;

	/**
	 * Serialises the current todos into storage.
	 *
	 * `setItem` can throw `QuotaExceededError` (or `SecurityError`), so the write
	 * is contained: the snapshot is lost, the in-memory store and the UI are
	 * untouched.
	 *
	 * @returns {boolean} True when a snapshot was written.
	 */
	function writeTodos() {
		const storage = resolveStorage();

		if (storage === null) {
			return false;
		}

		try {
			storage.setItem(key, JSON.stringify({ version, todos: todoStore.todos() }));
			return true;
		} catch {
			return false;
		}
	}

	/**
	 * Restores a previously persisted snapshot into the todo store.
	 *
	 * Leaves the store completely untouched when there is nothing valid to
	 * restore, so a corrupt entry can never wipe the running session's todos.
	 *
	 * The ID counter is rewound to a free ID in the SAME commit as the todos
	 * themselves. This is what makes a reload safe: a restored list already owns
	 * the low IDs, and a counter left at 1 would mint a duplicate on the next
	 * `addTodo` — two todos sharing one ID, which the keyed reconciler renders
	 * as a single row, so the earlier todo silently disappears.
	 *
	 * Rewinding before the write matters: every restored ID must be counted
	 * before the next one can be minted.
	 *
	 * @returns {boolean} True when a snapshot was applied to the store.
	 */
	function hydrate() {
		const storage = resolveStorage();

		if (storage === null) {
			return false;
		}

		const todos = readSnapshot(storage, key, version);

		if (todos === null) {
			return false;
		}

		batch(() => {
			rewindTodoIds(nextFreeTodoId(todos));
			todoStore.setTodos(todos);
		});

		return true;
	}

	/**
	 * Subscribes to the todos signal and persists it on every change.
	 *
	 * The write runs inside `batch()` so the effect owns a commit phase: the
	 * snapshot is written once per commit instead of once per signal write, which
	 * is what keeps multi-write actions (toggle-all, clear-completed, an edit that
	 * deletes) down to a single `setItem` call.
	 *
	 * Restarting is safe — any previously running effect is stopped first, so
	 * `start()` can never leak a duplicate writer.
	 *
	 * @returns {() => void} Stop function, also reachable through {@link dispose}.
	 */
	function start() {
		dispose();
		stop = createEffect(() => {
			batch(writeTodos);
		});
		return stop;
	}

	/**
	 * Stops persisting. Idempotent, and the cleanup path callers hold onto.
	 *
	 * @returns {void}
	 */
	function dispose() {
		stop?.();
		stop = null;
	}

	return { hydrate, start, dispose };
}
