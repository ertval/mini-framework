# ⚡️ mini-framework

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero-success)](package.json)
[![ES2026+](https://img.shields.io/badge/JS-ES2026%2B-yellow)](https://tc39.es/)

**mini-framework** is a zero-dependency, modern JavaScript UI micro-framework designed for developers who value simplicity, performance, and complete architectural control. Inspired by the ergonomics of Svelte but powered by a lightweight Virtual DOM engine, it provides everything you need to build robust client-side applications in < 5KB.

---

## 🚀 Features

- **💎 Virtual DOM**: Efficient `diff` & `patch` reconciliation for high-performance UI updates.
- **🛰️ Hash Router**: Seamless synchronisation between URL hashes and application state.
- **🧠 Reactive Store**: Centralised, observable state management with a simple immutable API.
- **📣 Event Bus**: A powerful pub/sub system for decoupled component communication.
- **✨ Declarative API**: Build UIs entirely in JavaScript without the need for JSX or heavy build steps.
- **📦 Zero Runtime Dependencies**: Pure ES2026+ code. No baggage, just performance.

---

## 🛠 Tech Stack

- **Core**: ES2026+ JavaScript (using `using`, top-level `await`, `structuredClone`)
- **Modules**: Native ES Modules (ESM)
- **Dev Tooling**: Vite 6, Vitest, Biome (Linting & Formatting)
- **CSS**: Vanilla CSS 3

---

## 📖 Quick Start

### Installation

Clone the repository and install the development dependencies:

```bash
git clone https://github.com/your-username/mini-framework.git
cd mini-framework
npm install
```

### Running the Demo

The project includes a pixel-perfect **TodoMVC** implementation that demonstrates the full power of the framework.

```bash
npm run dev
```
Navigate to `http://localhost:5173` to see it in action.

---

## 💻 Usage Example

### 1. Create a Component
```javascript
import { Component } from './framework/component.js';
import { createElement } from './framework/vdom.js';

export class TodoItem extends Component {
  render() {
    const { todo, onToggle } = this.props;
    return createElement('li', { class: todo.completed ? 'completed' : '' },
      createElement('div', { class: 'view' },
        createElement('input', { 
          class: 'toggle', 
          type: 'checkbox', 
          checked: todo.completed,
          onChange: () => onToggle(todo.id)
        }),
        createElement('label', {}, todo.text)
      )
    );
  }
}
```

### 2. Manage State
```javascript
import { createStore } from './framework/store.js';

const store = createStore({ todos: [] });

store.setState(state => ({
  ...state,
  todos: [...state.todos, { id: 1, text: 'Build a framework', completed: false }]
}));
```

### 3. Setup Routing
```javascript
import { createRouter } from './framework/router.js';

const router = createRouter({
  '/': () => console.log('All todos'),
  '/active': () => console.log('Active tasks'),
  '/completed': () => console.log('Done!')
});

router.start();
```

---

## 📂 Project Structure

```text
mini-framework/
├── src/
│   ├── framework/          # The library core
│   │   ├── vdom.js         # Virtual DOM & reconciliation
│   │   ├── component.js    # Base Component abstractions
│   │   ├── store.js        # State management
│   │   ├── router.js       # Hash-based routing
│   │   └── events.js       # EventBus system
│   └── todoapp/            # TodoMVC Reference Application
├── tests/                  # Full test suite (Vitest)
└── docs/                   # Detailed documentation & PRD
```

---

## 🧪 Testing

Run the Vitest suite to ensure framework stability:

```bash
npm test
```

---

## 📜 Documentation

For a deep dive into the framework internals and full API reference, check out the [Framework Guide](docs/FRAMEWORK.md).

---

## ⚖️ License

Distributed under the **GNU GPL v3 License**. See `LICENSE` for more information.

---

<p align="center">
  Created with ❤️ by the mini-framework team.
</p>
