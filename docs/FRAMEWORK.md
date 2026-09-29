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
- **Predictable Performance**: Writes are surgical and immediate, making the framework ideal for both high-frequency workloads (like games) and complex business logic.

## Key Features

- **Direct DOM Abstraction**: A declarative `createElement` API that returns **real** DOM nodes. A string tag produces a genuine `HTMLElement`; a function tag is invoked and whatever node it returns is returned as-is (this is how the TodoMVC renders two top-level siblings with a `DocumentFragment`).
- **Fine-Grained Reactivity**: State management via Signals (`createSignal`) and Effects (`createEffect`) that automatically track dependencies without manual subscription management.
- **Surgical Updates**: Reactive bindings for attributes and text nodes ensure that only the minimum necessary part of the DOM is updated on state change.
- **Inversion of Control**: A centralized bootstrapper (`createApp`) that owns the mount point, tears the root subtree down, and stops the reactive effects registered inside it on `unmount()`.
- **Declarative Events**: Template-level event binding with `on*` attributes, providing a clean separation between UI structure and logic.
- **Hash Routing**: A built-in router that synchronizes URL fragments with reactive state, enabling robust SPA navigation.
- **Decoupled Messaging**: A lightweight `EventBus` for cross-component communication without prop-drilling or complex context trees.

---

## Internal Mechanics: How it Works

The magic of `mini-framework` lies in its **Fine-Grained Dependency Tracking**.

### 1. Dependency Discovery
When a `createEffect` block starts running, it stores itself in a single module-level "current effect" slot, remembering the previous occupant. If any **Signal** is "read" (by calling its getter) during that window, the Signal sees the active effect and adds it to its own subscriber list. The slot is restored when the effect finishes, so nesting works without a stack.

Signal *values* are always written synchronously by `set`. What can be deferred is effect *notification*: by default each write notifies its subscribers immediately, but inside [`batch()`](#batching-updates-batch) notifications are queued and flushed once, in a single microtask, after the outermost batch returns.

### 2. Automatic Cleanup
Effects automatically track their own dependencies. Before an effect reruns, it clears its previous subscriptions to ensure that if a branch in your logic changes (e.g., a conditional `if`), old dependencies don't cause unnecessary updates.

### 3. Surgical DOM Binding
When you pass a signal or a reactive function to `createElement`, the framework internally wraps that binding in a specialized effect. This effect is uniquely tied to that specific DOM attribute or text node. When the underlying signal changes, the effect fires and performs a direct, targeted update to the DOM property.

### 4. Application Lifecycle
The `createApp` bootstrapper manages the "Inversion of Control" loop. It calls your `root()` function, mounts the returned node into the container, and returns an `unmount` method. `unmount()` walks the mounted subtree, calls every registered effect stop function it finds, and detaches the nodes.

Two things are worth being precise about here. First, `unmount()` only covers the subtree **it** mounted: a subtree you create and remove yourself is invisible to it, and needs [`dispose`](#disposing-a-subtree-dispose). Second, `unmount()` *stops* the effects it finds but does not delete the per-element registry entries, whereas `dispose()` deletes them. See [Application Lifecycle](#5-application-lifecycle-createapp) for the exact boundary.

---

## Getting Started

Initialize your project and start the development server using Bun:

```bash
bun install
bun run dev
```

---

## Using mini-framework in your own project

Every example below is written against the package specifier, which is the form to use in your own code.

```javascript
import { createApp, createElement, createSignal } from 'mini-framework';
```

**1. Install it as a dependency.** The package has zero runtime dependencies, so this pulls in nothing else:

```bash
bun add mini-framework        # or: npm install mini-framework
```

**2. Or consume a source checkout directly.** If you are working from a clone of this repository rather than the registry, import the source barrel from the checkout root — no build step, since it only uses relative ES module imports:

```javascript
import { createElement } from './src/framework/index.js';
```

You can also alias the specifier in your bundler so the same code works either way:

```javascript
// vite.config.js — run from the mini-framework checkout root
import { fileURLToPath } from 'node:url';

export default {
  resolve: {
    alias: {
      'mini-framework': fileURLToPath(
        new URL('./src/framework/index.js', import.meta.url),
      ),
    },
  },
};
```

**Consume it through a bundler.** The only non-web-platform value the source uses is `import.meta.env.PROD`, which guards the two development-only `console.warn` diagnostics. Vite (and every other mainstream bundler) injects `import.meta.env`, so this works out of the box. Loading `src/framework/index.js` as a raw `<script type="module">` with no bundler leaves `import.meta.env` undefined, and a misconfigured `on*` handler or route value would then throw instead of warning.

#### Published entry points

`package.json` ships an `exports` map, so the bare specifier above resolves from an installed package with no alias and no build step. It also ships `main` (pointing at the same barrel) for tools that predate `exports`, and a `files` allow-list, so `npm pack` produces a tarball containing the source you actually need.

| Specifier | Resolves to | Use it for |
|-----------|-------------|------------|
| `mini-framework` | `src/framework/index.js` | The whole public API. This is the form to use in your own code. |
| `mini-framework/framework` | `src/framework/index.js` | The identical barrel under an explicit path, if you prefer a non-bare entry. |
| `mini-framework/framework/<file>.js` | `src/framework/<file>.js` | One module in isolation, e.g. `mini-framework/framework/dom.js`. |
| `mini-framework/package.json` | `package.json` | Reading the manifest (version, peer requirements) from installed code. |

There is no `module` field. The package is `"type": "module"` with plain relative ES module imports, so `main` is the real entry and no dual build is involved.

The `exports` map is a **closed** list: only the four specifiers above resolve, and a deep import of any other file is rejected by Node. The barrel is the supported surface; the per-file subpaths exist for consumers who want one module without pulling in the rest.

Inside this repository, examples in the reference app use repo-relative paths such as `../src/framework/index.js` so they run as-is from `src/`.

---

## 1. Abstracting the DOM

The framework uses `createElement` to build DOM structures. It returns a **real DOM node**:

- `createElement('div')` returns a genuine `HTMLElement`.
- `createElement(someFunction)` calls `someFunction()` and returns **whatever that function returns** — any `Node`. This is how a component or a root view can produce a `DocumentFragment` and render several top-level siblings (see [Fragment Roots](#fragment-roots-rendering-several-siblings)).

### Creating Elements and Nesting
Elements can be nested to form complex trees. `createElement` accepts a tag name, an attributes object, and any number of children (strings, numbers, arrays, other elements, or reactive functions).

```javascript
import { createElement, mount } from 'mini-framework';

const header = createElement(
  'header',
  { className: 'header' },
  createElement('h1', {}, 'todos'),
  createElement('input', {
    className: 'new-todo',
    placeholder: 'What needs to be done?',
    autofocus: true,
    onKeyDown: (event) => {
      if (event.key === 'Enter') {
        console.log('Adding:', event.currentTarget.value);
      }
    },
  }),
);

mount(header, document.querySelector('#app'));
```

`mount(element, container)` appends the element to the container and **returns the element**, so you can keep a handle on it.

Children are flattened with `Array.prototype.flat(Infinity)`, so an array of children works too:

```javascript
createElement('ul', {}, [todoRow(1), todoRow(2)]);
```

### Fragment Roots: Rendering Several Siblings
Pass a function as the tag to get a container of your choosing. The TodoMVC uses a `DocumentFragment` so `.todoapp` and `.info` become direct siblings instead of being forced under a wrapper element — see `src/todoapp/App.js`:

```javascript
import { createElement, mount } from 'mini-framework';

function Page() {
  return createElement(
    () => document.createDocumentFragment(),
    {},
    createElement('section', { className: 'todoapp' }, createElement('h1', {}, 'todos')),
    createElement('footer', { className: 'info' }, createElement('p', {}, 'Part of TodoMVC')),
  );
}

mount(Page(), document.querySelector('#app'));
// #app now contains <section class="todoapp"> and <footer class="info"> — no wrapper.
```

### Attributes and Styles
Standard HTML attributes, IDs and classes are passed through the attributes object. Both `class` and `className` work: `className` is written to the element's `className` property, `class` goes through `setAttribute` (which reflects onto the same `class` property on HTML elements). Both land on the same thing.

**Exact write rule** (this is the whole contract):

| Attribute value | Result |
|-----------------|--------|
| `null`, `undefined`, or `false` | the attribute is **removed** |
| a `style` object | applied as a style declaration block (see below) |
| anything else | `String(value)` is **written**, including `0` and `''` |

So `{ 'data-count': 0 }` writes `data-count="0"`, and `{ 'data-name': '' }` writes `data-name=""`. Only the three values above remove an attribute. For a boolean attribute like `checked` or `autofocus`, pass `true` to add it and `false` to remove it.

```javascript
import { createElement, createSignal } from 'mini-framework';

// Static attributes.
const link = createElement('a', {
  href: '#/active',
  class: 'selected',
  'aria-label': 'Show active todos',
  hidden: true,        // -> hidden="true"
  tabindex: -1,        // -> tabindex="-1"
});
// -> <a href="#/active" class="selected" aria-label="Show active todos" hidden="true" tabindex="-1">

// Reactive attribute: the function is wrapped in an effect that re-runs on every
// signal read inside it, and rewrites only this one attribute.
const [completed, setCompleted] = createSignal(false);

const row = createElement('li', {
  className: () => (completed() ? 'completed' : ''),
});

setCompleted(true);  // -> <li class="completed">
setCompleted(false); // -> <li class="">  (the class is cleared, the attribute stays)
```

> **The one wrinkle: `className` never removes the attribute.** `className` is written to the `element.className` **property**, and assigning `''` to that property leaves `class=""` behind — `hasAttribute('class')` stays `true` and `getAttribute('class')` returns `""`, not `null`. `null`, `undefined` and `false` do not remove it either: they are normalised to `''` and assigned the same way, so they produce the same `class=""`. Only the `class` key (the `setAttribute` path) honours the removal rule above, because it calls `removeAttribute`. If you need the attribute itself to disappear, bind `class` and return `null`:
>
> ```javascript
> const row = createElement('li', { class: () => (completed() ? 'completed' : null) });
> setCompleted(false); // -> <li>  (no class attribute at all)
> ```
>
> Either way the *rendered result* is identical, because `class=""` and no attribute both mean "no classes".

Reactive attributes are the framework's headline feature: a signal write touches exactly one attribute on exactly one node, and the node itself is never recreated.

A `style` **object** is applied as a CSS declaration block, via `Object.assign(element.style, ...)`. Use **camelCase** keys (`backgroundColor`, `borderTopWidth`). A kebab-case key like `'background-color'` is **not** converted — it is silently ignored, so write `backgroundColor`.

```javascript
import { createElement, createSignal } from 'mini-framework';

const [shown, setShown] = createSignal(true);

const section = createElement('section', {
  className: 'main',
  // A function returning an object: re-applied on every change it depends on.
  style: () => ({ display: shown() ? 'block' : 'none' }),
});

setShown(false); // -> section.style.display === 'none'
```

A **static** object works the same way, just without the function wrapper:

```javascript
createElement('section', { className: 'main', style: { display: 'block' } });
```

Each key can only appear once in an object literal, so choose either the static object or the function — not both.

### Declarative Event Binding
Events are bound using the `on*` convention. The suffix is lower-cased and used as the real event type, so `onClick` becomes `click`, `onKeyDown` becomes `keydown`, `onDblClick` becomes `dblclick`. These are converted to real `addEventListener` calls on the element.

```javascript
import { createElement } from 'mini-framework';

const button = createElement(
  'button',
  { onClick: () => console.log('Button clicked!') },
  'Submit'
);
```

The listener receives the native event, so `event.currentTarget` is the element the handler was attached to.

---

## 2. State Management (Signals)

Reactivity is powered by Signals. A Signal is a wrapper around a value that tracks who is reading it.

### `createSignal`
Returns a `[getter, setter]` pair. 

```javascript
import { createSignal } from 'mini-framework';

const [count, setCount] = createSignal(0);

// Update state
setCount(count() + 1);
setCount(prev => prev + 1);
```

`set` accepts either a value or an updater function. It always stores the new value **synchronously**, then notifies subscribers.

### `createEffect`
Automatically tracks dependencies. If a signal is read inside an effect, the effect will rerun whenever that signal changes. `createEffect` runs the function once immediately and returns a `stop` function.

```javascript
import { createEffect, createSignal } from 'mini-framework';

const [count, setCount] = createSignal(0);

const stop = createEffect(() => {
  console.log(`Current count is: ${count()}`);
});
```

Call `stop()` to unsubscribe. When an effect creates effects outside `createElement`, register the stop function so it is torn down with its element: `registerEffect(listEl, createEffect(() => console.log(count())));` — see [Disposing a Subtree](#disposing-a-subtree-dispose).

### Surgical DOM Updates
Passing a function (or a signal getter) as an attribute or child to `createElement` creates a reactive binding. Only that specific attribute or text node will update when the signal changes.

```javascript
import { createSignal, createElement } from 'mini-framework';

const [label, setLabel] = createSignal('Hello');

// The text node inside <span> is reactive
const el = createElement('span', {}, label); 

setLabel('World'); // Only the text node changes; <span> is preserved.
```

### Batching Updates (`batch`)
`batch(fn)` coalesces the notifications of every signal written inside `fn` into a **single commit**. Signal values still change synchronously — what changes is when dependent effects run: instead of once per write, they run **once**, in a microtask, after the outermost `batch` returns.

This is what keeps a multi-write action (toggle-all, clear-completed) from re-rendering the list, the counter and the footer once per write. The TodoMVC wraps both of those actions in `batch` — see `src/todoapp/store.js`.

```javascript
import { batch, createEffect, createSignal } from 'mini-framework';

const [a, setA] = createSignal(0);
const [b, setB] = createSignal(0);

let runs = 0;
createEffect(() => {
  a();
  b();
  runs += 1;
});
// runs === 1 (the initial run)

// Without batch, each write notifies immediately: two more runs.
setA(1);
setB(1);
console.log(runs); // 3

// With batch, both writes land in one commit: one more run.
batch(() => {
  setA(2);
  setB(2);
});
console.log(runs);          // still 3 — the commit is deferred
console.log(a(), b());      // 2, 2 — values are already updated

await Promise.resolve();    // the queued microtask flushes here
console.log(runs);          // 4 — one run for the whole batch
```

`batch` is re-entrant: nested calls collapse into the outermost one, and its return value is whatever `fn` returns. A `Set` de-duplicates effect runners, so an effect that reads both signals still runs exactly once per commit. If a queued effect throws, the remaining effects in that commit still run and the first error is re-thrown after the queue drains.

### `createStore`
A helper to manage multiple signals as a single object. It maps keys to getters and generates `setKey` setters.

```javascript
import { createStore } from 'mini-framework';

const store = createStore({ todos: [], filter: 'all' });

console.log(store.todos()); // Getter
store.setTodos([{ id: 1, text: 'Task' }]); // Setter
```

Each key becomes a zero-argument getter, and a setter named `set` + the key with its first letter upper-cased. Because each key is an independent signal, an effect that reads only `store.filter()` will not re-run when `store.todos()` changes.

---

## 3. Routing

The router synchronizes the URL hash with application state.

### `createRouter`
Maps hash fragments to callback functions.

```javascript
import { createRouter, createSignal } from 'mini-framework';

const [filter, setFilter] = createSignal('all');

const router = createRouter({
  '/': () => setFilter('all'),
  '/active': () => setFilter('active'),
  '/completed': () => setFilter('completed')
});

router.start();
```

Keys are the path after `#`, normalized: an empty hash, `#`, and any trailing slashes all resolve to `/`. Handlers are called with **no arguments**; they read the current path from `window.location.hash` if they need it. `start()` dispatches the current route immediately and then listens for `hashchange`; `stop()` removes the listener. Calling `start()` twice is a no-op.

If a path is not in the map and a `'/'` handler exists, the router falls back to it and rewrites the hash to the canonical `#/`. Otherwise an unknown hash runs nothing.

### `createRouterSignalSync`
A specialized utility that directly updates a signal based on the current route.

```javascript
import { createRouterSignalSync } from 'mini-framework';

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

It returns the same `{ start, stop }` shape as `createRouter`.

---

## 4. Event Handling (EventBus)

For application-level events that don't bubble through the DOM (like clearing todos), use the `EventBus`. It is a shared singleton, not a class you instantiate.

```javascript
import { EventBus } from 'mini-framework';

// Subscribe
const onClear = () => {
  console.log('Clearing all data...');
};

EventBus.on('app:clear', onClear);

// Emit — every handler receives the payload
EventBus.emit('app:clear', { reason: 'user' });

// Unsubscribe
EventBus.off('app:clear', onClear);
```

`off` is reference-based: pass the exact function you registered. Handlers are iterated over a copy, so subscribing or unsubscribing from inside a handler is safe, and emitting an event nobody listens to is a no-op.

---

## 5. Application Lifecycle (`createApp`)

`createApp` is the entry point for your application. It implements **Inversion of Control**: you provide a `root` function and a `container`, and the framework calls `root()`, mounts the result, and owns the teardown.

```javascript
import { createApp, createElement } from 'mini-framework';

const app = createApp({
  root: () => createElement('div', {}, 'Root Component'),
  container: document.querySelector('#app')
});

// Stop the app: stop the effects in the mounted subtree and detach it.
app.unmount();
```

`root` must be a **function returning any `Node`** — not necessarily an `Element`. A `DocumentFragment` is explicitly legal, and that is what the TodoMVC needs: `.todoapp` and `.info` must be siblings at the top level, and a `DocumentFragment` renders them that way without inventing a wrapper element. The **container**, by contrast, must be a real `Element`.

`createApp` returns `{ unmount }`. Calling `unmount()` twice is a no-op.

### What `unmount()` covers — and what it does not

Be precise about the boundary, because it determines whether you leak:

- `unmount()` walks the subtree **that `createApp` mounted** and calls every effect stop function it finds, then detaches the nodes. It is the app-level teardown and it is sufficient for a normal single-root app.
- It does **not** track nodes you created and removed yourself. A detached subtree whose effects are still registered keeps its nodes reachable from the signals it subscribed to, and every later write to those signals still performs DOM work for a node nobody can see. For those, call `dispose` on the node **before** detaching it.
- `unmount()` stops effects but does not clear the per-element registry entries, so `getElementEffects` still reports the (now inert) stop functions for those nodes. `dispose()` clears them. If the node is about to be garbage anyway this costs nothing; it only matters if you keep the node handle.

### Disposing a Subtree (`dispose`)
`dispose(node)` is the explicit teardown for a subtree you removed yourself. It stops every reactive effect registered anywhere inside the subtree, drops the per-element effect registry, and detaches the node. It returns the node so you can chain.

```javascript
import { createElement, createSignal, dispose, mount } from 'mini-framework';

const [count, setCount] = createSignal(0);
const item = createElement('li', { className: () => (count() > 0 ? 'hot' : '') }, String(count));
mount(item, document.querySelector('#list'));

// ...later, replacing that row:
dispose(item);
setCount(5); // No DOM work: the effect that owned the className is gone.
```

A `DocumentFragment` works as a `dispose` root too.

### Registering your own effects
`createElement` registers every effect it creates for you. When you create an effect by hand and tie it to an element's lifetime, register it so `unmount()`/`dispose` can find it:

```javascript
import { createEffect, registerEffect } from 'mini-framework';

registerEffect(listEl, createEffect(() => console.log(todos().length)));
```

`getElementEffects(element)` returns the stop functions currently registered on an element (an empty array if none) — useful for asserting teardown in tests.

---

## 6. Router Signal Sync: A Closer Look

The `createRouterSignalSync` utility is a convenient way to bind URL hash paths directly to a signal. It abstracts away the manual callback management of `createRouter` and ensures that your signal always reflects the current route.
- **Input validation**: `set` must be a function, and `map` must be a plain object.
- **Unknown hashes**: if the current hash path is not present in `map` and you provide a `'/': ...` entry, the router will **fall back** to `#/` and the `'/': ...` value will be written to your signal. If you do not provide `'/': ...`, unknown hashes remain a no-op.

#### Example: routing the TodoMVC filter

The TodoMVC demo wires its `filter` slice of a `createStore` directly to the URL hash. Calling `router.start()` before mounting guarantees the correct filter is selected on the very first render, even when the page is opened on `#/active` or `#/completed`. Browser back/forward navigation reuses the same hashchange path:

```javascript
import { createApp, createRouterSignalSync, createStore } from 'mini-framework';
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
createApp({ root: App, container: document.querySelector('#app') });
```

Filter links inside the app only need their `href` attribute set (`#/`, `#/active`, `#/completed`); the router handles the rest, keeping URL hash as the single source of truth for filter state.

---

## 7. Optional Extension: ECS and the Fixed-Step Loop

> This section documents an **optional downstream extension** (`src/framework/ecs.js`). The TodoMVC in this repository does not use it, and nothing in the core reactivity path depends on it. Reach for it only when you are writing a game or simulation that must hold a frame budget while thousands of entities move.

The reactivity engine and an ECS solve opposite problems. Signals are excellent for the UI shell — a HUD, a score, a menu — because updates are precise and cheap. They are the wrong tool for per-frame motion, where allocating a new array or re-running a subscriber graph thousands of times per second creates GC pressure and frame drops. So high-frequency projects keep mutable entity data in an ECS and drive it from a fixed-step loop that is decoupled from `requestAnimationFrame`.

See `docs/HIGH-FREQUENCY-ARCHITECTURE.md` for the full guidance.

### `createLoop`
A fixed-timestep loop. `fixedUpdate(dt)` runs at a constant rate; `render(extrapolation)` runs once per animation frame. Simulation time advances from elapsed wall-clock time, so a dropped frame produces more fixed steps rather than a different `dt`.

```javascript
import { createLoop } from 'mini-framework';

const loop = createLoop({
  fps: 60,                          // fixed-step rate (default 60)
  fixedUpdate: (dt) => world.runSystems(dt),  // dt in SECONDS
  render: (extrapolation) => commitSprites(world, extrapolation), // once per frame
  maxFrameTime: 0.25,               // cap a frame's delta (seconds, default 0.25)
  scheduleFrame: (cb) => requestAnimationFrame(cb),  // injectable, for tests
  cancelFrame: (id) => cancelAnimationFrame(id),    // injectable, for tests
});

loop.start();
// loop.isRunning === true
loop.stop();
```

`fixedUpdate` and `render` are required. It returns `{ start, stop, isRunning, fps, fixedDt }`, where `fixedDt` is `1 / fps` in seconds. The `scheduleFrame`/`cancelFrame` options exist so the loop can be driven deterministically from a test without a real animation frame.

### `ECSWorld`
A minimal world: entities are opaque integer IDs, components are mutable plain objects stored by reference, and systems are callables that receive a snapshot of every entity matching a component signature.

```javascript
import { ECSWorld } from 'mini-framework';

const world = new ECSWorld();
const player = world.createEntity();

world.addComponent(player, 'Position', { x: 0, y: 0 });
world.addComponent(player, 'Velocity', { vx: 60, vy: 0 });

const system = world.addSystem({
  name: 'MovementSystem',
  components: ['Position', 'Velocity'],
  update(dt, entities) {
    for (const { components: { Position, Velocity } } of entities) {
      Position.x += Velocity.vx * dt;   // mutate in place
      Position.y += Velocity.vy * dt;
    }
  },
});

world.runSystems(1 / 60);
world.removeSystem(system);
```

| Member | Description |
|--------|-------------|
| `entityCount` / `systemCount` | Live counts of entities and registered systems. |
| `createEntity()` | Creates an entity and returns its integer ID. |
| `hasEntity(id)` / `destroyEntity(id)` | Test and remove an entity. `destroyEntity` also drops all of its components and returns a boolean. |
| `addComponent(id, name, data)` | Stores `data` (a plain object) under `name` and returns it. Rejects unknown entity IDs. |
| `removeComponent(id, name)` / `hasComponent(id, name)` / `getComponent(id, name)` | Per-component access. `getComponent` returns `undefined` when absent. |
| `query(names)` | Returns `[{ entity, components }]` for every entity carrying **all** `names`. Duplicate names are de-duplicated. |
| `addSystem({ name?, components, update })` | Registers a system and returns its normalised handle. `name` defaults to `'anonymous'`. |
| `removeSystem(handle)` | Removes a registered system by its handle, returning a boolean. |
| `runSystems(dt)` | Runs every system once in insertion order, each with a fresh `entities` snapshot. |

Two deliberate constraints:

- **Components are mutable and stored by reference.** Mutate the object you got back; do not replace the slot. This is what keeps the hot path allocation-free.
- **A system's `entities` array is a snapshot taken before `update` runs.** Creating, destroying, or re-componenting entities inside `update` is safe and takes effect on the next `runSystems` tick.

### Putting it together
The commit step is **yours**, not the framework's: `ECSWorld` has no rendering concept, so you write the function that pushes simulation state into the DOM.

```javascript
import { ECSWorld, createElement, createLoop, mount } from 'mini-framework';

const world = new ECSWorld();
const sprites = new Map();

for (let i = 0; i < 100; i += 1) {
  const id = world.createEntity();
  world.addComponent(id, 'Position', { x: 0, y: 0 });
  const node = createElement('div', { className: 'entity' });
  mount(node, document.querySelector('#sprites'));
  sprites.set(id, node);
}

world.addSystem({
  components: ['Position'],
  update: (dt, entities) => {
    for (const { components: { Position } } of entities) {
      Position.x += 1 * dt;
    }
  },
});

// Consumer-owned commit: direct style writes, no signals, no reconciliation.
function commitSprites(w) {
  for (const { entity, components } of w.query(['Position'])) {
    sprites.get(entity).style.transform = `translate3d(${components.Position.x}px, 0, 0)`;
  }
}

createLoop({
  fixedUpdate: (dt) => world.runSystems(dt),
  render: () => commitSprites(world),
}).start();
```

---

## 8. Validation and Error Contracts

The framework validates at the boundary and throws `TypeError` for programming errors rather than failing later with a confusing DOM error. These are the guards that actually exist:

| Call | Throws `TypeError` when |
|------|--------------------------|
| `createElement(tag, attrs, ...)` | `attrs` is `null`. This is not a hand-written guard — it is the native `TypeError` from `Object.entries(null)`. Pass `{}`, or omit the argument (the default is `{}`). |
| `registerEffect(element, stop)` | `element` is not a `DOM Element`, or `stop` is not a function. |
| `dispose(node)` | `node` is not a `DOM Node`. |
| `createStore(initial)` | `initial` is not a plain object; a key is an empty string; or a key collides with an existing getter/setter name. |
| `createRouter(routes)` | `routes` is not a non-null object, or is an array. |
| `createRouterSignalSync({ set, map })` | `options` is not a non-null object, `set` is not a function, or `map` is not a plain object. |
| `createApp({ root, container })` | `options` is not a non-null object, `root` is not a function, `container` is not a `DOM Element`, or `root()` does not return a `Node`. |
| `ECSWorld.addComponent` | The entity ID is unknown, the component name is not a non-empty string, or the data is not a plain object. |
| `ECSWorld.addSystem` | The system is not a plain object, `components` is not a non-empty array of non-empty strings, `update` is not a function, or `name` is present but not a non-empty string. |
| `ECSWorld.query(names)` | `names` is not a non-empty array of non-empty strings. |
| `createLoop(options)` | `options` is not a plain object, `fps`/`maxFrameTime` are not positive finite numbers, `fixedUpdate`/`render`/`scheduleFrame`/`cancelFrame` are not functions. |

Two cases are **warnings, not errors**, and only outside production builds:

- A non-function value on an `on*` key: no listener is attached and a `console.warn` explains why.
- A non-function value for a route that exists in the map: no handler runs and a `console.warn` explains why.

---

## Reference API

Everything below is exported from the package root (`mini-framework`, or `src/framework/index.js` in this repository). There are no other public exports.

| API | Returns | Description |
|-----|---------|-------------|
| `createElement(tag, attrs, ...children)` | the created `Node` | Creates a real DOM node with reactive bindings. `tag` is a string, or a function returning a `Node`. |
| `mount(element, container)` | `element` | Appends `element` to `container`. |
| `registerEffect(element, stop)` | `void` | Registers a `createEffect` stop function against an element for teardown. |
| `dispose(element)` | `element` (detached) | Stops every effect in the subtree, clears its registry entries, and detaches the node. |
| `getElementEffects(element)` | `Array<() => void>` | The stop functions registered on `element` (empty array if none). |
| `createSignal(initial)` | `[get, set]` | Reactive value; `set` accepts a value or an updater function. |
| `createEffect(fn)` | `stop()` | Runs `fn` immediately, re-runs it on dependency change, returns a stop function. |
| `batch(fn)` | `fn()`'s return value | Defers effect notification inside `fn` to a single microtask commit. |
| `createStore(initial)` | `store` | Plain object turned into signals: `store.key()` and `store.setKey(v)`. |
| `createRouter(routes)` | `{ start, stop }` | Hash router with manual callbacks. |
| `createRouterSignalSync({ set, map })` | `{ start, stop }` | Hash router that writes mapped values into a signal. |
| `EventBus` | singleton | Pub/sub: `EventBus.on/off/emit`. |
| `createApp({ root, container })` | `{ unmount }` | Boots the app and owns mount/teardown. |
| `createLoop(options)` | `{ start, stop, isRunning, fps, fixedDt }` | Fixed-step loop (optional ECS extension). |
| `ECSWorld` | class | Entity/component/system world (optional ECS extension). |
