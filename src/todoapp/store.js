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

// Starts at 1 so the later addTodo action has a clear seed for stable numeric IDs.
// biome-ignore lint/correctness/noUnusedVariables: The C2 action step will consume this ID seed.
const nextTodoId = 1;
