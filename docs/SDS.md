# Software Design Specification (SDS) — mini-framework

> **Project:** mini-framework
> **Date:** 2026-04-14
> **Purpose:** Technical implementation guide containing architecture, API contracts, and usage examples.
> **Note:** Reference this document alongside `AGENTS.md`, `docs/PRD.md`, `docs/requirements.md`, and `docs/audit.md`. For the usage guide — the document to copy code from — see [docs/FRAMEWORK.md](FRAMEWORK.md).

---

## 1. Architecture Overview

```text
┌──────────────────────────────────────────────────────┐
│                 User Application                     │
│        (TodoMVC in this repository scope)            │
├──────────────────────────────────────────────────────┤
│                mini-framework API                    │
│                                                      │
│  app.js     createApp  (mount + subtree teardown)    │
│  dom.js     createElement / mount /                  │
│             registerEffect / dispose                 │
│  store.js   createSignal / createEffect /            │
│             createStore / batch                      │
│  router.js  createRouter / createRouterSignalSync    │
│  events.js  EventBus                                 │
│  index.js   barrel re-export of the whole public API │
│                         │                            │
│  ┌──────────────────────────────────────────────────┐│
│  │           Reactivity Engine — Signals            ││
│  │   a single module-level `_currentEffect` slot    ││
│  │─────▼────────────────────────────────────────────││
│  ┌──────────────────────────────────────────────────┐│
│  │              Real DOM — the browser              ││
│  └──────────────────────────────────────────────────┘│
├──────────────────────────────────────────────────────┤
│  OPTIONAL downstream extension — ecs.js              │
│  ECSWorld  entities / components / systems           │
│  createLoop  fixed-step sim, decoupled from rAF      │
└──────────────────────────────────────────────────────┘
```

Module map — this diagram matches the real file list in `src/framework/`:

| File | Responsibility |
|------|----------------|
| `dom.js` | `createElement`, `mount`, `registerEffect`, `getElementEffects`, `dispose` |
| `store.js` | `createSignal`, `createEffect`, `createStore`, `batch` |
| `router.js` | `createRouter`, `createRouterSignalSync` |
| `events.js` | `EventBus` singleton |
| `app.js` | `createApp` bootstrapper and subtree teardown |
| `ecs.js` | `ECSWorld`, `createLoop` (optional extension) |
| `index.js` | Barrel re-export of the whole public API |

`dom.js` is the only module that touches the DOM's structural API, and it delegates every reactive write to `store.js`. `ecs.js` is deliberately outside the reactivity path: it holds mutable data and never creates effects.

---

## 2. Technical Implementation Details

### 2.1 DOM Abstraction & Fine-Grained Reactivity

The framework uses real DOM nodes plus fine-grained reactivity. It creates elements once and updates only the bound attributes/text when signals change.

#### The `createElement` API (Real Nodes)

When you call `createElement`, it generates a real DOM node. A string tag produces an `HTMLElement`; a **function** tag is invoked and whatever node it returns is returned as-is (this is how the TodoMVC produces a `DocumentFragment` root — see `src/todoapp/App.js`). If you pass a function for an attribute or a child, the framework establishes a `createEffect` to update only that target binding.

```javascript
export function createElement(tag, attrs = {}, ...children) {
  // Returns a real DOM Node.
  // Sets up auto-subscriptions if attrs or children contain Signals/reactive closures.
}

// Example usage:
const [count, setCount] = createSignal(0);
const el = createElement('div', { class: 'container' }, 
  createElement('span', {}, () => `Count: ${count()}`), // Reactive text
  createElement('button', { onClick: () => setCount(count() + 1) }, 'Add')
);
```

> **Warning:** pass `{}` for `attrs`, never `null`. `createElement` iterates the object with `Object.entries`, so `null` throws `TypeError: Cannot convert undefined or null to object`. Omitting the argument is fine — the default is `{}`.

Attribute values follow one exact rule: `null`, `undefined` and `false` remove the attribute; any other value is written as `String(value)` (so `0` becomes `"0"` and `''` becomes `""`); a `style` **object** is applied as a CSS declaration block instead. Both `class` and `className` are supported.

#### Mounting directly to the DOM

```javascript
/**
 * Appends `element` to `container` and returns it, for chaining.
 * Verbatim from `src/framework/dom.js`.
 *
 * @param {Node} element
 * @param {Element} container
 * @returns {Node} element — the same node, for chaining.
 */
export function mount(element, container) {
  container.appendChild(element);
  return element;
}
```

#### Tearing down a subtree

`dispose(node)` stops every reactive effect registered anywhere inside `node`, deletes the per-element effect registry entries, and detaches the node. `registerEffect(element, stop)` attaches a stop function to an element so that `dispose(node)` and `createApp().unmount()` can find it; `getElementEffects(element)` reports the stop functions currently registered on a single element.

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
For cross-component or non-DOM specific events, use the global `EventBus`. It is a shared singleton exporting `on(event, fn)`, `off(event, fn)` and `emit(event, data)`. Handlers receive the emitted payload; `off` is reference-based, so the same function reference must be passed back.

```javascript
import { EventBus } from '../framework/index.js';

// Subscribing to an event
EventBus.on('todo:added', (todo) => console.log('Added:', todo));

// Emitting an event
EventBus.emit('todo:added', { id: 1, text: 'New task' });

// Unsubscribing (pass the same function reference)
const onAdded = (todo) => console.log('Added:', todo);
EventBus.on('todo:added', onAdded);
EventBus.off('todo:added', onAdded);
```

### 2.3 State Management (Signals)

The framework manages state at the granular level. Signals are reactive values. When they change, only subscribed effects rerun.

#### Signals API

```javascript
import { batch, createEffect, createSignal } from '../framework/index.js';

// 1. Initializing a Signal
const [todos, setTodos] = createSignal([]);
const [filter, setFilter] = createSignal('all'); // 'all' | 'active' | 'completed'

// 2. Reading State
console.log(todos());

// 3. Updating State — a value, or an updater function
setTodos(prev => [...prev, { id: 2, text: 'Next task', completed: false }]);

// 4. Using Effects (auto-tracks dependencies); returns a stop function
const stop = createEffect(() => {
  console.log('Filter changed to:', filter());
  // Can be used to manually toggle DOM classes if needed
});
stop();
```

#### `createStore`
A convenience wrapper that turns a plain object of initial values into independent signals. Each key becomes a zero-argument getter and a `setKey` setter on the returned object.

```javascript
import { createStore } from '../framework/index.js';

const store = createStore({ todos: [], filter: 'all' });

store.todos();                       // getter
store.setTodos([{ id: 1, text: 'Task' }]); // setter
```

Throws `TypeError` if `initial` is not a plain object, a key is empty, or a key collides with another key's getter/setter name.

#### `batch`
Coalesces effect notification into a single microtask commit. Signal **values** are written synchronously; dependent effects run **once** after the outermost `batch` returns, instead of once per write. Re-entrant, returns `fn`'s value, and de-duplicates effect runners through a `Set`.

```javascript
import { batch } from '../framework/index.js';

batch(() => {
  store.setTodos(nextTodos);
  store.setFilter('all');
});
// Every dependent effect (list, counter, footer, #toggle-all) runs once.
```

#### Dependency tracking internals
A single module-level `_currentEffect` slot holds the running effect. `createEffect` saves the previous occupant on entry and restores it on exit (so nesting works without a stack), and every signal read while the slot is populated subscribes that effect. Before a re-run, the effect unsubscribes from its previous dependencies so a changed conditional branch cannot leave stale subscriptions behind. A nested write from inside a running effect sets a re-run flag rather than recursing.

### 2.4 Application Lifecycle: `createApp`

The `createApp` function is the application bootstrapper. It calls your `root` function and mounts the returned node into the page container. It takes exactly two options: `root` (a function) and `container` (a DOM `Element`). It does **not** accept or inject state — shared state reaches your code through a module-level `createStore`, exactly as `src/todoapp/main.js` does it.

`root()` may return any `Node`. A `DocumentFragment` is explicitly legal, which is what lets the TodoMVC render `.todoapp` and `.info` as top-level siblings. The container itself must be a real `Element`, and it must be an empty mount point — pointing it at your own root (for example `.todoapp`) would append the app inside itself.

```javascript
import { createApp } from '../framework/index.js';
import { App } from './App.js';

const app = createApp({
  root: App,                          // () => Node
  container: document.querySelector('#app'),
});

app.unmount(); // stops the effects in the mounted subtree and detaches it
```

Throws `TypeError` if `options` is not a non-null object, `root` is not a function, `container` is not a DOM `Element`, or `root()` does not return a `Node`.

Teardown scope, precisely: `unmount()` walks only the subtree `createApp` mounted. A subtree you create and remove yourself is not tracked, and must be torn down with `dispose(node)`. `unmount()` also stops the effects without deleting the per-element registry entries; `dispose()` deletes them. See [docs/FRAMEWORK.md](FRAMEWORK.md) for the full lifecycle guide.

### 2.5 Components

**There is no `Component` base class.** The framework has no component class, no `render()` convention, and no `onMount` / `onUpdate` / `onUnmount` hooks. `src/framework/index.js` does not export a `Component`, and no `src/framework/component.js` exists.

Components are **plain functions that return a DOM node** built with `createElement`. This is the entire contract — see `src/todoapp/App.js` and `src/todoapp/components/Header.js`:

```javascript
import { createElement } from '../framework/index.js';

export function Header() {
  return createElement(
    'header',
    { class: 'header' },
    createElement('h1', {}, 'todos'),
    createElement('input', { class: 'new-todo', onKeyDown: handleNewTodoKeyDown }),
  );
}
```

The handler is named `handleNewTodoKeyDown` in the source file, where it is defined above `Header`. (Attributes the app also sets on that input — `placeholder` and `autofocus` — are omitted here for brevity.)

A function passed as the first argument to `createElement` is invoked, so component composition is a plain call: `createElement(() => document.createDocumentFragment(), {}, Header(), InfoFooter())`.

Lifecycle is provided by exactly two things:

1. `createApp({ root, container }).unmount()` — the app-level teardown. It stops every effect registered in the mounted subtree and detaches the nodes.
2. `registerEffect(element, stop)` — attaches a `createEffect` stop function to an element you own, so `dispose(element)` and `unmount()` can stop it. Required whenever you call `createEffect` yourself instead of going through `createElement`.

For a subtree you removed yourself, call `dispose(node)`: it stops all effects in the subtree, clears the registry, and detaches the node.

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
router.stop();
```

Keys are the path after `#`, normalized (an empty hash, `#`, and trailing slashes all resolve to `/`). Handlers receive **no arguments** and read the current path from `window.location.hash` if they need it. `start()` dispatches the current route once, then subscribes to `hashchange`; it is idempotent. An unknown path falls back to the `'/'` handler when one is registered, and the hash is rewritten to the canonical form. `createRouter` throws `TypeError` if `routes` is not a non-null, non-array object.

#### `createRouterSignalSync`

Binds hash paths directly to a signal setter, so the URL is the single source of truth for that slice of state. It builds the route map for you and returns the same `{ start, stop }` shape.

```javascript
import { createRouterSignalSync } from '../framework/index.js';

const router = createRouterSignalSync({
  set: store.setFilter,
  map: {
    '/': 'all',
    '/active': 'active',
    '/completed': 'completed',
  },
});

router.start();
```

Throws `TypeError` if `options` is not a non-null object, `set` is not a function, or `map` is not a plain object.

---

### 2.7 ECS Architecture for High-Frequency Applications

This repository does not implement any specific game/application as a primary deliverable. However, the framework can expose optional ECS helpers for downstream high-frequency workloads.

The ECS architecture separates high-frequency simulation from batched DOM commit. It is a deliberate escape hatch: `ecs.js` holds mutable data and never creates effects, so it does not participate in the signal dependency graph at all.

#### Game Loop Flow

`createLoop` provides the deterministic fixed step. The render **commit is consumer-owned** — `ECSWorld` has no rendering concept, so you write the function that pushes simulation state into the DOM.

```javascript
import { ECSWorld, createLoop } from '../framework/ecs.js';

const world = new ECSWorld();

// Consumer-owned: a Map of entity id -> DOM node, populated by the consumer at
// entity creation time. `ECSWorld` knows nothing about nodes.
const sprites = new Map();

// Consumer-owned: batch direct style writes, no signals in the hot path.
function commitSprites(w) {
  for (const { entity, components } of w.query(['Position'])) {
    sprites.get(entity).style.transform = `translate3d(${components.Position.x}px, 0, 0)`;
  }
}

const loop = createLoop({
  fps: 60,                                   // default 60
  fixedUpdate: (dt) => world.runSystems(dt),  // dt in SECONDS, fixed step
  render: (extrapolation) => commitSprites(world, extrapolation), // once per frame
  maxFrameTime: 0.25,                        // cap a frame's delta (seconds)
});

loop.start();
```

`createLoop` returns `{ start, stop, isRunning, fps, fixedDt }`. It accepts injectable `scheduleFrame` / `cancelFrame` options so a test can drive it without a real animation frame. Timestamps follow the `DOMHighResTimeStamp` convention (milliseconds); `fixedUpdate` receives **seconds**. `fixedUpdate` and `render` are required and `fps` / `maxFrameTime` must be positive finite numbers, otherwise `TypeError`.

Render-intent commit helpers are a **downstream-consumer concern**, not framework API — the framework ships no `commitRenderIntents` method. See [docs/HIGH-FREQUENCY-ARCHITECTURE.md](HIGH-FREQUENCY-ARCHITECTURE.md) for the render-intent and object-pooling guidance.

#### `ECSWorld` surface

```javascript
const world = new ECSWorld();
const e = world.createEntity();                       // opaque integer ID
world.addComponent(e, 'Position', { x: 0, y: 0 });    // returns the data object
world.addComponent(e, 'Velocity', { vx: 60, vy: 0 }); // every name in the
                                                       // signature must be present,
//                                                       or query() matches nothing

const system = world.addSystem({
  name: 'MovementSystem',
  components: ['Position', 'Velocity'],
  update(dt, entities) {
    for (const { entity, components: { Position, Velocity } } of entities) {
      Position.x += Velocity.vx * dt;   // mutate in place; components are by reference
      Position.y += Velocity.vy * dt;
    }
  },
});

world.runSystems(1 / 60);
console.log(world.getComponent(e, 'Position')); // -> { x: 1, y: 0 }
world.removeSystem(system);
```

`query(names)` — and therefore every system's `entities` snapshot — matches only entities carrying **all** of `names`. Declaring a component in a system signature without ever adding it to any entity is therefore not an error: the snapshot comes back empty and `update` simply iterates zero times.

| Member | Description |
|--------|-------------|
| `entityCount`, `systemCount` | Live counts. |
| `createEntity()` | Returns a new, never-reused integer ID. |
| `hasEntity(id)`, `destroyEntity(id)` | Test and remove an entity; removal also drops all its components. |
| `addComponent(id, name, data)` | Stores a plain object under `name` and returns it. |
| `removeComponent(id, name)`, `hasComponent(id, name)`, `getComponent(id, name)` | Per-component access. |
| `query(names)` | `[{ entity, components }]` for every entity carrying **all** `names`. |
| `addSystem({ name?, components, update })` | Registers a system, returns its handle. `name` defaults to `'anonymous'`. |
| `removeSystem(handle)` | Removes by handle, returns a boolean. |
| `runSystems(dt)` | Runs each system once in insertion order with a fresh `entities` snapshot. |

A system's `entities` array is a snapshot materialised before `update` runs, so creating/destroying entities or adding/removing components inside `update` is safe and takes effect on the next tick. Invalid input throws `TypeError` (unknown entity, empty component name, non-plain-object data, empty `components` array, non-function `update`, non-positive `fps`/`maxFrameTime`).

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
  <p>Created by <a href="https://platform.zone01.gr/git/sbusho/mini-framework">Magnus Edvall, Sofia Busho, Alex Smyroglou and Ertval Karameta</a></p>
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
