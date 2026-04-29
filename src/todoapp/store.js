import { createStore } from '../framework/index.js';

export const FILTERS = Object.freeze({
	ALL: 'all',
	ACTIVE: 'active',
	COMPLETED: 'completed',
});

export const todoStore = createStore({
	todos: [],
	filter: FILTERS.ALL,
});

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
 */
export function removeTodo(id) {
	todoStore.setTodos((todos) => todos.filter((todo) => todo.id !== id));
}

/**
 * Flips one todo between active and completed.
 *
 * @param {number} id - Stable todo ID.
 */
export function toggleTodo(id) {
	todoStore.setTodos((todos) =>
		todos.map((todo) =>
			todo.id === id
				? {
						...todo,
						completed: !todo.completed,
					}
				: todo,
		),
	);
}

/**
 * Sets every todo to the same completion state.
 *
 * @param {boolean} completed - True checks all todos; false unchecks all todos.
 */
export function toggleAll(completed) {
	todoStore.setTodos((todos) =>
		todos.map((todo) => ({
			...todo,
			completed,
		})),
	);
}

/**
 * Removes all completed todos and keeps active todos in place.
 */
export function clearCompleted() {
	todoStore.setTodos((todos) => todos.filter((todo) => !todo.completed));
}
