# Software Design Specification (SDS) — mini-framework

> **Project:** mini-framework
> **Date:** 2026-04-14
> **Purpose:** Technical implementation guide containing architecture, API contracts, and usage examples.
> **Note:** Reference this document alongside `AGENTS.md` and `docs/PRD.md`.

---

## 1. Architecture Overview

```text
┌──────────────────────────────────────────────────────┐
│                  User Application                     │
│              (TodoMVC / any app)                      │
├──────────────────────────────────────────────────────┤
│                mini-framework API                     │
│  ┌────────────┐ ┌────────┐ ┌───────┐ ┌────────────┐ │
│  │ createElement│ │ Router │ │ Store │ │ EventBus   │ │
│  │ & VNode     │ │        │ │       │ │            │ │
│  └─────┬──────┘ └───┬────┘ └──┬────┘ └─────┬──────┘ │
│        │             │         │             │        │
│  ┌─────▼─────────────▼─────────▼─────────────▼──────┐│
│  │              Reconciler (diff / patch)            ││
│  └─────────────────────┬────────────────────────────┘│
│                        │                              │
│  ┌─────────────────────▼────────────────────────────┐│
│  │                 Real DOM                          ││
│  └───────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────┘
```

---

## 2. Technical Implementation Details

### 2.1 DOM Abstraction & Virtual DOM

The framework relies on a Virtual DOM. Instead of interacting with the real DOM directly, developers create and manage lightweight JavaScript objects (VNodes). The framework then reconciles (`diff` and `patch`) these against the real DOM.

#### VNode Object Schema

A Virtual DOM node is a plain JavaScript object representing an HTML element.

```javascript
{
  tag: 'div',          // string | null (null = text node wrapper)
  attrs: { class: 'foo', onClick: fn, 'data-id': '123' },
  children: [
    'Hello',           // text node (internally handled)
    { tag: 'span', attrs: {}, children: [] }
  ]
}
```

#### The `createElement` API

The primary way to generate VNodes is through the `createElement` factory function.

```javascript
export function createElement(tag, attrs, ...children) {
  // Ensure children is a flat array; handle nested arrays and filter out null/undefined
  // NOTE: Text nodes are represented as raw strings in the children array.
  return { tag, attrs: attrs || {}, children: children.flat(Infinity).filter(c => c != null) };
}

// Example usage:
const vnode = createElement('div', { class: 'container' }, 
  createElement('span', null, 'Hello World')
);
```

#### Low-Level Rendering: `render` and `mount`

While `createApp` is the preferred entry point, the framework provides low-level functions for manual DOM control.

```javascript
/**
 * @param {VNode} vnode
 * @returns {HTMLElement|Text}
 */
export function render(vnode) { /* Implementation */ }

/**
 * @param {VNode} vnode
 * @param {HTMLElement} container
 */
export function mount(vnode, container) {
  const el = render(vnode);
  container.appendChild(el);
}
```

#### JSON Representation of DOM

For clarification, an HTML structure like:

```html
<div class="nameSubm">
  <input type="text" placeholder="Insert Name" />
  <input type="submit" placeholder="Submit" />
</div>
```

Corresponds internally to:

```json
{
  "tag": "div",
  "attrs": { "class": "nameSubm" },
  "children": [
    { "tag": "input", "attrs": { "type": "text", "placeholder": "Insert Name" }, "children": [] },
    { "tag": "input", "attrs": { "type": "submit", "placeholder": "Submit" }, "children": [] }
  ]
}
```

### 2.2 Event Handling

The framework implements its own declarative event system and application-level `EventBus`, rather than relying passively on `addEventListener`.

#### Declarative Binding
DOM interaction events are bound explicitly through VNode attributes starting with `on*`.

```javascript
// Example: Attaching a click event to a button
const btn = createElement('button', { onClick: () => alert('Clicked!') }, 'Click me');
```

#### Application EventBus
For cross-component or non-DOM specific events, use the global `EventBus`.

```javascript
import { eventBus } from '../framework/index.js';

// Subscribing to an event
eventBus.on('todo:added', (todo) => console.log('Added:', todo));

// Emitting an event
eventBus.emit('todo:added', { id: 1, text: 'New task' });
```

### 2.3 State Management

The framework tracks application state using a centralized, single-source-of-truth object that requires immutable updates.

#### State Store API

```javascript
// 1. Initializing the Store
const store = createStore({
  todos: [],
  filter: 'all' // 'all' | 'active' | 'completed'
});

// 2. Reading State
const currentState = store.getState();

// 3. Updating State (Immutable!)
store.setState(prev => ({
  ...prev,
  todos: [...prev.todos, { id: 2, text: 'Next task', completed: false }]
}));

// 4. Subscribing to State Changes
const unsubscribe = store.subscribe((newState) => {
  // Typical use case: Trigger application re-render via the framework's createApp loop
  // or manually if building a custom lifecycle.
});
```

### 2.4 Application Lifecycle: `createApp`

The `createApp` function is the main entry point that wires the Store and VDOM together into a reactive loop.

```javascript
import { createApp } from '../framework/index.js';

const app = createApp({
  root: TodoApp,        // The root Component class
  container: document.querySelector('.todoapp'),
  store: store          // The reactive store instance
});

// createApp automatically subscribes to the store and triggers diff/patch on changes.
```

### 2.5 Component Base Class

Framework components extend the `Component` class to gain access to lifecycle hooks and the global store.

```javascript
import { Component, createElement } from '../framework/index.js';

export class MyComponent extends Component {
  /**
   * @param {Object} props - Properties passed from parent
   * @param {Object} store - The global application store
   */
  constructor(props, store) {
    super(props, store);
  }

  // Mandatory: returns a VNode tree
  render() {
    return createElement('div', {}, `Hello ${this.props.name}`);
  }

  // Optional lifecycle hooks
  onMount() { /* Called after node is in real DOM */ }
  onUpdate() { /* Called after node is updated via patch */ }
  onUnmount() { /* Called before node is removed */ }
}
```

### 2.6 Routing System

The framework synchronizes the state of the application with the URL hash.

#### Router API

```javascript
// Initialize Route Map
const router = createRouter({
  '/':          () => store.setState(s => ({ ...s, filter: 'all' })),
  '/active':    () => store.setState(s => ({ ...s, filter: 'active' })),
  '/completed': () => store.setState(s => ({ ...s, filter: 'completed' })),
});

// Listen to `hashchange` and run the initial route
router.start();
```

---

## 3. TodoMVC Compliance Structure

To pass the framework audit, the demo TodoMVC application must construct the exact HTML hierarchy, classes, and IDs specified by the official `todomvc-app-css` standards.

### Critical HTML Skeleton

```html
<section class="todoapp">
  <header class="header">
    <h1>todos</h1>
    <input class="new-todo" placeholder="What needs to be done?" autofocus />
  </header>

  <!-- Hidden when no todos -->
  <section class="main">
    <input id="toggle-all" class="toggle-all" type="checkbox" />
    <label for="toggle-all">Mark all as complete</label>
    <ul class="todo-list">
      <!-- Repeated for each todo -->
      <li class="completed">  <!-- Dynamic classes: "completed" , "editing" -->
        <div class="view">
          <input class="toggle" type="checkbox" />
          <label>Todo text</label>
          <button class="destroy"></button>
        </div>
        <input class="edit" value="Todo text" />
      </li>
    </ul>
  </section>

  <!-- Hidden when no todos -->
  <footer class="footer">
    <span class="todo-count"><strong>0</strong> items left</span>
    <ul class="filters">
      <li><a class="selected" href="#/">All</a></li>
      <li><a href="#/active">Active</a></li>
      <li><a href="#/completed">Completed</a></li>
    </ul>
    <!-- Hidden when no completed items -->
    <button class="clear-completed">Clear completed</button>
  </footer>
</section>

<footer class="info">
  <p>Double-click to edit a todo</p>
  <p>Created by <a href="https://github.com/user">Your Name</a></p>
  <p>Part of <a href="http://todomvc.com">TodoMVC</a></p>
</footer>
```

### Required Behaviors

- **Input**: Enter on `.new-todo` clears input and adds a task.
- **Toggle**: Clicking `.toggle` updates task completion status.
- **Delete**: Clicking `.destroy` removes the task.
- **Edit**: Double-clicking a `<label>` transitions the list item to edit mode (adds `.editing`), focusing `.edit`. 
  - **Commit**: `Enter` or `blur` commits changes. Trim whitespace. **If the resulting text is empty, delete the todo.**
  - **Cancel**: `Escape` reverts to the original value without saving.
- **Footer Visibility**: Only shown if there is at least one active or completed todo.
- **Clear Completed**: Hidden if no completed todos exist. Clicking it removes all completed todos.
