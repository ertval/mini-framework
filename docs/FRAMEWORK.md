# ⚡️ mini-framework — Documentation

> **Version:** 1.0  
> **Purpose:** User guide and API reference for the mini-framework.

---

## 1. Overview

**mini-framework** is a zero-dependency, modern JavaScript library for building user interfaces. It uses a Virtual DOM reconciler to efficiently update the real DOM, paired with a centralized state store and a hash-based router.

### Core Features
- **Virtual DOM**: High-performance UI updates via `diff` and `patch`.
- **Reactive Store**: Simplified state management with immutable updates.
- **Hash Router**: Synchronization between application state and URL hashes.
- **Event Bus**: Decoupled component-to-component communication.

---

## 2. Getting Started

### Installation
Clone the repository and install development dependencies:

```bash
bun install
```

### Basic App Setup
Use `createApp` to initialize your application:

```javascript
import { createApp, createStore } from './framework/index.js';
import { TodoApp } from './components/TodoApp.js';

const store = createStore({ todos: [] });

createApp({
  root: TodoApp,
  container: document.querySelector('.todoapp'),
  store: store
});
```

---

## 3. Creating Elements (Virtual DOM)

The framework uses the `createElement` function to define UI structures.

### Creating an Element
```javascript
import { createElement } from './framework/index.js';

const vnode = createElement('h1', { class: 'title' }, 'Hello World');
```

### Adding Attributes
Attributes like `class`, `id`, `placeholder`, and boolean attributes (`checked`, `disabled`) are passed in the second argument.

```javascript
const input = createElement('input', { 
  class: 'new-todo', 
  placeholder: 'What needs to be done?',
  autofocus: true 
});
```

### Nesting Elements
Elements can be nested by passing child VNodes as additional arguments.

```javascript
const list = createElement('ul', { class: 'todo-list' },
  createElement('li', {}, 'Item 1'),
  createElement('li', {}, 'Item 2')
);
```

---

## 4. Event Handling

### Declarative DOM Events
Attach event listeners directly to VNodes using `on*` attributes.

```javascript
const button = createElement('button', { 
  onClick: () => console.log('Clicked!') 
}, 'Add Todo');
```

### Application Event Bus
For non-DOM communication, use the global singleton `eventBus`.

```javascript
import { eventBus } from './framework/index.js';

// Subscribe
eventBus.on('todo:added', (todo) => alert(`Added: ${todo.text}`));

// Emit
eventBus.emit('todo:added', { text: 'Learn mini-framework' });
```

---

## 5. How It Works

### The Reconciliation Cycle
1. **State Change**: When `store.setState()` is called, the store notifies the `createApp` loop.
2. **Re-render**: The root component's `render()` method is called to generate a new Virtual DOM tree.
3. **Diffing**: The framework compares the new tree with the previous one (`diff`) to find changes.
4. **Patching**: Only the specific changes (patches) are applied to the real DOM (`patch`), ensuring high performance.

### Inversion of Control
As a framework, **mini-framework** controls the application lifecycle. You provide the components and state, and the framework determines when and how to update the DOM.

---

## 6. API Reference

| Function | Description |
|----------|-------------|
| `createElement(tag, attrs, ...children)` | Creates a Virtual DOM node. |
| `createStore(initialState)` | Initializes a reactive state store. |
| `createRouter(routes)` | Sets up hash-based routing. |
| `createApp({ root, container, store })` | Starts the application loop. |
| `eventBus` | Singleton for application-level events. |
