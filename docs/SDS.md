# Software Design Specification (SDS) — mini-framework

> **Project:** mini-framework
> **Date:** 2026-04-14
> **Purpose:** Technical implementation guide containing architecture, API contracts, and usage examples.
> **Note:** Reference this document alongside `AGENTS.md`, `docs/PRD.md`, `docs/requirements.md`, and `docs/audit.md`.

---

## 1. Architecture Overview

```text
┌──────────────────────────────────────────────────────┐
│                  User Application                     │
│         (TodoMVC in this repository scope)            │
├──────────────────────────────────────────────────────┤
│                mini-framework API                     │
│  ┌────────────┐ ┌────────┐ ┌───────┐ ┌────────────┐ │
│  │    DOM     │ │ Router │ │ Store │ │ Event Bus  │ │
│  │ Abstraction│ │        │ │Signals│ │            │ │
│  └─────┬──────┘ └───┬────┘ └──┬────┘ └─────┬──────┘ │
│        │             │         │             │        │
│  ┌─────▼─────────────▼─────────▼─────────────▼──────┐│
│  │           Reactivity Engine (Signals)             ││
│  └─────────────────────┬────────────────────────────┘│
│                        │                              │
│  ┌─────────────────────▼────────────────────────────┐│
│  │                 Real DOM                          ││
│  └───────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────┘
```

---

## 2. Technical Implementation Details

### 2.1 DOM Abstraction & Fine-Grained Reactivity

The framework uses real DOM nodes plus fine-grained reactivity. It creates elements once and updates only the bound attributes/text when signals change.

#### The `createElement` API (Real Nodes)

When you call `createElement`, it generates a real DOM element. If you pass a signal reader function, the framework establishes a `createEffect` to update only that target binding.

```javascript
export function createElement(tag, attrs, ...children) {
  // Returns a real HTMLElement.
  // Sets up auto-subscriptions if attrs or children contain Signals/reactive closures.
}

// Example usage:
const [count, setCount] = createSignal(0);
const el = createElement('div', { class: 'container' }, 
  createElement('span', null, () => `Count: ${count()}`), // Reactive text
  createElement('button', { onClick: () => setCount(count() + 1) }, 'Add')
);
```

#### Mounting directly to the DOM

```javascript
/**
 * @param {HTMLElement} el
 * @param {HTMLElement} container
 */
export function mount(el, container) {
  container.appendChild(el);
}
```

#### Why this model?
Fine-grained updates are easier to reason about in this project and avoid unnecessary full-tree updates. This helps maintain good performance while keeping APIs simple for TodoMVC audit behaviors.

### 2.2 Event Handling

The framework implements its own declarative event system and application-level `EventBus`, rather than relying passively on `addEventListener`.

#### Declarative Binding
DOM interaction events are bound explicitly through element attributes starting with `on*`.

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

### 2.3 State Management (Signals)

The framework manages state at the granular level. Signals are reactive values. When they change, only subscribed effects rerun.

#### Signals API

```javascript
import { createSignal, createEffect } from '../framework/index.js';

// 1. Initializing a Signal
const [todos, setTodos] = createSignal([]);
const [filter, setFilter] = createSignal('all'); // 'all' | 'active' | 'completed'

// 2. Reading State
console.log(todos());

// 3. Updating State
setTodos(prev => [...prev, { id: 2, text: 'Next task', completed: false }]);

// 4. Using Effects (auto-tracks dependencies)
createEffect(() => {
  console.log('Filter changed to:', filter());
  // Can be used to manually toggle DOM classes if needed
});
```

### 2.4 Application Lifecycle: `createApp`

The `createApp` function serves as the application bootstrapper. It injects global state and mounts the root UI component into the page container.

```javascript
import { createApp } from '../framework/index.js';
import { globalStore } from './store.js';

const app = createApp({
  root: TodoApp,        // The root function/Component
  container: document.querySelector('.todoapp'),
  store: globalStore
});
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

  // Mandatory: returns a DOM node built with createElement
  render() {
    return createElement('div', {}, `Hello ${this.props.name}`);
  }

  // Optional lifecycle hooks
  onMount() { /* Called after node is in real DOM */ }
  onUpdate() { /* Called after state-driven update */ }
  onUnmount() { /* Called before node is removed */ }
}
```

### 2.6 Routing System

The framework synchronizes the state of the application with the URL hash. Since state mutations automatically update the DOM through signals, the router simply updates the `filter` signal.

#### Router API

```javascript
// Initialize Route Map
const router = createRouter({
  '/':          () => setFilter('all'),
  '/active':    () => setFilter('active'),
  '/completed': () => setFilter('completed'),
});

// Listen to `hashchange` and run the initial route
router.start();
```

---

### 2.7 ECS Architecture for High-Frequency Applications

This repository does not implement any specific game/application as a primary deliverable. However, the framework can expose optional ECS helpers for downstream high-frequency workloads.

The ECS architecture separates high-frequency simulation from batched DOM commit.

#### Game Loop Flow

```javascript
import { ECSWorld, createLoop } from '../framework/ecs.js';

const world = new ECSWorld();

// Fixed-Step Loop runs physics deterministically at 60Hz.
// Render extracts intents and directly mutates `ref.style.transform`.
const loop = createLoop({
  fixedUpdate: (dt) => {
    world.runSystems(dt); // runs input, movement, bombs, collision
  },
  render: (extrapolation) => { // tied to RequestAnimationFrame
    world.commitRenderIntents(extrapolation); 
  }
});

loop.start();
```

---

## 3. TodoMVC Compliance Structure

To pass the framework audit, the TodoMVC demo must construct the exact HTML hierarchy, classes, and IDs specified by the official todomvc-app-css standards.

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
