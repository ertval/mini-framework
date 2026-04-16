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
│  │    DOM     │ │ Router │ │ Store │ │ ECS Kernel │ │
│  │ Abstraction│ │        │ │Signals│ │ EventBus   │ │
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

The framework eschews a Virtual DOM in favor of fine-grained reactivity. Instead of creating massive object trees and diffing them (which causes excessive Garbage Collection pauses resulting in game frame-drops), the framework creates **Real DOM elements once**, and updates them directly via **Signals**.

#### The `createElement` API (Real Nodes)

When you call `createElement`, it generates real DOM elements instantly. If you pass a `Signal` or a function that reads a signal, the framework automatically establishes a `createEffect` to update *just that specific attribute or text node* when the signal changes.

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

#### Why Drop the Virtual DOM?
Virtual DOM diffing requires re-allocating new objects (`{tag: 'div'}`) every frame. For TodoMVC, this is fine. For a 60 FPS Bomberman game with hundreds of tiles and entities moving per frame, generating garbage objects causes memory thrashing and frame drops. Direct DOM binding ensures strict performance, satisfying the `bomberman-audit` perf tests.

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

### 2.3 State Management (Signals)

The framework manages state at the granular level. You create signals, which are tiny observables. When they change, only the specifically registered DOM nodes or `createEffect` closures rerun.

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

The `createApp` function serves as the application bootstrapper. It injects global state and renders the root UI component directly onto the page container. Since reactivity is handled at the signal level, `createApp` doesn't have an internal diff loop.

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

### 2.7 ECS Gaming Architecture (Bomberman)

Because this framework is designed to also build a 60 FPS Multiplayer Bomberman game, it ships with an **Entity Component System (ECS)** kernel.

The ECS architecture allows strict separation between High-Frequency Simulation (gameplay loop execution) and Batched Commit (touching the DOM with translations).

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
