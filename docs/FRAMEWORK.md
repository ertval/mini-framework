---
title: Overview
---

# Overview

`mini-framework` is a zero-dependency JavaScript micro-framework for building reactive user interfaces on the web. It uses fine-grained reactivity and direct DOM composition to turn declarative structures...

```javascript
import { createApp, createSignal } from './framework/index.js';
import { TodoApp } from './components/TodoApp.js';

const [todos, setTodos] = createSignal([]);

createApp({
	root: TodoApp,
	container: document.querySelector('.todoapp'),
	store: { todos, setTodos }
});
```

...into surgical, tightly optimized, VDOM-free DOM updates.

You can use it to build anything on the web, from standalone components to complete applications like the TodoMVC reference app, and everything in between.

These pages serve as reference documentation. If you're new to `mini-framework`, we recommend starting with the overview provided here and returning as you have questions or implementation needs.

## How it works (The Lifecycle)

Unlike frameworks that use a Virtual DOM (VDOM) and diffing algorithms, `mini-framework` operates on the **Fine-Grained Reactivity** principle. Here is the typical workflow:

1.  **Instantiation**: `createElement` builds real DOM nodes immediately. 
2.  **State Definition**: `createSignal` creates reactive getters and setters.
3.  **Dependency Tracking**: When a Signal is used inside a `createEffect` (or a DOM attribute/text node), the framework automatically registers a dependency.
4.  **Surgical Updates**: When a Signal's value changes, **only** the specific functions or DOM properties that depend on it are re-executed. 
5.  **Inversion of Control**: `createApp` orchestrates the mount point, bridging your reactive state and components to the document.

The result is extreme performance: the framework never re-renders your entire application. It only touches the exact node that needs to change.

## Getting started

Add the required tooling and start your application dev server using Bun:

```bash
bun install
bun run dev
```

## Template syntax

In `mini-framework`, your "templates" are pure JavaScript functions using `createElement`. 

### Basic Elements
```javascript
import { createElement } from './framework/index.js';

// Simple text content
const title = createElement('h1', {}, 'todos');
```

### Attributes and Styles
Attach regular HTML attributes, IDs, and classes through the options object:
```javascript
const input = createElement('input', {
	class: 'new-todo',
	id: 'todo-input',
	placeholder: 'What needs to be done?',
	autofocus: true
});
```

### Event Handling
Events are bound using the `on*` convention (e.g., `onClick`, `onInput`, `onKeydown`):
```javascript
const button = createElement(
	'button',
	{ onClick: () => console.log('Action triggered!') },
	'Add Todo'
);
```

### Nesting Elements
Elements can be nested to form complex trees. `createElement` accepts a variable number of children:
```javascript
const header = createElement(
	'header',
	{ class: 'header' },
	createElement('h1', {}, 'todos'),
	createElement('input', { class: 'new-todo', placeholder: 'New task' })
);
```

## Reactivity (Signals and Effects)

Signals are the source of truth in your application. They represent values that can change over time.

### Using Signals
```javascript
import { createSignal, createEffect } from './framework/index.js';

const [count, setCount] = createSignal(0);

// createEffect runs immediately and whenever 'count' changes
createEffect(() => {
	console.log(`The count is now: ${count()}`);
});

// Update the state
setCount(count() + 1);
setCount(prev => prev + 1);
```

### Reactive DOM
The power of `mini-framework` comes from passing Signals directly to `createElement`. The DOM will update automatically without manual intervention:
```javascript
const [label, setLabel] = createSignal('Initial Text');

const el = createElement('div', {}, label); // Text node is now reactive
setLabel('New Content'); // The DOM updates instantly
```

## Routing

The built-in router parses the hash portion of the URL and fires callbacks, allowing you to synchronize your UI with the browser's history:

```javascript
import { createRouter } from './framework/index.js';

const router = createRouter({
	'/': () => setFilter('all'),
	'/active': () => setFilter('active'),
	'/completed': () => setFilter('completed')
});

router.start();
```

Only **plain objects** are accepted for `routes` (not arrays). Each value must be a **function** if you want it to run when that path matches; other types are skipped. In non-production builds, a **warning** is logged when a path key exists but its value is not a function, which helps catch wiring mistakes early.

### Router Signal Sync (`createRouterSignalSync`)

When you want routing to directly drive a piece of reactive state (for example, a TodoMVC-style `filter`), use `createRouterSignalSync`. It maps hash paths to values and writes the matched value into your signal via the provided setter.

```javascript
import { createRouterSignalSync, createSignal } from './framework/index.js';

const [filter, setFilter] = createSignal('all');

const router = createRouterSignalSync({
	set: setFilter,
	map: {
		'/': 'all',
		'/active': 'active',
		'/completed': 'completed',
	},
});

router.start();
```

- **Input validation**: `set` must be a function, and `map` must be a plain object.
- **Unknown hashes**: if the current hash path is not present in `map` and you provide a `'/': ...` entry, the router will **fall back** to `#/` and the `'/': ...` value will be written to your signal. If you do not provide `'/': ...`, unknown hashes remain a no-op.

#### Example: routing the TodoMVC filter

The TodoMVC demo wires its `filter` slice of a `createStore` directly to the URL hash. Calling `router.start()` before mounting guarantees the correct filter is selected on the very first render, even when the page is opened on `#/active` or `#/completed`. Browser back/forward navigation reuses the same hashchange path:

```javascript
import { createRouterSignalSync, createStore, mount } from './framework/index.js';
import { App } from './App.js';

const store = createStore({
	todos: [],
	filter: 'all', // 'all' | 'active' | 'completed'
});

const router = createRouterSignalSync({
	set: store.setFilter,
	map: {
		'/': 'all',
		'/active': 'active',
		'/completed': 'completed',
	},
});

// Start before mount so the filter signal is correct before the first render.
router.start();
mount(App(), document.querySelector('#app'));
```

Filter links inside the app only need their `href` attribute set (`#/`, `#/active`, `#/completed`); the router handles the rest, keeping URL hash as the single source of truth for filter state.

## Messaging (EventBus)

For communication between distant components or decoupling business logic from the UI, use the global `EventBus`:

```javascript
import { EventBus } from './framework/index.js';

// Listen for custom events
EventBus.on('todo:clear-completed', () => {
	// Logic to remove todos
});

// Emit events from anywhere
EventBus.emit('todo:clear-completed');
```

## Advanced: ECS and Game Design

For high-frequency workloads (like games) where reactive DOM updates might be too frequent, `mini-framework` provides an optional ECS (Entity-Component-System) extension.

### Performance Philosophy
- **Mutable Hot-Paths**: For simulation logic (physics, movement), use in-place mutation to avoid Garbage Collection (GC) pauses.
- **Batched Rendering**: Sync state to the DOM once per frame within the `render` callback.
- **Hybrid Reactivity**: Use Signals for the static UI (Menus, Scoreboards) and direct DOM references for high-motion entities.

- **`fixedUpdate`**: Deterministic simulation loop.
- **`render`**: Batched commit of entity states to the DOM.
- **Reactive UI**: Stays responsible for static shell and HUD elements.

For more details, see [HIGH-FREQUENCY-ARCHITECTURE.md](./HIGH-FREQUENCY-ARCHITECTURE.md).

## Reference API

| API | Description |
|-----|-------------|
| `createElement(tag, attrs, ...children)` | Create and return a DOM element with nested children. |
| `createSignal(initialValue)` | Create a reactive getter/setter pair. |
| `createEffect(fn)` | Run `fn` and rerun it when tracked signals change. |
| `createStore(initialState)` | Optional higher-level store built on top of signals. |
| `createRouter(routes)` | Register hash routes and start route handling. |
| `createApp(options)` | Bootstrap the root app into a container. |
| `EventBus` | App-level pub/sub event system. |
| `ECSWorld / createLoop` | Optional performance helpers for fixed-step loops. |
