import { batch, createSignal, createStore } from '../framework/index.js';

export const FILTERS = Object.freeze({
	ALL: 'all',
	ACTIVE: 'active',
	COMPLETED: 'completed',
});

export const todoStore = createStore({
	todos: [],
	filter: FILTERS.ALL,
});

const [editingIdSignal, setEditingIdSignal] = createSignal(null);

/**
 * Reactive accessor for the todo ID currently in edit mode, or null when none.
 *
 * Edit mode is UI-only state, so it is intentionally kept outside `todoStore` —
 * which models persisted TodoMVC data — and reset across tests through
 * `setEditingId(null)`.
 *
 * @type {() => number | null}
 */
export const editingId = editingIdSignal;

/**
 * Sets the todo ID that should enter edit mode, or null to exit edit mode.
 *
 * Stable IDs are used (not array positions) so the editing UI remains correct
 * after filters or deletions reorder the visible list.
 *
 * @type {(next: number | null) => void}
 */
export const setEditingId = setEditingIdSignal;

// Starts at 1 so every todo receives a stable numeric ID that can be used by actions.
let nextTodoId = 1;

/**
 * Adds a new todo to the shared TodoMVC state.
 *
 * The text is trimmed here so the store protects itself from blank todos, even if
 * a future UI caller forgets to trim before calling this action.
 *
 * @param {string} text - User-entered todo text.
 * @returns {{ id: number, text: string, completed: boolean } | null} The created todo, or null for blank input.
 */
export function addTodo(text) {
	const trimmedText = text.trim();

	if (trimmedText.length === 0) {
		return null;
	}

	const todo = {
		id: nextTodoId,
		text: trimmedText,
		completed: false,
	};

	nextTodoId += 1;

	// Return a new array so the todos signal receives a fresh value and can notify subscribers.
	todoStore.setTodos((todos) => [...todos, todo]);

	return todo;
}

/**
 * Removes the todo with the matching ID from the shared TodoMVC state.
 *
 * @param {number} id - Stable todo ID.
 * @returns {boolean} True when a todo was found and removed.
 */
export function removeTodo(id) {
	let removed = false;

	todoStore.setTodos((todos) => {
		const nextTodos = todos.filter((todo) => todo.id !== id);
		removed = nextTodos.length !== todos.length;
		return nextTodos;
	});

	return removed;
}

/**
 * Commits an edit for the todo with the matching ID.
 *
 * Mirrors the TodoMVC edit rules: the incoming text is trimmed, and text that is
 * empty after trimming deletes the todo instead of saving a blank entry. The
 * store stays the single source of truth — no DOM mutation happens here, so the
 * reactive list sync owns the `.editing` class and label rewrite.
 *
 * The `text` guard is deliberate: coercion with `String(text ?? '')` would treat
 * an omitted or non-string argument as blank input and silently DELETE the todo,
 * so a caller bug (or a stray blur with no value) can no longer destroy data. A
 * non-string `text` is rejected exactly like an unknown `id`.
 *
 * @param {number} id - Stable todo ID.
 * @param {string} text - Raw `.edit` input value from the user.
 * @returns {{ removed: true, id: number } | { removed: false, id: number, text: string } | null} The outcome, or null when no todo matches `id` or `text` is not a string.
 */
export function editTodo(id, text) {
	if (typeof text !== 'string') {
		return null;
	}

	const trimmed = text.trim();

	if (trimmed === '') {
		return removeTodo(id) ? { removed: true, id } : null;
	}

	let edited = false;

	todoStore.setTodos((todos) =>
		todos.map((todo) => {
			if (todo.id !== id) {
				return todo;
			}

			edited = true;

			return {
				...todo,
				text: trimmed,
			};
		}),
	);

	return edited ? { removed: false, id, text: trimmed } : null;
}

/**
 * Flips one todo between active and completed.
 *
 * @param {number} id - Stable todo ID.
 * @returns {boolean} True when a todo was found and toggled.
 */
export function toggleTodo(id) {
	let toggled = false;

	todoStore.setTodos((todos) =>
		todos.map((todo) => {
			if (todo.id !== id) {
				return todo;
			}

			toggled = true;

			return {
				...todo,
				completed: !todo.completed,
			};
		}),
	);

	return toggled;
}

/**
 * Sets every todo to the same completion state.
 *
 * The write is wrapped in `batch()` so the action owns a commit phase: the todos
 * signal is updated synchronously, but every dependent effect (list reconciliation,
 * the `#toggle-all` box, the footer counter) is notified once in a single microtask
 * commit instead of once per write. The `main` section writes its own visibility
 * style from the same signal, so those subscribers coalesce too.
 *
 * @param {boolean} completed - True checks all todos; false unchecks all todos.
 */
export function toggleAll(completed) {
	batch(() => {
		todoStore.setTodos((todos) =>
			todos.map((todo) => ({
				...todo,
				completed,
			})),
		);
	});
}

/**
 * Removes all completed todos and keeps active todos in place.
 *
 * Wrapped in `batch()` for the same reason as `toggleAll`: the array is rewritten in
 * one step and all dependent effects commit together in a single microtask.
 */
export function clearCompleted() {
	batch(() => {
		todoStore.setTodos((todos) => todos.filter((todo) => !todo.completed));
	});
}

/**
 * Rewinds the todo ID counter so `addTodo` next mints `nextId`.
 *
 * Monotonic ID generation is only safe while the counter is ahead of every ID
 * already in the store. Hydrating a persisted snapshot is the one operation that
 * can put foreign IDs into the store, so it must rewind the counter to a free
 * value. IDs are the keyed identity of a row: `MainSection`'s reconciler maps
 * rows by id, so two todos sharing one ID collapse into a single row and the
 * other silently disappears from the list.
 *
 * The counter is never rewound automatically by `addTodo` — only an explicit
 * caller that knows the store's current contents may move it.
 *
 * @param {number} [nextId] - The next ID that addTodo should assign.
 */
export function rewindTodoIds(nextId = 1) {
	nextTodoId = nextId;
}

/**
 * Resets the module-level todo ID counter for deterministic tests.
 *
 * This is intentionally named as a test helper so application code does not treat
 * ID rewinding as part of normal TodoMVC behavior. It is a thin alias of
 * {@link rewindTodoIds}, which is the operation hydration actually needs.
 *
 * @param {number} [nextId] - The next ID that addTodo should assign.
 */
export function resetTodoIdsForTest(nextId = 1) {
	rewindTodoIds(nextId);
}
