import { createEffect, createElement, dispose, registerEffect } from '../../framework/index.js';
import { editingId, FILTERS, todoStore, toggleAll } from '../store.js';
import { TodoItem } from './TodoItem.js';

/**
 * Stores references to the dynamic parts inside each todo `<li>`.
 *
 * A WeakMap lets the browser collect a row after it is removed from the DOM and
 * from the keyed list map.
 *
 * @type {WeakMap<HTMLLIElement, { toggle: HTMLInputElement, label: HTMLLabelElement, edit: HTMLInputElement }>}
 */
const todoItemParts = new WeakMap();

/**
 * Returns the todos that should be rendered for the current TodoMVC filter.
 *
 * The store always keeps the full todo array. Filtering happens only at render
 * time so switching back to "All" can show the same todo objects again.
 *
 * @returns {Array<{ id: number, text: string, completed: boolean }>} Todos visible under the active filter.
 */
function visibleTodos() {
	const filter = todoStore.filter();
	const todos = todoStore.todos();

	if (filter === FILTERS.ACTIVE) {
		return todos.filter(({ completed }) => !completed);
	}

	if (filter === FILTERS.COMPLETED) {
		return todos.filter(({ completed }) => completed);
	}

	return todos;
}

/**
 * Finds the first descendant with a specific class using manual traversal.
 *
 * The test DOM used by this project has known selector issues, so this avoids
 * selector-backed helpers while still keeping the production logic simple.
 *
 * @param {Element} root - Element to search inside.
 * @param {string} className - Class name to find.
 * @returns {Element | null} First matching descendant, or null when absent.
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

/**
 * Finds and caches the DOM parts that need updates inside an existing todo row.
 *
 * `TodoItem` creates the official row structure and event handlers. This helper
 * only reads that structure so keyed updates can avoid recreating unchanged rows.
 *
 * @param {HTMLLIElement} todoItem - Existing todo row created by `TodoItem`.
 * @returns {{ toggle: HTMLInputElement, label: HTMLLabelElement, edit: HTMLInputElement }} Cached row parts.
 */
function getTodoItemParts(todoItem) {
	const cachedParts = todoItemParts.get(todoItem);

	if (cachedParts !== undefined) {
		return cachedParts;
	}

	const toggle = findByClassName(todoItem, 'toggle');
	const view = findByClassName(todoItem, 'view');
	const label = view !== null ? (view.getElementsByTagName('label')[0] ?? null) : null;
	const edit = findByClassName(todoItem, 'edit');

	if (toggle === null || label === null || edit === null) {
		throw new Error('MainSection: TodoItem row is missing required TodoMVC parts');
	}

	const parts = {
		toggle,
		label,
		edit,
	};

	todoItemParts.set(todoItem, parts);

	return parts;
}

/**
 * Writes `className` onto a row only when the live class attribute differs.
 *
 * Comparing against the DOM rather than a cached snapshot keeps the row
 * self-healing: if something else (an edit-mode transition, a test, a browser
 * quirk) has already changed the class, the next sync still restores it.
 *
 * @param {HTMLLIElement} todoItem - Existing keyed todo row.
 * @param {string} className - Desired class string, or `''` to remove the attribute.
 */
function syncRowClass(todoItem, className) {
	if (className === '') {
		if (todoItem.hasAttribute('class')) {
			todoItem.removeAttribute('class');
		}
		return;
	}

	if (todoItem.getAttribute('class') !== className) {
		todoItem.className = className;
	}
}

/**
 * Writes the completion state of a row's `.toggle` checkbox only when it differs.
 *
 * The IDL property and the content attribute are tracked separately because the DOM
 * ignores attribute writes once the user has interacted with the checkbox.
 *
 * @param {HTMLInputElement} toggle - The row's `.toggle` checkbox.
 * @param {boolean} completed - Desired completion state.
 */
function syncRowChecked(toggle, completed) {
	if (toggle.checked !== completed) {
		toggle.checked = completed;
	}

	if (completed) {
		if (toggle.getAttribute('checked') !== 'true') {
			toggle.setAttribute('checked', 'true');
		}
	} else if (toggle.hasAttribute('checked')) {
		toggle.removeAttribute('checked');
	}
}

/**
 * Updates the DOM properties that can change for an existing todo row.
 *
 * Every write is guarded by an equality check against the live DOM, so a no-op
 * change on a row costs zero DOM mutations. Toggling one todo in a 100-row list
 * therefore writes a constant number of properties instead of rewriting all of
 * them, and text nodes are no longer destroyed and recreated on every update.
 *
 * Active todos intentionally remove the class attribute instead of leaving
 * `class=""`, which keeps the generated markup closer to TodoMVC examples.
 * While `isEditing` is true the `.edit` value is left alone so the user's
 * pending text is not clobbered by unrelated store updates.
 *
 * @param {HTMLLIElement} todoItem - Existing keyed todo row.
 * @param {{ id: number, text: string, completed: boolean }} todo - Latest todo state.
 * @param {boolean} isEditing - True when this row is the active edit target.
 */
function updateTodoItem(todoItem, todo, isEditing) {
	const parts = getTodoItemParts(todoItem);

	const classNames = [];
	if (todo.completed) classNames.push('completed');
	if (isEditing) classNames.push('editing');

	syncRowClass(todoItem, classNames.join(' '));
	syncRowChecked(parts.toggle, todo.completed);

	if (parts.label.textContent !== todo.text) {
		parts.label.textContent = todo.text;
	}

	if (!isEditing) {
		if (parts.edit.value !== todo.text) {
			parts.edit.value = todo.text;
		}
		if (parts.edit.getAttribute('value') !== todo.text) {
			parts.edit.setAttribute('value', todo.text);
		}
	}
}

/**
 * Reconciles `.todo-list` children by stable todo ID.
 *
 * Existing rows are updated and moved only when needed, so adding or toggling
 * one todo does not recreate every existing `<li>`.
 *
 * @param {HTMLUListElement} todoList - Stable list container.
 * @param {Array<{ id: number, text: string, completed: boolean }>} todos - Latest todo state.
 * @param {number | null} currentEditingId - Stable ID of the row currently in edit mode, or null when none.
 * @param {Map<number, HTMLLIElement>} nodesById - Existing keyed row nodes.
 */
function syncTodoList(todoList, todos, currentEditingId, nodesById) {
	const currentIds = new Set(todos.map(({ id }) => id));

	for (const [id, node] of nodesById) {
		if (!currentIds.has(id)) {
			// `dispose` (not `node.remove()`) detaches the row: it stops every
			// reactive effect registered in the row's subtree first, so the signal
			// no longer holds a strong reference to the detached node. A later
			// signal write would otherwise mutate dead rows forever.
			dispose(node);
			nodesById.delete(id);
		}
	}

	for (const [index, todo] of todos.entries()) {
		let node = nodesById.get(todo.id);
		if (node === undefined) {
			node = TodoItem(todo);
			nodesById.set(todo.id, node);
		}

		updateTodoItem(node, todo, todo.id === currentEditingId);

		if (todoList.children[index] !== node) {
			todoList.insertBefore(node, todoList.children[index] ?? null);
		}
	}
}

/**
 * Keeps the visible list aligned with the current todo signal.
 *
 * The `<ul>` stays in place so list item controls and reactive effects remain
 * attached while only child rows are added, removed, or moved.
 *
 * @param {HTMLUListElement} todoList - Stable `.todo-list` element to update.
 */
function bindTodoList(todoList) {
	// The map lives beside the effect so repeated signal updates can reuse keyed rows.
	const nodesById = new Map();
	// Tracked across runs so focus only fires on the transition into edit mode,
	// not on every unrelated store update that re-syncs the list.
	let previousEditingId = null;

	const stop = createEffect(() => {
		const currentEditingId = editingId();
		const todos = visibleTodos();
		syncTodoList(todoList, todos, currentEditingId, nodesById);

		if (currentEditingId !== null && currentEditingId !== previousEditingId) {
			const node = nodesById.get(currentEditingId);
			if (node !== undefined) {
				const parts = getTodoItemParts(node);
				const todo = todos.find(({ id }) => id === currentEditingId);
				if (todo !== undefined) {
					// Seed the input with the committed text so the user starts editing
					// from the current value, not whatever was last typed and discarded.
					parts.edit.value = todo.text;
					parts.edit.setAttribute('value', todo.text);
				}
				parts.edit.focus();
			}
		}

		previousEditingId = currentEditingId;
	});
	registerEffect(todoList, stop);
}

/**
 * Reports whether every existing todo is completed.
 *
 * `todoStore.todos()` is read inside a reactive binding, so the returned value
 * re-evaluates whenever the todos signal changes. The empty case returns false
 * so `#toggle-all` is never checked while there is nothing to mark complete.
 *
 * @returns {boolean} True when at least one todo exists and all are completed.
 */
function areAllTodosCompleted() {
	const todos = todoStore.todos();

	return todos.length > 0 && todos.every(({ completed }) => completed);
}

/**
 * Keeps the `#toggle-all` checkbox in sync with the store.
 *
 * The `checked` IDL property is written directly instead of relying on a
 * declarative `checked` attribute binding. Attribute writes are ignored once the
 * user has interacted with the checkbox — the DOM's dirty checkedness flag then
 * owns the property — so an attribute-based binding would silently stop tracking
 * the store after the first real click. Writing the property is authoritative in
 * every environment.
 *
 * @param {HTMLInputElement} toggleAllInput - The `#toggle-all` checkbox element.
 */
function bindToggleAllChecked(toggleAllInput) {
	const stop = createEffect(() => {
		toggleAllInput.checked = areAllTodosCompleted();
	});

	registerEffect(toggleAllInput, stop);
}

/**
 * Handles a change on the `#toggle-all` checkbox.
 *
 * The checkbox is a controlled input, so the store is the source of truth: the
 * new value is passed to `toggleAll` and the reactive `checked` effect restores
 * the box to whatever state the store actually ended up in.
 *
 * @param {Event} event - Change event emitted by `#toggle-all`.
 */
function handleToggleAllChange(event) {
	toggleAll(event.currentTarget.checked);
}

/**
 * Builds the inline style object that controls `.main` visibility.
 *
 * TodoMVC keeps the section in the DOM for structure compliance but hides it
 * when there is nothing to list; only its display style changes.
 *
 * @returns {{ display: string }} Style object consumed by `createElement`.
 */
function mainVisibilityStyle() {
	return {
		display: todoStore.todos().length > 0 ? '' : 'none',
	};
}

/**
 * Builds the main TodoMVC list area.
 *
 * The list is bound to todo state and filter state. Filtering chooses which
 * todos are rendered without changing the underlying todo array.
 */
export function MainSection() {
	const todoList = createElement('ul', { class: 'todo-list' });
	const toggleAllInput = createElement('input', {
		id: 'toggle-all',
		class: 'toggle-all',
		type: 'checkbox',
		onChange: handleToggleAllChange,
	});

	bindTodoList(todoList);
	bindToggleAllChecked(toggleAllInput);

	return createElement(
		'section',
		{ class: 'main', style: mainVisibilityStyle },
		toggleAllInput,
		createElement('label', { for: 'toggle-all' }, 'Mark all as complete'),
		todoList,
	);
}
