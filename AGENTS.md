# AGENTS.md — mini-framework

> Coding agent instructions for the **mini-framework** project.
> Read this file in full before writing any code.

---

## Project Overview

**mini-framework** is a zero-dependency JavaScript UI micro-framework that provides:

1. **Virtual DOM** — `createElement`, `render`, `diff`, `patch`
2. **Hash Router** — `createRouter`, URL ↔ state synchronisation
3. **State Store** — `createStore`, centralised observable state
4. **Event System** — `EventBus` (pub/sub) + declarative event binding

A **TodoMVC** reference application demonstrates the framework and must pass a strict [audit checklist](docs/audit.md).

---

## Source of Truth

| Document | Path | Purpose |
|----------|------|---------|
| Requirements | `docs/requirements.md` | What must be built |
| Audit Gate | `docs/audit.md` | Pass/fail acceptance criteria |
| PRD | `docs/PRD.md` | Detailed requirements & architecture |
| This file | `AGENTS.md` | Agent coding guidelines |

**Always verify your work against `docs/audit.md` before marking a ticket done.**

---

## Technology Constraints

| Rule | Detail |
|------|--------|
| **Language** | ES2026+ JavaScript only. Use modern features: `using`, top-level `await`, `structuredClone`, `Object.groupBy`, arrow functions, destructuring, optional chaining, nullish coalescing. |
| **Modules** | ES Modules (`import`/`export`). No CommonJS (`require`). |
| **Runtime deps** | **ZERO**. `dependencies` in `package.json` must be empty. |
| **Dev deps** | Vite 6 (bundler/dev server), Vitest (testing), ESLint 9 flat config. |
| **CSS** | Vanilla CSS. TodoMVC uses the official `todomvc-app-css` stylesheet. |
| **No frameworks** | Do NOT import React, Angular, Vue, Svelte, Lit, or any UI library. |

---

## Directory Structure

```
mini-framework/
├── src/
│   ├── framework/          # The library — ALL framework code goes here
│   │   ├── vdom.js         # VNode, createElement, render, diff, patch
│   │   ├── component.js    # Component base class, lifecycle helpers
│   │   ├── store.js        # createStore (state management)
│   │   ├── router.js       # createRouter (hash routing)
│   │   ├── events.js       # EventBus (emit, on, off)
│   │   └── index.js        # Barrel re-export of public API
│   └── todoapp/            # TodoMVC demo app
│       ├── index.html
│       ├── app.js
│       ├── components/
│       │   ├── TodoHeader.js
│       │   ├── TodoItem.js
│       │   ├── TodoList.js
│       │   ├── TodoFooter.js
│       │   └── InfoFooter.js
│       ├── store.js
│       ├── router.js
│       └── styles/
│           └── todomvc.css
├── tests/
│   ├── vdom.test.js
│   ├── store.test.js
│   ├── router.test.js
│   └── events.test.js
├── docs/
│   ├── FRAMEWORK.md        # User-facing framework documentation
│   ├── PRD.md
│   ├── audit.md            # READ-ONLY
│   └── requirements.md     # READ-ONLY
├── AGENTS.md               # THIS FILE — READ-ONLY
├── README.md
├── package.json
├── vite.config.js
└── .gitignore
```

---

## Coding Standards

### General

- Use `const` by default; `let` when reassignment is needed. Never use `var`.
- Prefer arrow functions for callbacks; use named `function` declarations for top-level exports.
- Use template literals over string concatenation.
- Destructure function parameters and imports.
- Keep functions small (< 40 lines). Extract helpers.
- No `console.log` in production code (use only in dev/debug, guard with `if (import.meta.env.DEV)`).

### Naming Conventions

| Entity | Convention | Example |
|--------|-----------|---------|
| Files | `camelCase.js` for modules, `PascalCase.js` for components | `vdom.js`, `TodoItem.js` |
| Functions | `camelCase` | `createElement`, `createStore` |
| Classes | `PascalCase` | `EventBus`, `Component` |
| Constants | `UPPER_SNAKE_CASE` | `ENTER_KEY`, `ESCAPE_KEY` |
| Private/internal | Prefix with `_` | `_applyPatches` |

### Module Pattern

```js
// ✅ Correct — named exports, pure functions
export function createElement(tag, attrs = {}, ...children) {
  return { tag, attrs, children: children.flat() };
}

// ❌ Wrong — default export, side effects at module level
export default class { … }
```

### Event Handling

The framework provides its **own** event system. Do NOT use raw `addEventListener` in the TodoMVC app. Instead:

```js
// Declarative binding via VNode attributes
createElement('button', { onClick: handleClick }, 'Click me');

// Application-level events via EventBus
import { eventBus } from '../framework/index.js';
eventBus.on('todo:added', handler);
eventBus.emit('todo:added', { text: 'New todo' });
```

### Virtual DOM

VNodes are plain objects:

```js
{
  tag: 'div',          // string | null (null = text node wrapper)
  attrs: { class: 'foo', onClick: fn },
  children: [
    'Hello',           // text node
    { tag: 'span', attrs: {}, children: [] }
  ]
}
```

- Children can be strings (text nodes), VNode objects, or `null`/`undefined` (skipped).
- Attributes starting with `on` (camelCase) are event handlers: `onClick`, `onDblclick`, `onKeydown`.
- All other attributes map to DOM attributes/properties.
- `class` (not `className`), `id`, `type`, `value`, `checked`, `placeholder`, `style`, `for`, `data-*`.

### State Store API

```js
const store = createStore({
  todos: [],
  filter: 'all'   // 'all' | 'active' | 'completed'
});

store.getState();                    // returns current state
store.setState(prev => ({           // immutable update
  ...prev,
  todos: [...prev.todos, newTodo]
}));
store.subscribe(state => render()); // re-render on change
```

**Immutability**: Always return a new object from `setState`. Never mutate state directly.

### Router API

```js
const router = createRouter({
  '/':          () => store.setState(s => ({ ...s, filter: 'all' })),
  '/active':    () => store.setState(s => ({ ...s, filter: 'active' })),
  '/completed': () => store.setState(s => ({ ...s, filter: 'completed' })),
});

router.start();  // listen to hashchange, run initial route
```

---

## TodoMVC — Critical DOM Structure

The audit checks the DOM for specific selectors. **This structure is mandatory**:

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
      <li class="">  <!-- add class "completed" / "editing" -->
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

> [!CAUTION]
> Missing or incorrect class names / IDs will **fail the audit**. Always verify rendered output against this template.

---

## TodoMVC Behaviors Checklist

Before completing any TodoMVC ticket, verify:

- [ ] **Add**: Press Enter in `.new-todo` → new todo appears; input clears.
- [ ] **Toggle**: Click `.toggle` checkbox → todo gets/loses `.completed` class.
- [ ] **Delete**: Click `.destroy` button → todo removed.
- [ ] **Edit**: Double-click `label` → `li` gets `.editing` class; `.edit` input focused.
- [ ] **Edit commit**: Press Enter or blur `.edit` → saves; `.editing` removed.
- [ ] **Edit cancel**: Press Escape in `.edit` → reverts; `.editing` removed.
- [ ] **Footer visibility**: Shows when ≥ 1 todo; hidden when 0.
- [ ] **Counter**: `.todo-count` shows number of active (unchecked) todos.
- [ ] **Filter — All**: Shows all todos. `a[href="#/"]` gets `.selected`.
- [ ] **Filter — Active**: Shows only unchecked. `a[href="#/active"]` gets `.selected`.
- [ ] **Filter — Completed**: Shows only checked. `a[href="#/completed"]` gets `.selected`.
- [ ] **Clear completed**: Visible when ≥ 1 completed; removes all completed on click.
- [ ] **Toggle all**: Checks/unchecks all todos.
- [ ] **URL sync**: Clicking filters changes `location.hash`.
- [ ] **Persistence**: (Optional bonus) Todos persist via `localStorage`.

---

## Testing Guidelines

- Use **Vitest** for unit tests.
- Co-locate tests in `tests/` mirroring `src/framework/`.
- Test file naming: `<module>.test.js`.
- Mock the DOM with `jsdom` (Vitest environment).
- Every public API function must have ≥ 1 test.
- Run tests: `npm test`.

```js
// Example test
import { describe, it, expect } from 'vitest';
import { createElement } from '../src/framework/vdom.js';

describe('createElement', () => {
  it('creates a VNode with tag, attrs, and children', () => {
    const vnode = createElement('div', { class: 'foo' }, 'hello');
    expect(vnode).toEqual({
      tag: 'div',
      attrs: { class: 'foo' },
      children: ['hello'],
    });
  });
});
```

---

## Development Workflow

```bash
npm install          # Install dev dependencies (Vite, Vitest, ESLint)
npm run dev          # Start Vite dev server (serves src/todoapp/)
npm test             # Run Vitest
npm run lint         # Run ESLint
npm run build        # Production build (only when needed)
```

---

## Commit & Branch Conventions

| Branch | Purpose |
|--------|---------|
| `main` | Stable, audit-ready code |
| `feat/<ticket-id>-<short-desc>` | Feature branches per ticket |
| `fix/<ticket-id>-<short-desc>` | Bug fix branches |

Commit messages: `feat(vdom): implement createElement and render`

---

## PR Checklist (for each ticket)

- [ ] Code compiles and runs (`npm run dev`).
- [ ] All existing tests pass (`npm test`).
- [ ] New code has tests where applicable.
- [ ] ESLint passes (`npm run lint`).
- [ ] No runtime dependencies added.
- [ ] Audit checklist items covered by this ticket still pass.
- [ ] Documentation updated if public API changed.
