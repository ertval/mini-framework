import { beforeEach, describe, expect, it } from 'vitest';
import {
	addTodo,
	clearCompleted,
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
