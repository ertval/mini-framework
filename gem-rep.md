Viewed bomberman-req.md:1-78
Viewed bomberman-audit.md:1-87
Viewed bomberman-prd.md:1-408
Viewed PRD.md:1-293
Viewed SDS.md:1-296
Viewed AGENTS.md:1-212

Based on a careful review of the `mini-framework` architecture alongside the `Ms. Ghostman` (Bomberman-style) PRD, Requirements, and Audit files, I can conclude that **the current architecture of `mini-framework` is explicitly optimized for standard web applications (like TodoMVC) and is fundamentally hostile to high-performance, 60 FPS game development.**

To meet the strict performance requirements (60 FPS, no canvas, no GC jank, fixed-step simulation) while using an ECS (Entity-Component-System) architecture, the `mini-framework` needs to be extended. 

Here is the analysis of the bottlenecks and the proposed optimizations to make `mini-framework` game-ready.

---

### 🛑 1. Current Bottlenecks for Game Development

#### A. The Virtual DOM (GC Junk & CPU Overhead)
`mini-framework` currently uses a reactive Virtual DOM where state changes trigger a full tree re-render `createElement` and subsequent `diff`/`patch` cycle. 
- **The Problem:** In a game running at 60 FPS, generating a new VNode tree for a 15x11 grid + entities 60 times a second will flood the Garbage Collector (GC), causing heavy stuttering and frame drops.
- **ECS Mismatch:** ECS architectures update data every frame. Pushing ECS updates through an immutable VDOM tree is incredibly inefficient.

#### B. Immutable Reactivity (`createStore`)
The current store expects immutable updates (`store.setState(prev => ({...prev}))`).
- **The Problem:** Re-allocating arrays and objects for ghost positions, velocities, and timers on every single frame will completely destroy memory performance. Games rely on **mutable state** and object pooling.

#### C. Render / Paint Thrashing
The game documentation specifically asks for CSS `transform: translate()` for smooth movement and layer promotion (Hardware Acceleration).
- **The Problem:** The VDOM `diff/patch` algorithm is generalized. Rapidly updating `style` strings through VDOM patching is substantially slower than maintaining direct object references to the DOM nodes and mutating `element.style.transform`.

---

### 🛠️ 2. Proposed Optimizations for `mini-framework`

To support `Ms. Ghostman` properly without breaking TodoMVC, we need to add **"escape hatches"** and **game loop constructs** to the framework.

#### Optimization 1: "Direct DOM Refs" (The Escape Hatch)
We need a way to render the initial DOM structure using the framework's VDOM, but then grab direct references to those real DOM elements to mutate them directly during the `requestAnimationFrame` loop.
- **Change:** Add a `ref` attribute feature to `createElement` and `patch`. 
- **How it helps:** The game can map Entity IDs directly to real DOM elements (`ghostElement.style.transform = ...`), entirely bypassing the `diff`/`patch` cycle for 60 FPS positional updates.

#### Optimization 2: Separation of HUD (VDOM) vs. Simulation (Direct DOM)
We optimize the architecture by treating the application as two layers:
1. **The HUD / Menus:** Uses standard `mini-framework` VDOM, `createStore`, and Component reactivity. It only updates when score, lives, or the 1-second timer changes.
2. **The Game Board:** Managed directly by the ECS. We use VDOM to mount the `div.board` array *once*, and then let the ECS simulation mutate the DOM nodes directly during its **DOM Commit Phase**.
- **Change:** Add a `shouldUpdate` or `memo` bailout feature to the `diff` algorithm so branches of the VDOM (like the game board) can completely ignore state updates and avoid being diffed.

#### Optimization 3: Game Loop Store (Mutable State)
We need a variant of the store—or a new module specifically for the game simulation (`src/framework/ecs.js`)—that supports mutable state.
- **Change:** Provide a way to subscribe to the rendering phase without binding it to the reactive immutable store. We need an abstraction over `requestAnimationFrame` that calls the ECS systems without triggering a VDOM re-render.
- **How it helps:** The ECS systems can mutate `position.x`, `position.y` in typed arrays or pre-allocated objects (zero allocations per frame), and apply "Render Intents" directly to the elements.

#### Optimization 4: Object Pooling Support
In `Ms. Ghostman`, Bombs and Fire elements are rapidly created and destroyed. 
- **Change:** The framework could benefit from an implementation of **Object Pooling** for elements, or simply advise the game code to use pre-allocated, hidden DOM elements (e.g., 10 Bomb `div`s that are toggled via `display: none` rather than constantly mounting/unmounting them via the VDOM).

### 🚀 Recommended Action Plan

If we are to build the game right now, I propose we add the following small features to `mini-framework` before writing the game logic:

1. **Add `ref` support to `vdom.js`**: Allow attaching a callback to VNodes that gives the developer the actual `HTMLElement` once mounted.
2. **Add a `bypassed` or `memoized` node type**: Allow the `diff` engine to skip over the main game container so it doesn't waste CPU scanning it.
3. **Build an `ECS World` helper** alongside `router.js` and `store.js` that gives the developer a deterministic `fixedUpdate(dt)` and standard `render(extrapolation)` loop wired cleanly into the browser's `requestAnimationFrame`.

Would you like me to start implementing these performance escape hatches into the `mini-framework` source code so it is ready for the `Ms. Ghostman` ECS architecture?