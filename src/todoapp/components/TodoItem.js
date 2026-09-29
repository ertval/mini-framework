import { createElement } from '../../framework/index.js';
<<<<<<< HEAD
import { editingId, editTodo, removeTodo, setEditingId, toggleTodo } from '../store.js';
=======
import { editingId, editTodo, removeTodo, setEditingId, todoStore, toggleTodo } from '../store.js';
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9

const ENTER_KEY = 'Enter';
const ESCAPE_KEY = 'Escape';

/**
 * Handles a checkbox change for one todo item.
 *
 * The store owns the actual state change, so the component only passes the
 * stable todo ID instead of mutating the todo object directly.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 */
function handleTodoToggle(id) {
	toggleTodo(id);
}

/**
 * Handles the destroy button for one todo item.
 *
 * Removing by ID keeps the UI independent from the todo's current array index,
 * which can change after filtering or deleting other todos.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 */
function handleTodoDestroy(id) {
	removeTodo(id);
}

/**
 * Handles the double-click that puts one todo row into edit mode.
 *
 * Edit mode is a single, application-wide UI flag, so this only marks the active
 * ID. The actual `.editing` class and `.edit` focus are applied by `MainSection`
 * as part of the reactive list sync — that way the transition still works after
 * filter changes or other re-renders.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 */
function handleTodoStartEdit(id) {
	setEditingId(id);
}

/**
 * Saves the `.edit` buffer for one todo row and leaves edit mode.
 *
 * The store owns the text (including the trim-and-delete rule), and `MainSection`
 * reacts to `editingId` by dropping `.editing` and rewriting the label, so this
 * never touches the DOM itself.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 * @param {string} rawValue - Current `.edit` input value.
 */
function handleEditCommit(id, rawValue) {
	editTodo(id, rawValue);
	setEditingId(null);
}

/**
 * Discards the `.edit` buffer for one todo row and leaves edit mode.
 *
<<<<<<< HEAD
 * Cancellation is deliberately read-only against the store: no action is called
 * and no DOM is written here. The caller already prevents the default and stops
 * propagation on the keydown; this only resets the shared `editingId` flag.
 *
 * Re-seeding `.edit` with the committed text is not this handler's job — the
 * reactive list effect in `MainSection` writes `parts.edit.value = todo.text` on
 * the very same `setEditingId(null)` transition, because the row is no longer the
 * editing target. Writing it here as well would be dead code that is immediately
 * overwritten.
 */
function handleEditCancel() {
=======
 * Cancellation is read-only against the store: the pending text is thrown away
 * and the input is re-seeded with the committed text so a later blur cannot
 * accidentally commit the abandoned value.
 *
 * @param {number} id - Stable todo ID from the TodoMVC store.
 * @param {HTMLInputElement} input - `.edit` input of the row leaving edit mode.
 */
function handleEditCancel(id, input) {
	const todo = todoStore.todos().find((candidate) => candidate.id === id);

	if (todo !== undefined) {
		input.value = todo.text;
	}

>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
	setEditingId(null);
}

/**
 * Routes key presses from the `.edit` input to commit or cancel.
 *
 * Edit mode is a single application-wide flag, so every key press is ignored
 * unless it belongs to the row that is actually being edited. That guard is what
 * makes the blur that follows a commit or a cancel a no-op instead of a second
 * write.
 *
 * @param {KeyboardEvent} event - Native keydown event from the `.edit` input.
 * @param {number} id - Stable todo ID from the TodoMVC store.
 * @param {HTMLInputElement} input - `.edit` input receiving the key press.
 */
function handleEditKeyDown(event, id, input) {
	if (editingId() !== id) {
		return;
	}

	if (event.key === ENTER_KEY) {
		event.preventDefault();
		handleEditCommit(id, input.value);
		return;
	}

	if (event.key === ESCAPE_KEY) {
		event.preventDefault();
		event.stopPropagation();
<<<<<<< HEAD
		handleEditCancel();
=======
		handleEditCancel(id, input);
>>>>>>> 26ff76d28f0fe98103ea130b1d70369e887409e9
	}
}

/**
 * Builds the official TodoMVC DOM structure for a single todo row.
 *
 * C04 wired the checkbox and destroy button. C09 adds the double-click on the
 * `<label>` that enters edit mode; the `.editing` class on the `<li>` and the
 * focus transition for `.edit` are driven from `MainSection` so they survive
 * filter changes and other re-renders. C10 and C11 add the `.edit` key and blur
 * bindings that commit (Enter or blur) or cancel (Escape) that edit mode.
 *
 * @param {{ id: number, text: string, completed: boolean }} todo - Todo data from the shared store.
 * @returns {HTMLLIElement} A TodoMVC `<li>` item.
 */
export function TodoItem(todo) {
	return createElement(
		'li',
		{ class: todo.completed ? 'completed' : null },
		createElement(
			'div',
			{ class: 'view' },
			createElement('input', {
				class: 'toggle',
				type: 'checkbox',
				checked: todo.completed,
				onChange: () => handleTodoToggle(todo.id),
			}),
			createElement('label', { onDblClick: () => handleTodoStartEdit(todo.id) }, todo.text),
			createElement('button', {
				class: 'destroy',
				onClick: () => handleTodoDestroy(todo.id),
			}),
		),
		createElement('input', {
			class: 'edit',
			value: todo.text,
			onKeyDown: (event) => handleEditKeyDown(event, todo.id, event.currentTarget),
			onBlur: (event) => {
				if (editingId() === todo.id) {
					handleEditCommit(todo.id, event.currentTarget.value);
				}
			},
		}),
	);
}
