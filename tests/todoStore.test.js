import { beforeEach, describe, expect, it } from 'vitest';
import {
	addTodo,
	clearCompleted,
	editTodo,
	FILTERS,
	removeTodo,
	resetTodoIdsForTest,
	todoStore,
	toggleAll,
	toggleTodo,
} from '../src/todoapp/store.js';

describe('todoapp/store.js (C02)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('starts with an empty todo list and the all filter', () => {
		expect(todoStore.todos()).toEqual([]);
		expect(todoStore.filter()).toBe(FILTERS.ALL);
	});

	it('adds a trimmed active todo', () => {
		const todo = addTodo('  Learn signals  ');

		expect(todo).toMatchObject({
			id: 1,
			text: 'Learn signals',
			completed: false,
		});
		expect(todoStore.todos()).toEqual([todo]);
	});

	it('ignores empty todo text after trimming', () => {
		const todo = addTodo('   ');

		expect(todo).toBeNull();
		expect(todoStore.todos()).toEqual([]);
	});

	it('removes a todo by ID', () => {
		const first = addTodo('First');
		const second = addTodo('Second');

		const removed = removeTodo(first.id);

		expect(removed).toBe(true);
		expect(todoStore.todos()).toEqual([second]);
	});

	it('returns false when removing a missing todo ID', () => {
		const todo = addTodo('Existing');

		const removed = removeTodo(999);

		expect(removed).toBe(false);
		expect(todoStore.todos()).toEqual([todo]);
	});

	it('toggles one todo completion state by ID', () => {
		const first = addTodo('First');
		const second = addTodo('Second');

		const toggled = toggleTodo(first.id);

		expect(toggled).toBe(true);
		expect(todoStore.todos()).toEqual([
			{
				...first,
				completed: true,
			},
			second,
		]);
	});

	it('returns false when toggling a missing todo ID', () => {
		const todo = addTodo('Existing');

		const toggled = toggleTodo(999);

		expect(toggled).toBe(false);
		expect(todoStore.todos()).toEqual([todo]);
	});

	it('toggles all todos to the requested completion state', () => {
		const first = addTodo('First');
		const second = addTodo('Second');

		toggleAll(true);

		expect(todoStore.todos()).toEqual([
			{
				...first,
				completed: true,
			},
			{
				...second,
				completed: true,
			},
		]);

		toggleAll(false);

		expect(todoStore.todos()).toEqual([first, second]);
	});

	it('clears completed todos and keeps active todos', () => {
		const active = addTodo('Active');
		const completed = addTodo('Completed');
		toggleTodo(completed.id);

		clearCompleted();

		expect(todoStore.todos()).toEqual([active]);
	});

	it('resets todo IDs for deterministic tests', () => {
		const first = addTodo('First');
		resetTodoIdsForTest(10);
		const second = addTodo('Second');

		expect(first.id).toBe(1);
		expect(second.id).toBe(10);
	});
});

describe('todoapp/store.js editTodo contract (C10/C11)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
		resetTodoIdsForTest();
	});

	it('reports a trimmed commit for a known ID with non-empty text', () => {
		const todo = addTodo('Original');

		const result = editTodo(todo.id, '  Renamed  ');

		expect(result).toEqual({ removed: false, id: todo.id, text: 'Renamed' });
		expect(todoStore.todos()).toEqual([{ id: todo.id, text: 'Renamed', completed: false }]);
	});

	it('preserves the ID and completed flag on commit', () => {
		const todo = addTodo('Done task');
		toggleTodo(todo.id);

		const result = editTodo(todo.id, 'Still done');

		expect(result).toEqual({ removed: false, id: todo.id, text: 'Still done' });
		expect(todoStore.todos()).toEqual([{ id: todo.id, text: 'Still done', completed: true }]);
	});

	it('reports a removal and deletes the todo for whitespace-only text', () => {
		const todo = addTodo('Delete me');

		const result = editTodo(todo.id, '   ');

		expect(result).toEqual({ removed: true, id: todo.id });
		expect(todoStore.todos()).toEqual([]);
	});

	it('reports a removal and deletes the todo for empty text', () => {
		const todo = addTodo('Delete me');

		const result = editTodo(todo.id, '');

		expect(result).toEqual({ removed: true, id: todo.id });
		expect(todoStore.todos()).toEqual([]);
	});

	it('deletes a completed todo when the committed text is blank', () => {
		const todo = addTodo('Delete me');
		toggleTodo(todo.id);

		const result = editTodo(todo.id, '  ');

		expect(result).toEqual({ removed: true, id: todo.id });
		expect(todoStore.todos()).toEqual([]);
	});

	it('returns null and leaves the store untouched for an unknown ID', () => {
		const todo = addTodo('Existing');

		const result = editTodo(999, 'Hijacked');

		expect(result).toBeNull();
		expect(todoStore.todos()).toEqual([todo]);
	});

	it('returns null and leaves the store untouched for an unknown ID with blank text', () => {
		const todo = addTodo('Existing');

		const result = editTodo(999, '   ');

		expect(result).toBeNull();
		expect(todoStore.todos()).toEqual([todo]);
	});

	it('leaves neighbouring todos and their order untouched on commit', () => {
		const first = addTodo('First');
		const second = addTodo('Second');
		const third = addTodo('Third');

		const result = editTodo(second.id, ' Second edited ');

		expect(result).toEqual({ removed: false, id: second.id, text: 'Second edited' });
		expect(todoStore.todos().map(({ id }) => id)).toEqual([first.id, second.id, third.id]);
		expect(todoStore.todos()).toEqual([
			first,
			{ id: second.id, text: 'Second edited', completed: false },
			third,
		]);
	});

	it('leaves neighbouring todos and their order untouched on blank commit', () => {
		const first = addTodo('First');
		const deleted = addTodo('Delete me');
		const third = addTodo('Third');

		const result = editTodo(deleted.id, '  ');

		expect(result).toEqual({ removed: true, id: deleted.id });
		expect(todoStore.todos()).toEqual([first, third]);
	});

	it('rejects a non-string text without deleting the todo', () => {
		const todo = addTodo('Original');

		expect(editTodo(todo.id)).toBeNull();
		expect(editTodo(todo.id, null)).toBeNull();
		expect(editTodo(todo.id, 42)).toBeNull();
		expect(editTodo(todo.id, { toString: () => 'Sneaky' })).toBeNull();

		expect(todoStore.todos()).toEqual([todo]);
	});
});
