# mini-framework Documentation

Version: 1.0  
Purpose: User guide and API reference for the mini-framework project in this repository.

## 1. Overview

mini-framework is a zero-dependency JavaScript framework built to satisfy this repository requirements:

- DOM abstraction
- Routing system
- State management
- Event handling

The reference application in this repository is TodoMVC. The same core can be optimized for high-frequency workloads in downstream projects.

### Core Features

- Direct DOM composition with createElement
- Fine-grained reactivity through createSignal and createEffect
- Hash routing with createRouter
- Framework-level events with EventBus
- Optional ECS helpers for performance-oriented consumers

## 2. Getting Started

### Installation

```bash
bun install
```

### Basic App Setup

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

## 3. DOM Abstraction Examples

### Create an element

```javascript
import { createElement } from './framework/index.js';

const title = createElement('h1', {}, 'todos');
```

### Add attributes to an element

```javascript
const input = createElement('input', {
  class: 'new-todo',
  id: 'todo-input',
  placeholder: 'What needs to be done?',
  autofocus: true
});
```

### Create an event

```javascript
const button = createElement(
  'button',
  { onClick: () => console.log('clicked') },
  'Add'
);
```

### Nest elements

```javascript
const app = createElement(
  'section',
  { class: 'todoapp' },
  createElement('header', { class: 'header' }, title, input),
  createElement('section', { class: 'main' }, createElement('ul', { class: 'todo-list' }))
);
```

## 4. State Management

mini-framework uses fine-grained reactivity. Signals represent reactive values, and effects rerun only when dependencies change.

```javascript
import { createSignal, createEffect } from './framework/index.js';

const [count, setCount] = createSignal(0);

createEffect(() => {
  console.log('count changed:', count());
});

setCount((prev) => prev + 1);
```

## 5. Routing

Routing synchronizes URL hash with application state.

```javascript
import { createRouter } from './framework/index.js';

const router = createRouter({
  '/': () => setFilter('all'),
  '/active': () => setFilter('active'),
  '/completed': () => setFilter('completed')
});

router.start();
```

## 6. Event Handling

Use declarative on* handlers for DOM events and EventBus for app-level events.

```javascript
import { createElement, eventBus } from './framework/index.js';

const el = createElement('button', {
  onClick: () => eventBus.emit('todo:add-requested')
}, 'Request Add');

eventBus.on('todo:add-requested', () => {
  // application logic
});
```

## 7. How It Works

1. createElement builds real DOM nodes.
2. Signals hold reactive values.
3. Effects track dependencies and rerun when values change.
4. Reactive bindings update only the affected DOM attributes/text.
5. createApp wires root component, state, and lifecycle hooks.

This is why updates are localized: the framework does not need to diff a full application tree to update a single text node.

## 8. Inversion of Control

The framework owns the render/lifecycle flow. Application code provides components and state hooks; mini-framework decides when to call lifecycle/render logic.

## 9. Optional Performance Extension

For high-frequency workloads in downstream projects, the framework can expose ECS helpers. In that model:

- fixedUpdate handles deterministic simulation
- render handles batched DOM commit
- reactive UI remains responsible for static shell and HUD

This extension does not change this repository primary scope (requirements + audit + TodoMVC).

## 10. API Reference

| API | Description |
|-----|-------------|
| createElement(tag, attrs, ...children) | Create and return a DOM element with nested children. |
| createSignal(initialValue) | Create a reactive getter/setter pair. |
| createEffect(fn) | Run fn and rerun it when tracked signals change. |
| createStore(initialState) | Optional higher-level store built on top of signals. |
| createRouter(routes) | Register hash routes and start route handling. |
| createApp(options) | Bootstrap the root app into a container. |
| EventBus / eventBus | App-level pub/sub event system. |
| ECSWorld / createLoop | Optional performance helpers for fixed-step loops. |
