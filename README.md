# mini-framework

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero-success)](package.json)
[![ES2026+](https://img.shields.io/badge/JS-ES2026%2B-yellow)](https://tc39.es/)

mini-framework is a zero-dependency JavaScript framework project focused on satisfying this repository's requirements and audit criteria:

- docs/requirements.md
- docs/audit.md

The primary deliverable in this repository is a fully compliant TodoMVC built with the framework.

The framework is also designed to handle high-frequency workloads (for example Bomberman in a separate project) through fine-grained reactivity and optional ECS utilities, without changing the core scope of this repository.

## Features

- DOM abstraction through createElement and direct DOM composition
- Fine-grained state reactivity with createSignal and createEffect
- Hash-based routing for URL/state synchronization
- Framework-level event handling through EventBus and declarative handlers
- Optional ECS loop utilities for performance-oriented consumers
- Zero runtime dependencies

## Tech Stack

- Core: ES2026+ JavaScript
- Modules: native ES Modules
- Dev tooling: Vite 6, Vitest, Biome
- Styling: vanilla CSS

## Quick Start

### Install

```bash
bun install
```

### Run TodoMVC demo

```bash
bun run dev
```

### Run tests

```bash
bun test
```

## Usage Example

### Create element and event

```javascript
import { createElement } from './framework/index.js';

const button = createElement(
  'button',
  {
    class: 'btn',
    onClick: () => alert('clicked')
  },
  'Click'
);
```

### Create signal and effect

```javascript
import { createSignal, createEffect } from './framework/index.js';

const [count, setCount] = createSignal(0);

createEffect(() => {
  console.log('count:', count());
});

setCount((prev) => prev + 1);
```

### Create router

```javascript
import { createRouter } from './framework/index.js';

const router = createRouter({
  '/': () => {},
  '/active': () => {},
  '/completed': () => {}
});

router.start();
```

## Project Structure

```text
mini-framework/
├── src/
│   ├── framework/
│   │   ├── dom.js
│   │   ├── component.js
│   │   ├── store.js
│   │   ├── router.js
│   │   ├── events.js
│   │   ├── ecs.js
│   │   └── index.js
│   └── todoapp/
├── tests/
└── docs/
```

## Documentation

See docs/FRAMEWORK.md for framework concepts and API examples.

## License

Distributed under GPL v3. See LICENSE for details.
