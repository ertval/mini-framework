---
title: Overview
---

# mini-framework Overview

`mini-framework` is a zero-dependency JavaScript micro-framework designed for building high-performance, reactive user interfaces. It prioritizes **Fine-Grained Reactivity** over Virtual DOM (VDOM) diffing, resulting in surgical DOM updates scoped to direct subscribers.

## Core Philosophy: No Virtual DOM

Unlike popular frameworks that use a Virtual DOM to compare and patch trees, `mini-framework` creates real DOM nodes immediately. By binding **Signals** directly to specific DOM properties or text nodes, the framework ensures that when state changes, **only** the affected node is touched. 

### Why this matters:
- **Zero Reconciliation Overhead**: No heavy tree-walking or object-comparison logic runs during updates.
- **Direct-Subscriber Updates**: Update cost scales with the number of direct subscribers, not the size of the component tree.
- **Predictable Performance**: Updates are synchronous and surgical, making the framework ideal for both high-frequency workloads (like games) and complex business logic.

## Key Features

- **Direct DOM Abstraction**: A declarative `createElement` API that returns standard `HTMLElement` objects, allowing seamless integration with any native browser API.
- **Fine-Grained Reactivity**: State management via Signals (`createSignal`) and Effects (`createEffect`) that automatically track dependencies without manual subscription management.
- **Surgical Updates**: Reactive bindings for attributes and text nodes ensure that only the minimum necessary part of the DOM is updated on state change.
- **Inversion of Control**: A centralized bootstrapper (`createApp`) that manages the root application lifecycle and automatic resource cleanup.
- **Declarative Events**: Template-level event binding with `on*` attributes, providing a clean separation between UI structure and logic.
- **Hash Routing**: A built-in router that synchronizes URL fragments with reactive state, enabling robust SPA navigation.
- **Decoupled Messaging**: A lightweight `EventBus` for cross-component communication without prop-drilling or complex context trees.

---

## Internal Mechanics: How it Works

The magic of `mini-framework` lies in its **Fine-Grained Dependency Tracking**.

### 1. Dependency Discovery
When a `createEffect` block is executed, it pushes itself onto a global "current effect" stack. If any **Signal** is "read" (by calling its getter) during this execution, the Signal detects the active effect and adds it to its internal subscriber list.

### 2. Automatic Cleanup
Effects automatically track their own dependencies. Before an effect reruns, it clears its previous subscriptions to ensure that if a branch in your logic changes (e.g., a conditional `if`), old dependencies don't cause unnecessary updates.

### 3. Surgical DOM Binding
When you pass a signal or a reactive function to `createElement`, the framework internally wraps that binding in a specialized effect. This effect is uniquely tied to that specific DOM attribute or text node. When the underlying signal changes, the effect fires and performs a direct, targeted update to the DOM property.

### 4. Application Lifecycle
The `createApp` bootstrapper manages the "Inversion of Control" loop. It instantiates the root component, mounts it, and returns an `unmount` method. This method is critical for performance as it automatically stops all reactive effects in the entire application subtree, preventing memory leaks.

---

## Getting Started

Initialize your project and start the development server using Bun:

```bash
bun install
bun run dev
```

---

## 1. Abstracting the DOM

The framework uses `createElement` to build DOM structures. It returns a standard `HTMLElement`.

### Creating Elements and Nesting
Elements can be nested to form complex trees. `createElement` accepts a tag name, an attributes object, and any number of children (strings, numbers, or other elements).

```javascript
import { createElement } from '../src/framework/index.js';

const header = createElement(
  'header',
  { className: 'header' },
  createElement('h1', {}, 'todos'),
  createElement('input', {
    className: 'new-todo',
    placeholder: 'What needs to be done?',
    autofocus: true
  })
);

mount(header, document.querySelector('#app'));
```

### Attributes and Styles
Standard HTML attributes, IDs, and classes (`className`) are passed through the options object. Falsy values remove the attribute, otherwise the value is stringified (so boolean attributes like `checked` or `disabled` work by presence).

### Declarative Event Binding
Events are bound using the `on*` convention. These are converted to real `addEventListener` calls on the element.

```javascript
import { createElement } from '../src/framework/index.js';

const button = createElement(
  'button',
  { onClick: () => console.log('Button clicked!') },
  'Submit'
);
```

---

## 2. State Management (Signals)

Reactivity is powered by Signals. A Signal is a wrapper around a value that tracks who is reading it.

### `createSignal`
Returns a `[getter, setter]` pair. 

```javascript
import { createSignal } from '../src/framework/index.js';

const [count, setCount] = createSignal(0);

// Update state
setCount(count() + 1);
setCount(prev => prev + 1);
```

### `createEffect`
Automatically tracks dependencies. If a signal is read inside an effect, the effect will rerun whenever that signal changes.

```javascript
import { createEffect } from '../src/framework/index.js';

const [count, setCount] = createSignal(0);

createEffect(() => {
  console.log(`Current count is: ${count()}`);
});
```

When creating effects outside `createElement`, register them for cleanup: `registerEffect(listEl, createEffect(() => console.log(count())));`

### Surgical DOM Updates
Passing a function (or a signal getter) as an attribute or child to `createElement` creates a reactive binding. Only that specific attribute or text node will update when the signal changes.

```javascript
import { createSignal, createElement } from '../src/framework/index.js';

const [label, setLabel] = createSignal('Hello');

// The text node inside <span> is reactive
const el = createElement('span', {}, label); 

setLabel('World'); // Only the text node changes; <span> is preserved.
```

### `createStore`
A helper to manage multiple signals as a single object. It maps keys to getters and generates `setKey` setters.

```javascript
import { createStore } from '../src/framework/index.js';

const store = createStore({ todos: [], filter: 'all' });

console.log(store.todos()); // Getter
store.setTodos([{ id: 1, text: 'Task' }]); // Setter
```

---

## 3. Routing

The router synchronizes the URL hash with application state.

### `createRouter`
Maps hash fragments to callback functions.

```javascript
import { createRouter } from '../src/framework/index.js';

const [filter, setFilter] = createSignal('all');

const router = createRouter({
  '/': () => setFilter('all'),
  '/active': () => setFilter('active'),
  '/completed': () => setFilter('completed')
});

router.start();
```

### `createRouterSignalSync`
A specialized utility that directly updates a signal based on the current route.

```javascript
import { createRouterSignalSync } from '../src/framework/index.js';

const router = createRouterSignalSync({
  set: setFilter,
  map: {
    '/': 'all',
    '/active': 'active',
    '/completed': 'completed',
  },
});
```

---

## 4. Event Handling (EventBus)

For application-level events that don't bubble through the DOM (like clearing todos), use the `EventBus`.

```javascript
import { EventBus } from '../src/framework/index.js';

// Subscribe
const onClear = () => {
  console.log('Clearing all data...');
};

EventBus.on('app:clear', onClear);

// Emit
EventBus.emit('app:clear');

// Unsubscribe
EventBus.off('app:clear', onClear);
```

---

## 5. Application Lifecycle (`createApp`)

`createApp` is the entry point for your application. It implements **Inversion of Control**: you provide the root component and container, and the framework manages the mounting and cleanup.

```javascript
import { createApp, createElement } from '../src/framework/index.js';

const app = createApp({
  root: () => createElement('div', {}, 'Root Component'),
  container: document.querySelector('#app')
});

// To stop the app and cleanup all reactive effects:
app.unmount();
```
---

## 6. Router Signal Sync: A Closer Look

The `createRouterSignalSync` utility is a convenient way to bind URL hash paths directly to a signal. It abstracts away the manual callback management of `createRouter` and ensures that your signal always reflects the current route.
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

---

## Reference API

| API | Description |
|-----|-------------|
| `createElement(tag, attrs, ...children)` | Creates a real DOM element with reactive bindings. |
| `mount(element, container)` | Appends an element to a container. |
| `createSignal(initial)` | Returns a reactive getter/setter pair. |
| `createEffect(fn)` | Runs a function and reruns it when its signal dependencies change. Example: `registerEffect(el, createEffect(() => update(el)));` |
| `registerEffect(element, stop)` | Registers an effect stop function for cleanup during unmount. |
| `createStore(initial)` | Creates a signal-based store from a plain object. |
| `createRouter(routes)` | Simple hash router with manual callbacks. |
| `createRouterSignalSync(options)` | Syncs hash routes directly to a signal. |
| `EventBus` | Global pub/sub for decoupled messaging. |
| `createApp(options)` | Bootstraps and manages the application lifecycle. |
