import { beforeEach, describe, expect, it } from 'vitest';
import {
	addTodo,
	clearCompleted,
	FILTERS,
	removeTodo,
	todoStore,
	toggleAll,
	toggleTodo,
} from '../src/todoapp/store.js';

describe('todoapp/store.js (C02)', () => {
	beforeEach(() => {
		todoStore.setTodos([]);
		todoStore.setFilter(FILTERS.ALL);
	});

	it('starts with an empty todo list and the all filter', () => {
		expect(todoStore.todos()).toEqual([]);
		expect(todoStore.filter()).toBe(FILTERS.ALL);
	});

	it('adds a trimmed active todo', () => {
		const todo = addTodo('  Learn signals  ');

		expect(todo).toMatchObject({
			text: 'Learn signals',
			completed: false,
		});
		expect(typeof todo.id).toBe('number');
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

		removeTodo(first.id);

		expect(todoStore.todos()).toEqual([second]);
	});

	it('toggles one todo completion state by ID', () => {
		const first = addTodo('First');
		const second = addTodo('Second');

		toggleTodo(first.id);

		expect(todoStore.todos()).toEqual([
			{
				...first,
				completed: true,
			},
			second,
		]);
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
});
