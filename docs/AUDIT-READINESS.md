# Audit Readiness — TodoMVC Functional Walkthrough (C15)

> Ticket **C15 — Audit Verification**. This is the walkthrough `docs/audit.md`'s
> Functional section needs. It covers **AQ6 through AQ18** — every question the
> audit asks about the TodoMVC app — in an order a reviewer can follow with
> DevTools open.
>
> **Every reference in this file was verified against the source tree on
> 2026-09-29.** Test names are quoted verbatim from the `it(...)` titles in the
> named file; `src/...:N` references were read at the cited line. The
> verification pass is reproduced at the end, including the spot-check list.

---

## 0. How to use this file

1. `bun install && bun run dev`, then open `http://localhost:3000`.
2. Open DevTools (`Ctrl+Shift+I` on Linux/Windows, `Cmd+Option+I` on macOS).
3. Walk §2 to §4 in order. Each question gives the audit's own wording, the
   manual steps, what you should see, the automated test that proves the same
   thing, and the line of `src/todoapp/` that implements it.
4. The canonical DOM skeleton is in §1 if you want to compare structure first.
5. The gate verdicts for G2, G3 and G4 are in §5.

**Test environment**: the suites run under **happy-dom**, configured in
`vitest.config.js`. The `jsdom` environment named in `AGENTS.md` is not
installed and `tests/configHygiene.test.js:35` fails the build if it is added.
**Test command**: `bun run test` (which runs `vitest run`). `bun test` invokes
Bun's own runner, which is not the gate — `bunfig.toml:8` records why.

---

## 1. Canonical DOM skeleton

Rendered by `App()` (`src/todoapp/App.js:13`) from two todos, one completed and
one active, with the `#/` filter selected. The `▸` marks are annotations, not
markup.

```html
<div id="app">                                    ← src/todoapp/index.html:10
  <section class="todoapp">
    <header class="header">
      <h1>todos</h1>
      <input class="new-todo" placeholder="What needs to be done?" autofocus>
    </header>
    <section class="main">                        ← display:none while the list is empty
      <input id="toggle-all" class="toggle-all" type="checkbox">
      <label for="toggle-all">Mark all as complete</label>
      <ul class="todo-list">
        <li class="completed">▸ or bare <li> for an active row
          <div class="view">
            <input class="toggle" type="checkbox" checked="true">   ▸ attribute is present because the row is completed
            <label>Taste JavaScript</label>       ▸ onDblClick enters edit mode
            <button class="destroy"></button>
          </div>
          <input class="edit" value="Taste JavaScript">   ▸ + .editing on the <li> while editing
        </li>
        <li>
          <div class="view">
            <input class="toggle" type="checkbox">
            <label>Buy a unicorn</label>
            <button class="destroy"></button>
          </div>
          <input class="edit" value="Buy a unicorn">
        </li>
      </ul>
    </section>
    <footer class="footer">                      ← display:none while the list is empty
      <span class="todo-count">
        <strong>1</strong> item left            ▸ "<n> items left" when n ≠ 1
      </span>
      <ul class="filters">
        <li><a class="selected" href="#/">All</a></li>
        <li><a href="#/active">Active</a></li>
        <li><a href="#/completed">Completed</a></li>
      </ul>
      <button class="clear-completed">Clear completed</button>   ← display:none with no completed todos
    </footer>
  </section>
  <footer class="info">                          ▸ sibling of .todoapp, NOT inside it
    <p>Double-click to edit a todo</p>
    <p>Created by <a href="https://platform.zone01.gr/git/sbusho/mini-framework">Magnus Edvall, Sofia Busho, Alex Smyroglou and Ertval Karameta</a></p>
    <p>Part of <a href="http://todomvc.com">TodoMVC</a></p>
  </footer>
</div>
```

Three structural details the official examples require and this skeleton keeps:

- **`.todoapp` and `.info` are siblings.** `App()` returns a
  `DocumentFragment` (`src/todoapp/App.js:15`) so no wrapper element is
  introduced. Proven by `tests/todoStructure.test.js` — *"renders
  section.todoapp as the app root next to footer.info"*.
- **`ul.todo-list` is a direct child of `section.main`**, and
  `input#toggle-all` is followed by its `label[for="toggle-all"]` sibling — the
  stylesheet's `.toggle-all + label` rule depends on that adjacency.
- **Hidden elements stay in the DOM.** `.footer`, `.main` and
  `.clear-completed` are never removed; only their inline `display` changes
  (`Footer.js:86`, `Footer.js:50`, `MainSection.js:309`). The audit's "check the
  classes and ids in DevTools" step therefore finds the elements whether or not
  they are currently visible.

### Vendored stylesheet

| Property | Value |
|---|---|
| File | `src/todoapp/styles/todomvc-app.css` (414 lines) |
| Package | `todomvc-app-css@2.4.3` |
| Source | <https://unpkg.com/todomvc-app-css@2.4.3/index.css> |
| Provenance note | `src/todoapp/styles/todomvc-app.css:1-18` (comment header; `:19-21` are the three `biome-ignore-all` directives) |
| Linked from | `src/todoapp/index.html:7` |

The upstream rules are vendored verbatim; only a comment header and three
`biome-ignore-all` directives were added, and Biome excludes the vendored
directory so the file stays byte-identical to upstream. Tests:
`tests/todoStructure.test.js` — *"links the vendored todomvc-app.css stylesheet
from index.html"* and *"vendors a non-empty todomvc-app.css with the adjacency
rules the DOM needs"*, which asserts the presence of `.toggle-all + label`,
`.todo-list li .toggle:checked + label`, `.todo-list li .edit`,
`.todo-list li.editing .edit`, `.todo-list li.editing .view`,
`.todo-list li.completed label`, `.todo-list li .destroy`,
`.todo-list li:hover .destroy` and `.filters li a.selected`.

---

## 2. Audit questions — Functional section

`docs/audit.md` states the Functional section as a mix of setup instructions
("Open the Web Developer Tools…") and questions. Below, the setup lines are
folded into the steps of the question they belong to; the **question text is
quoted verbatim** and the `audit.md` line number is given so you can check the
source.

### AQ6 — Does it contain every element as the other todoMVCs examples?

> **Verbatim** (`docs/audit.md:17`): *"Does it contain every element as the other
> todoMVCs examples?"*
>
> Setup from `docs/audit.md:15`: *"Open the todoMVC project and compare it to
> other todoMVC project"*.

**Manual steps**

1. `bun run dev`, open `http://localhost:3000`.
2. Type `Alpha` in `.new-todo` and press <kbd>Enter</kbd>.
3. Type `Beta` and press <kbd>Enter</kbd>.
4. Click the `.toggle` checkbox inside the first row's `div.view` to complete
   `Alpha` — there is no `.beta` class anywhere in this app.
5. Compare the rendered tree against §1 above and against
   <http://todomvc.com/examples/javascript-es6/dist/>.

**Expected result**: `section.todoapp` containing `header.header`,
`section.main` and `footer.footer`; plus a sibling `footer.info` with three
paragraphs. Every element in §1 is present. `header` / `main` / `footer` are
siblings inside `.todoapp`, and `.info` is *outside* it.

**Automated proof**

| Test | File | What it asserts |
|---|---|---|
| *renders section.todoapp as the app root next to footer.info* | `tests/todoStructure.test.js:59` | `.todoapp` is `SECTION` and is the container's first child |
| *renders header.header with the h1 title inside section.todoapp* | `tests/todoStructure.test.js:68` | `header.header` with `h1` = `todos` |
| *renders section.main with #toggle-all and its sibling label* | `tests/todoStructure.test.js:85` | `input#toggle-all.toggle-all` + `label[for="toggle-all"]` |
| *renders ul.todo-list as the direct child of section.main* | `tests/todoStructure.test.js:99` | `ul.todo-list` is a direct child of `section.main` |
| *renders footer.info as a sibling of section.todoapp with three paragraphs* | `tests/todoStructure.test.js:218` | `app.nextElementSibling === info`, 3 `<p>` |

**Implementation**: `src/todoapp/App.js:13` (`App`),
`src/todoapp/components/Header.js:31`, `src/todoapp/components/MainSection.js:319`,
`src/todoapp/components/Footer.js:110`, `src/todoapp/components/InfoFooter.js:38`.

---

### AQ7 — Does it correctly correspond to those in the examples?

> **Verbatim** (`docs/audit.md:21`): *"Does it correctly correspond to those in
> the examples?"*
>
> Setup from `docs/audit.md:19`: *"Open the Web Developer Tools (Ctrl+Shift+I)
> and check for the classes, ids, etc."*

**Manual steps**

1. With the app open, run each of these in the DevTools console:
   ```js
   document.querySelector('section.todoapp')                  // .todoapp exists
   document.querySelector('header.header h1').textContent     // "todos"
   document.querySelector('input.new-todo').placeholder        // "What needs to be done?"
   document.querySelector('input#toggle-all').className       // "toggle-all"
   document.querySelector('ul.todo-list')                     // .todo-list
   document.querySelector('span.todo-count strong')           // the counter number
   document.querySelector('footer.footer button.clear-completed')  // "Clear completed"
   document.querySelector('footer.info')                      // .info exists
   ```
2. Click a todo row's checkbox and re-run
   `document.querySelector('ul.todo-list > li').className` — expect
   `"completed"`.
3. Delete every todo and re-run
   `document.querySelector('section.main').style.display` — expect `"none"`
   while `document.querySelector('section.main')` is still non-null.

**Expected result**: every selector resolves. The official structural classes
(`.new-todo`, `.toggle-all`, `.todo-list`, `.todo-count`, `.clear-completed`,
`.view`, `.toggle`, `.destroy`, `.edit`, `.completed`, `.editing`, `.filters`,
`.selected`, `.info`) and the one id (`#toggle-all`) all appear exactly where
the reference examples place them. Elements that are visually hidden remain in
the DOM with `display: none` rather than being removed.

**Automated proof**: all 16 tests in `tests/todoStructure.test.js`, notably
*gives every row the official .view toggle, label, destroy and .edit parts*
(`:118`) and *marks the completed row with li.completed and leaves the rest
unclassed* (`:145`). Row-level state persistence is additionally covered by
`tests/todoToggleAll.test.js` and `tests/todoMainVisibility.test.js`.

**Implementation**: `src/todoapp/components/TodoItem.js:119` (row structure and
`.completed` at `:122`), `src/todoapp/components/MainSection.js:319` (`.main`,
`#toggle-all`, `.todo-list`), `src/todoapp/components/Footer.js:110`
(`.footer`, `.todo-count`, `.filters`, `.clear-completed`),
`src/todoapp/components/MainSection.js:307` (`.main` visibility),
`src/todoapp/store.js:225` (`resetTodoIdsForTest` — a test-only helper, no
production effect).

---

### AQ8 — Can you add a to-do element to the to-do list?

> **Verbatim** (`docs/audit.md:23`): *"Can you add a to-do element to the to-do
> list?"*

**Manual steps**

1. Click into `.new-todo`, type `Write the walkthrough`.
2. Press <kbd>Enter</kbd>.
3. Type a second todo and press <kbd>Enter</kbd>.
4. Type `   ` (three spaces) and press <kbd>Enter</kbd>.
5. Type `still typing` and press a key other than <kbd>Enter</kbd>.

**Expected result**

- After (2): one new `<li>` appears in `.todo-list` with the label text, and
  the input is emptied.
- After (3): a second row is appended; the first row's `<li>` element is
  **not** recreated (check with a DevTools
  `$0` node marker before and after, or watch the Elements panel).
- After (4): **no** row is created — whitespace-only input is discarded.
- After (5): the input keeps `still typing`; no row is created.

**Automated proof**

| Test | File |
|---|---|
| *adds a trimmed todo, clears the input, and renders the todo label on Enter* | `tests/todoAddFlow.test.js:66` |
| *ignores non-Enter keys without clearing the input* | `tests/todoAddFlow.test.js:87` |
| *clears whitespace-only input on Enter without creating a todo* | `tests/todoAddFlow.test.js:98` |
| *reuses existing todo rows when a later todo is added* | `tests/todoAddFlow.test.js:109` |
| *adds a trimmed active todo* / *ignores empty todo text after trimming* | `tests/todoStore.test.js` (`todoapp/store.js (C02)`) |

**Implementation**: `src/todoapp/components/Header.js:12` (keydown guard at
`:13`, `addTodo` call at `:21`, input clear at `:22`, binding at
`src/todoapp/components/Header.js:40`); the store action is
`src/todoapp/store.js:49`, which trims at `:50` and rejects blank input at
`:52`.

---

### AQ9 — When you add a to-do element to the list, does the footer (element with class footer) appear as in other examples?

> **Verbatim** (`docs/audit.md:25`): *"When you add a to-do element to the list,
> does the footer (element with class footer) appear as in other examples?"*

**Manual steps**

1. On a freshly loaded page, run
   `document.querySelector('footer.footer').style.display` — expect `"none"`.
2. Confirm the element exists: `document.querySelector('footer.footer')` is
   non-null.
3. Add one todo.
4. Run the same `style.display` query — expect `""`.
5. Delete that todo; re-run the query — expect `"none"` again.

**Expected result**: the footer transitions from hidden to visible as soon as
the first todo exists and hides again when the list empties. It is never
removed from the DOM, so DevTools always shows `footer.footer`.

**Automated proof**

| Test | File |
|---|---|
| *keeps the footer in the DOM but hidden before any todos exist* | `tests/todoFooterLogic.test.js:68` |
| *shows the footer and singular count after adding one active todo* | `tests/todoFooterLogic.test.js:77` |
| *hides the footer again once every todo has been removed* | `tests/todoFooterLogic.test.js:116` |
| *reflects pre-existing todos on the first render (seed-then-mount)* | `tests/todoFooterLogic.test.js:142` |

**Implementation**: `src/todoapp/components/Footer.js:84`
(`footerVisibilityStyle`), applied as a reactive `style` prop at
`src/todoapp/components/Footer.js:115`; the predicate is `hasTodos()` at
`src/todoapp/components/Footer.js:12`.

---

### AQ10 — Can you check/uncheck a to-do element on the list?

> **Verbatim** (`docs/audit.md:27`): *"Can you check/uncheck a to-do element on
> the list?"*

**Manual steps**

1. Add two todos.
2. Click the `.toggle` checkbox on the first.
3. Inspect `document.querySelector('ul.todo-list > li').className` — expect
   `"completed"`.
4. Click the same checkbox again.
5. Inspect the class again — expect the `class` attribute to be **absent**
   (not `class=""`), matching the official examples.
6. Confirm the counter changed to `1 item left`.

**Expected result**: the row gains and loses `.completed`, the checkbox's
`checked` property tracks the store, and the row is not recreated — its
`<label>` and `<input class="edit">` are the same nodes.

**Automated proof**

| Test | File |
|---|---|
| *checks and unchecks a todo through the .toggle checkbox* | `tests/todoToggleDestroy.test.js:109` |
| *renders each todo with the required toggle and destroy controls* | `tests/todoToggleDestroy.test.js:84` |
| *toggles one todo completion state by ID* | `tests/todoStore.test.js` (`todoapp/store.js (C02)`) |
| *marks the completed row with li.completed and leaves the rest unclassed* | `tests/todoStructure.test.js:145` |

**Implementation**: the checkbox binding is
`src/todoapp/components/TodoItem.js:127` (`onChange` at `:130`) →
`src/todoapp/components/TodoItem.js:15` → `src/todoapp/store.js:142`
(`toggleTodo`). The DOM write is `syncRowChecked` at
`src/todoapp/components/MainSection.js:116`, called from `updateTodoItem` at
`src/todoapp/components/MainSection.js:155`, with the row `class` written by
`syncRowClass` at `src/todoapp/components/MainSection.js:94`.

---

### AQ11 — Can you remove a to-do element off the list?

> **Verbatim** (`docs/audit.md:29`): *"Can you remove a to-do element off the
> list?"*

**Manual steps**

1. Add three todos.
2. Click the `.destroy` button on the middle one (hover first — the button is
   revealed by the `li:hover .destroy` rule).
3. Confirm the list now has two rows, in the original order.
4. With `document.querySelector('ul.todo-list').children` open in the console,
   delete a row and re-check: the survivors keep their node identity.

**Expected result**: exactly one row is removed, the remaining rows keep their
order, and the counter drops by one. When the last todo is removed, `.footer`
and `.main` hide again.

**Automated proof**

| Test | File |
|---|---|
| *removes a todo through the .destroy button* | `tests/todoToggleDestroy.test.js:126` |
| *removes a todo by ID* / *returns false when removing a missing todo ID* | `tests/todoStore.test.js` (`todoapp/store.js (C02)`) |
| *the .destroy button tears down the row it removes* | `tests/disposeLeak.test.js` (`reconciler teardown — dispose, not node.remove() (A11 follow-up)` › `bulk removal routes`) |
| *hides the footer again once every todo has been removed* | `tests/todoFooterLogic.test.js:116` |
| *hides section.main again after the last todo is destroyed* | `tests/todoMainVisibility.test.js:88` |

**Implementation**: `src/todoapp/components/TodoItem.js:133` (the button;
`onClick` at `:135`) → `src/todoapp/components/TodoItem.js:27` →
`src/todoapp/store.js:76` (`removeTodo`). Row detachment happens in
`syncTodoList` at `src/todoapp/components/MainSection.js:182`, specifically
`dispose(node)` at `src/todoapp/components/MainSection.js:191` — which stops
the removed row's reactive effects before detaching it, so a later signal write
cannot mutate a dead node (`src/framework/dom.js:116`).

---

### AQ12 — If you click on the **Active** button, do only the unchecked to-dos appear?

> **Verbatim** (`docs/audit.md:33`): *"If you click on the **Active** button, do
> only the unchecked to-dos appear?"*
>
> Setup from `docs/audit.md:31`: *"Add at least 2 to-dos and select only one of
> them."*

**Manual steps**

1. Add three todos and check exactly one of them.
2. Click the `Active` link in `.filters`.
3. Confirm the list shows only the two unchecked todos, and that the `Active`
   link — and only that link — carries `class="selected"`.
4. Click `All` and confirm all three are back. The completed one was not
   removed from the store, only hidden.

**Expected result**: only unchecked todos are listed; `.selected` is on the
`Active` link alone; switching back to `All` restores the full list.

**Automated proof**

| Test | File |
|---|---|
| *shows only active todos and selects Active when the active filter is set* | `tests/todoFilterRouting.test.js:142` |
| *shows all todos and selects All by default* | `tests/todoFilterRouting.test.js:129` |
| *updates the filter signal, selected link, and visible rows when filter links are clicked* | `tests/todoFilterRouting.test.js:162` |
| *keeps exactly one .selected filter link for every filter* | `tests/todoStructure.test.js:197` |

**Implementation**: the filter predicate is `visibleTodos()` at
`src/todoapp/components/MainSection.js:23`, with the Active branch at
`src/todoapp/components/MainSection.js:27`. The `.selected` class is a
reactive prop at `src/todoapp/components/Footer.js:144`, computed by
`selectedFilterClass` at `src/todoapp/components/Footer.js:99`. The `href` is
`#/active` at `src/todoapp/components/Footer.js:145`.

---

### AQ13 — And if you click on the **Completed** button, do only the checked to-dos appear?

> **Verbatim** (`docs/audit.md:35`): *"And if you click on the **Completed**
> button, do only the checked to-dos appear?"*

**Manual steps**

1. From the same state (three todos, one checked), click `Completed`.
2. Confirm only the checked todo is listed and the `Completed` link alone has
   `.selected`.
3. Check a second todo while the Completed filter is active — it should appear
   immediately, because the filter effect re-runs on the todos signal.
4. Uncheck the last completed todo. The list should be empty while the
   `Completed` link stays selected.

**Expected result**: only checked todos are listed; the view is live, not a
one-time snapshot.

**Automated proof**

| Test | File |
|---|---|
| *shows only completed todos and selects Completed when the completed filter is set* | `tests/todoFilterRouting.test.js:152` |
| *does not depend on the active filter to decide visibility* | `tests/todoMainVisibility.test.js:107` |
| *keeps exactly one .selected filter link for every filter* | `tests/todoStructure.test.js:197` |

**Implementation**: the Completed branch is
`src/todoapp/components/MainSection.js:31`. The `.selected` binding for this
link is `src/todoapp/components/Footer.js:156`, with `href="#/completed"` at
`src/todoapp/components/Footer.js:157`.

---

### AQ14 — Does a **Clear Completed** button to-dos appear?

> **Verbatim** (`docs/audit.md:37`): *"Does a **Clear Completed** button to-dos
> appear?"*

**Manual steps**

1. On a fresh load, run
   `document.querySelector('.clear-completed').style.display` — expect
   `"none"`, while the button itself is still in the DOM.
2. Add two todos; re-run — still `"none"`.
3. Check one of them; re-run — expect `""` (visible).
4. Uncheck it; re-run — expect `"none"` again.

**Expected result**: the button appears as soon as at least one todo is
completed and disappears when none is. It stays in the DOM either way.

**Automated proof**

| Test | File |
|---|---|
| *keeps the clear-completed button in the DOM but hidden with no completed todos* | `tests/todoClearCompleted.test.js:61` |
| *hides the clear-completed button when the todo list is empty* | `tests/todoClearCompleted.test.js:70` |
| *shows the clear-completed button once at least one todo is completed* | `tests/todoClearCompleted.test.js:76` |
| *hides the clear-completed button again after clearing all completed todos* | `tests/todoClearCompleted.test.js:108` |
| *reflects pre-existing completed todos on the first render (seed-then-mount)* | `tests/todoClearCompleted.test.js:124` |
| *renders button.clear-completed with the official label* | `tests/todoStructure.test.js:210` |

**Implementation**: `clearCompletedVisibilityStyle` at
`src/todoapp/components/Footer.js:48` (predicate at `:50`, count at
`src/todoapp/components/Footer.js:36`), applied as the reactive `style` prop at
`src/todoapp/components/Footer.js:167`.

> **Correction to the previous tracker.** Earlier revisions of
> `docs/ticket-tracker.md` annotated AQ14 with *"⚠️ UI not wired"*. That was
> true when written and false by 2026-06. The button is wired at
> `src/todoapp/components/Footer.js:168` and the six tests above prove both
> directions. The stale marker has been removed.

---

### AQ15 — When clicking on the clear completed button, does it remove only the checked to-dos?

> **Verbatim** (`docs/audit.md:39`): *"When clicking on the clear completed
> button, does it remove only the checked to-dos?"*

**Manual steps**

1. Add three todos: `A`, `B`, `C`.
2. Check `A` and `C`.
3. Click **Clear completed**.
4. Confirm only `B` remains, in its original position relative to the store.
5. Confirm the counter reads `1 item left` and the button hides again.
6. Click **Clear completed** again with nothing completed — nothing changes.

**Expected result**: the two completed todos are removed; the active one is
untouched. No row that is still visible is recreated.

**Automated proof**

| Test | File |
|---|---|
| *removes only completed todos when clicked, leaving active todos in place* | `tests/todoClearCompleted.test.js:88` |
| *does nothing when clicked while no todos are completed* | `tests/todoClearCompleted.test.js:134` |
| *hides the clear-completed button again after clearing all completed todos* | `tests/todoClearCompleted.test.js:108` |
| *bulk removal routes › clearCompleted tears down every removed row* | `tests/disposeLeak.test.js` — the full title is nested under two `describe` blocks |
| *bulk removal routes › the .destroy button tears down the row it removes* | `tests/disposeLeak.test.js` |
| *clears completed todos and keeps active todos* | `tests/todoStore.test.js` (`todoapp/store.js (C02)`) |

**Implementation**: `onClick: handleClearCompleted` at
`src/todoapp/components/Footer.js:168` → `handleClearCompleted` at
`src/todoapp/components/Footer.js:60` → `clearCompleted()` at
`src/todoapp/store.js:191`, whose filter `todos.filter((todo) =>
!todo.completed)` is at `:193`. The write is wrapped in `batch()` at `:192`, so
dependent effects commit in one microtask — this is why the test at `:108` is
`async` and awaits a flush.

---

### AQ16 — When clicking on the **Active** and **Completed** buttons, does the URL change?

> **Verbatim** (`docs/audit.md:41`): *"When clicking on the **Active** and
> **Completed** buttons, does the URL change?"*

**Manual steps**

1. Note the address bar: `http://localhost:3000/#/`.
2. Click `Active` → the address bar becomes `…/#/active`; `.selected` moves to
   `Active`; the list filters.
3. Click `Completed` → `…/#/completed`.
4. Click `All` → `…/#/`.
5. Use the browser's **Back** button: the list returns to the Active view.
   Press **Forward** again: it returns to Completed.
6. Paste a nonsense hash such as `#/does-not-exist` and press <kbd>Enter</kbd>.
   The router redirects to `#/` and the All view returns.
7. Paste `#//` and `#/active///` — both canonicalise to a working view.

**Expected result**: the URL is the single source of truth. Clicking a link
writes the hash; the `hashchange` listener writes the filter signal. Back and
forward work because the router, not a click handler, drives the state.

**Automated proof**

| Test | File |
|---|---|
| *sets filter to "all" when hash is "#/"* | `tests/todoHashSync.test.js:48` |
| *sets filter to "active" when hash is "#/active"* | `tests/todoHashSync.test.js:56` |
| *sets filter to "completed" when hash is "#/completed"* | `tests/todoHashSync.test.js:64` |
| *updates filter to "active" on hashchange to "#/active"* | `tests/todoHashSync.test.js:74` |
| *reverts filter to "all" when navigating back to "#/"* | `tests/todoHashSync.test.js:94` |
| *tracks a full back/forward sequence* | `tests/todoHashSync.test.js:104` |
| *redirects unknown hashes to "#/" when a default "/" handler exists* | `tests/router.test.js` (`router.js (createRouter)`) |
| *strips multiple trailing slashes ("#/active///" -> "#/active")* | `tests/router.test.js` (`router.js (B06: URL normalization)`) |
| *treats bare "#//" as the root path "/"* | `tests/router.test.js` (same block) |
| *responds to programmatic location.hash assignments while running* | `tests/router.test.js` (`router.js (B06: programmatic navigation)`) |
| *updates the filter signal, selected link, and visible rows when filter links are clicked* | `tests/todoFilterRouting.test.js:162` |

**Implementation**: the link `href`s are `src/todoapp/components/Footer.js:133`
(`#/`), `:145` (`#/active`) and `:157` (`#/completed`). The router is created
and started in `src/todoapp/main.js:16` (`createRouterSignalSync` with the
route map at `:18-22`) and `src/todoapp/main.js:26`, **before** the app mounts
so the first render already has the right filter. Dispatch happens in
`src/framework/router.js:53`; the `hashchange` listener is attached in
`start()` at `src/framework/router.js:85`.

> **Note on a deferred API.** The PRD specified a programmatic
> `router.navigate(path)`. It is **not implemented** and is not required by this
> question — writing `location.hash` and letting the listener dispatch is the
> shipped mechanism. `createRouter` returns exactly `{ start, stop }`
> (`src/framework/router.js:11`). `docs/PRD.md:97` records the deferral.

---

### AQ17 — Does the counter change accordingly to your actions?

> **Verbatim** (`docs/audit.md:45`): *"Does the counter change accordingly to
> your actions?"*
>
> Setup from `docs/audit.md:43`: *"Add 3 to-dos to the list and check each one,
> keeping an eye on the counter of to-dos left to do."*

**Manual steps**

1. Add three todos — the counter reads `3 items left`.
2. Check the first — `2 items left`.
3. Check the second — `1 item left` (**singular**, not `1 items left`).
4. Check the third — `0 items left`.
5. Uncheck one — `1 item left` again.
6. Delete a todo — the count drops by one.
7. Inspect `document.querySelector('.todo-count').textContent`.

**Expected result**: the counter is the number of **active** (unchecked) todos,
never the total. It starts at `3`, ends at `0`, and the label is singular when
the count is exactly 1.

**Automated proof**

| Test | File |
|---|---|
| *counts only active todos when completion state changes* | `tests/todoFooterLogic.test.js:87` |
| *updates the counter to zero when all todos are completed* | `tests/todoFooterLogic.test.js:102` |
| *restores the singular label when the active count drops back to one* | `tests/todoFooterLogic.test.js:129` |
| *renders the footer counter with singular and plural labels* | `tests/todoStructure.test.js:158` |
| *shows the footer and singular count after adding one active todo* | `tests/todoFooterLogic.test.js:77` |

**Implementation**: `countActiveTodos` at `src/todoapp/components/Footer.js:24`
(`todos.filter(({ completed }) => !completed).length` at `:25`); the number is a
reactive child bound to a `<strong>` at
`src/todoapp/components/Footer.js:120`; the singular/plural label is a reactive
child at `src/todoapp/components/Footer.js:121` computed by
`remainingCountLabel` at `src/todoapp/components/Footer.js:72` (the ternary at
`:73`).

---

### AQ18 — If you double click a to-do element on the list can you edit that element?

> **Verbatim** (`docs/audit.md:47`): *"If you double click a to-do element on the
> list can you edit that element?"*

**Manual steps** — *entry*

1. Add a todo. Double-click its `<label>`.
2. The `<li>` gains `class="editing"`, the `.view` div is hidden by the
   stylesheet and the `.edit` input is visible and focused, pre-filled with the
   current text.
3. Type a different value but do not press <kbd>Enter</kbd>; instead add a
   second todo. The pending text is **not** clobbered.
4. Double-click a different row — `.editing` moves there.

**Manual steps** — *commit* (<kbd>Enter</kbd> or blur)

5. Double-click a row, type `Renamed`, press <kbd>Enter</kbd>. The label reads
   `Renamed` and `.editing` is gone.
6. Repeat but click outside the input instead. Same result — blur commits.
7. Double-click a row, clear the input completely, press <kbd>Enter</kbd>. The
   **todo is deleted**.
8. Repeat with a whitespace-only value and blur. The todo is deleted.
9. On a completed row, edit and commit — the row keeps `.completed`.

**Manual steps** — *cancel* (<kbd>Escape</kbd>)

10. Double-click a row, type something else, press <kbd>Escape</kbd>. The label
    is unchanged and `.editing` is gone. No store write happened.
11. Do the same on a row whose input you cleared entirely — the todo is
    **not** deleted.
12. Double-click a row, press <kbd>Escape</kbd>, then double-click it again and
    commit — the second session works normally.

**Expected result**: entry, commit (Enter or blur), trim-and-delete, and cancel
all behave as above. Escape never writes state, and the blur that follows an
Escape is a no-op rather than a second write.

**Automated proof — entry (C09)**

| Test | File |
|---|---|
| *adds the .editing class to the li when the label is double-clicked* | `tests/todoDoubleClickEdit.test.js:84` |
| *focuses the .edit input on the same row that was double-clicked* | `tests/todoDoubleClickEdit.test.js:96` |
| *seeds the .edit input value with the current todo text on entering edit mode* | `tests/todoDoubleClickEdit.test.js:108` |
| *keeps .editing on a completed row alongside the .completed class* | `tests/todoDoubleClickEdit.test.js:119` |
| *does not clobber the user's pending .edit value on unrelated store updates* | `tests/todoDoubleClickEdit.test.js:130` |
| *moves the .editing class when a different row is double-clicked* | `tests/todoDoubleClickEdit.test.js:147` |

**Automated proof — commit (C10)**

| Test | File |
|---|---|
| *saves the trimmed text and leaves edit mode when Enter is pressed* | `tests/todoEditCommit.test.js:115` |
| *saves the text and leaves edit mode when the .edit input is blurred* | `tests/todoEditCommit.test.js:131` |
| *removes the todo when the committed text is empty after trimming* | `tests/todoEditCommit.test.js:145` |
| *removes the todo when a whitespace-only edit is blurred* | `tests/todoEditCommit.test.js:162` |
| *keeps the completed flag when an edit is committed* | `tests/todoEditCommit.test.js:175` |
| *does not double-write or resurrect the row when blur follows Enter* | `tests/todoEditCommit.test.js:189` |
| *does not resurrect a todo deleted by a blank commit when blur follows* | `tests/todoEditCommit.test.js:207` |
| *commits only the row that is actually in edit mode* | `tests/todoEditCommit.test.js:221` |
| *suppresses the browser default on Enter but not on ordinary typing keys* | `tests/todoEditCommit.test.js:255` |
| *reports a trimmed commit for a known ID with non-empty text* (and 9 sibling `editTodo contract` tests) | `tests/todoStore.test.js` (`todoapp/store.js editTodo contract (C10/C11)`) |

**Automated proof — cancel (C11)**

| Test | File |
|---|---|
| *reverts the typed text and leaves edit mode when Escape is pressed* | `tests/todoEditCancel.test.js:109` |
| *does not commit the typed value when blur follows Escape* | `tests/todoEditCancel.test.js:127` |
| *does not delete the todo when Escape is pressed on a cleared input* | `tests/todoEditCancel.test.js:143` |
| *suppresses the browser default on Escape but not on ordinary typing keys* | `tests/todoEditCancel.test.js:158` |
| *ignores Escape pressed on a row that is not the editing row* | `tests/todoEditCancel.test.js:174` |
| *stops the Escape keydown from bubbling to outer handlers* | `tests/todoEditCancel.test.js:194` |
| *allows a later edit session to commit normally after a cancel* | `tests/todoEditCancel.test.js:211` |

**Implementation**

| Concern | Reference |
|---|---|
| `onDblClick` binding on the row label | `src/todoapp/components/TodoItem.js:132` |
| Enter / Escape routing from `.edit` keydown | `src/todoapp/components/TodoItem.js:89` (Enter `:94`, Escape `:100`) |
| Blur commit | `src/todoapp/components/TodoItem.js:142` |
| Edit-entry handler | `src/todoapp/components/TodoItem.js:41` |
| Commit handler | `src/todoapp/components/TodoItem.js:55` |
| Cancel handler (store write-free) | `src/todoapp/components/TodoItem.js:73` |
| Store action: trim, delete when blank | `src/todoapp/store.js:105` (trim `:110`, delete branch `:112`) |
| `.editing` class + focus applied reactively | `src/todoapp/components/MainSection.js:147` (class composition `:150-152`), focus `:242` |
| Edit target tracked outside the persistable store | `src/todoapp/store.js:14` (`editingId` signal), `:35` (`setEditingId`) |
| Row part lookup (replaced a recursive `findByClassName` walk) | `src/todoapp/components/MainSection.js:58` (`getTodoItemParts`, row-scoped `querySelector` at `:65-67`); detached-node rationale in the JSDoc at `:44-50`; covered by `tests/todoMainSectionHelpers.test.js` |

> **Correction to the previous tracker.** Earlier revisions annotated AQ18 with
> *"❌ not implemented"*. That was written when only the entry path existed. All
> three legs are now implemented and covered by 23 tests. The marker has been
> removed.

---

## 3. Questions outside the Functional section

Handled here only to say where the evidence lives. **Not duplicated.**

| Audit ID | Question | Where the answer is |
|---|---|---|
| AQ1 | No high-level framework | `tests/compliance.test.js` — 5 tests, plus `docs/ticket-tracker.md` §7 |
| AQ2–AQ5 | Documentation questions | `docs/ticket-tracker.md` §5 Gate G2 |
| AQ19 | Good practices | `docs/ticket-tracker.md` §5 Gate G4 |
| AQ20 | Performance similar to other examples | [`docs/evidence/AQ20-performance.md`](evidence/AQ20-performance.md) + `docs/evidence/bench/` |
| AQ21 | Easier DOM handling | Judgement. Supported by `docs/FRAMEWORK.md:112` |
| AQ22 | Easier routing | Judgement. Supported by `docs/FRAMEWORK.md:363` |
| AQ23 | Runs quickly and effectively | [`docs/evidence/AQ23-runtime.md`](evidence/AQ23-runtime.md) |
| AQ24 | Uses asynchronicity for performance | [`docs/evidence/AQ24-asynchronicity.md`](evidence/AQ24-asynchronicity.md) |
| AQ25 | Well done in general | Judgement. Facts in `docs/RETROSPECTIVE.md` §1 and §7 |
| AQ26 | Did you learn anything | [`docs/RETROSPECTIVE.md`](RETROSPECTIVE.md) §2, §3, §4 |
| AQ27 | Would you recommend this project | [`docs/RETROSPECTIVE.md`](RETROSPECTIVE.md) §6 |

---

## 4. Known gaps in this walkthrough

Stated rather than papered over.

- **The end-to-end chain runs in happy-dom, not in a browser.** Ticket **C14** is
  met by `tests/todoIntegration.test.js` (9 tests), which boots the real
  application through `src/todoapp/main.js` — router start, persistence
  hydrate, mount, writer subscribe — and walks add → toggle → Active →
  Completed → All → Clear completed in one session, then rename-commit,
  Escape-cancel, reload hydration and `#toggle-all`. It proves the application
  boots and behaves; it does not prove anything about how it looks. The
  per-behaviour suites above still assert each audit question in isolation.
- **No browser automation.** Nothing here drives a real Chrome/Firefox. The
  suites run under happy-dom, which has no rasteriser, no layout engine and no
  compositor. Visual fidelity to the reference examples is asserted against the
  *stylesheet rules* and the *DOM structure*, not against a screenshot.
- **The manual checklist in §2 has never been executed.** Every question in
  §2 has manual steps and an expected result, and each step is checkable by a
  reviewer with the app open — but this file was written in an environment with
  no browser, so no one has run the steps and recorded the outcome. The
  G3 "Manual browser checklist" row below is a claim about the *document*, not
  about a walkthrough that happened.
- **`.main` and `.footer` hide by inline `display`, not by removal.** This
  matches the reference examples' behaviour, but it means `element.checkVisibility()`
  and `:visible`-style checks report differently from a removal-based
  implementation. A reviewer comparing DevTools output to another example that
  removes nodes will see the same rendered result but a different DOM.
- **Timings are not quoted here.** `docs/evidence/AQ20-performance.md:151`
  records that the machine's millisecond figures vary up to 4× between runs;
  only the DOM-write counts are stable. This file therefore quotes no timing.

---

## 5. Gate sign-off

Gate criteria are quoted from `docs/ticket-tracker.md` §5.

### G2 — Documentation Gate

> **Pass criteria** (tracker §5): *"All docs are markdown and complete required
> sections. Required examples are present and aligned with current APIs."*

**Verdict: MET.**

| Criterion | Met? | Evidence |
|---|---|---|
| All docs are markdown | ✅ | 64 `.md` files under `docs/` (57 pre-existing + 7 added by the tracker/audit refresh) plus `README.md` and `AGENTS.md` at the repo root. `find docs -type f ! -name "*.md"` returns only the six `docs/evidence/bench/*.mjs` benchmark **scripts**, which are runnable evidence, not documentation. |
| Top-level framework overview (AQ3) | ✅ | `docs/FRAMEWORK.md:9` "Core Philosophy: No Virtual DOM", `:18` "Key Features" |
| Required examples (AQ4) | ✅ | `docs/FRAMEWORK.md:119` create + nest, `:171` attributes and styles, `:244` declarative events, `:261` signals, `:367` router |
| Explains how it works (AQ5) | ✅ | `docs/FRAMEWORK.md:30` "Internal Mechanics: How it Works" |
| Examples aligned with current APIs | ✅ at the time of `6b902ba`, ⚠️ not guarded | Commit `6b902ba` corrected a wrong attribute-removal rule, a `node_modules` import path that does not exist in a clone, a documented `Component` class, and a `createElement` example that threw on `null` attrs; `dispose`, `batch`, `createLoop`, `ECSWorld` and `getElementEffects` were added to the docs rather than left undocumented. Its message also records that every sample was executed under happy-dom (89 + 3 FRAMEWORK.md, 30 SDS assertions). **That execution was a one-off manual run in that commit and no harness was committed**: `grep -rln "FRAMEWORK.md\|SDS.md" tests/ docs/evidence/bench/` returns nothing, so no test executes a documentation example. The correction is real; nothing prevents it regressing. See [RETROSPECTIVE.md §4.3](RETROSPECTIVE.md). |

**Open, does not block G2**: `AGENTS.md` "Testing Guidelines" still says jsdom
and `bun test`; `docs/AGENT_WORKFLOW.md:70` still mandates `docs/pr-messages/<ID>.md`.
Both are recorded in tracker §9.1. Neither is a documentation defect in the
shipped user-facing docs — both are process documents that have drifted.

### G3 — TodoMVC Functional Gate

> **Pass criteria** (tracker §5): *"TodoMVC structure and behavior checks
> AQ6..AQ18 are fully satisfied. Integration tests and manual browser checklist
> are complete."*

**Verdict: MET on structure, behavior and integration tests. The manual
browser checklist is specified and checkable but unexecuted — see the footnote
below and §4.**

| Criterion | Met? | Evidence |
|---|---|---|
| AQ6..AQ18 structure | ✅ | §2 above, plus `tests/todoStructure.test.js` (16 tests) |
| AQ6..AQ18 behavior | ✅ | §2 above; 15 TodoMVC suites (14 per-behaviour + the C14 cross-flow suite); every question has a named passing test |
| Integration tests complete | ✅ | `tests/todoIntegration.test.js` (9 tests, C14) — a cold boot through `src/todoapp/main.js` and one session covering AQ8 → AQ17: *"walks add → toggle → Active → Completed → All → Clear completed in one session"*. |
| Manual browser checklist † | ✅ † | §2 of this file: every question has manual steps, an expected result, the automated test, and the `src/todoapp/` reference. |

† **The checklist is specified and checkable, but unexecuted.** It is a
complete, step-by-step artifact, and each step is written so a reviewer can
confirm or refute it — but this file was authored in an environment with no
browser, and no one has run the steps and recorded what they saw. Configuration
is not execution. See §4.

Gate output:

```
$ bun run test
 Test Files  27 passed (27)
      Tests  379 passed (379)
```

Re-measured at commit `4048f82`; the counts move as suites are added, so
re-run `bun run test` rather than trusting the number quoted here.

Per-question test counts, so the claim "every AQ has a named test" is checkable:

| AQ | Suite | Tests |
|---|---|---:|
| AQ6, AQ7 | `tests/todoStructure.test.js` | 16 |
| AQ8 | `tests/todoAddFlow.test.js` | 4 |
| AQ9, AQ17 | `tests/todoFooterLogic.test.js` | 7 |
| AQ10, AQ11 | `tests/todoToggleDestroy.test.js` | 3 |
| AQ12, AQ13 | `tests/todoFilterRouting.test.js` | 4 |
| AQ14, AQ15 | `tests/todoClearCompleted.test.js` | 7 |
| AQ16 | `tests/todoHashSync.test.js` + `tests/router.test.js` | 7 + 30 |
| AQ18 | `todoDoubleClickEdit` + `todoEditCommit` + `todoEditCancel` | 6 + 10 + 7 = 23 |
| cross-flow (C14) | `tests/todoIntegration.test.js` | 9 |
| supporting | `todoMainVisibility` (C16), `todoToggleAll` (C17), `todoPersistence` (C13), `todoStore`, `batchWiring`, `disposeLeak`, `todoMainSectionHelpers` | 6 + 8 + 32 + 20 + 7 + 15 + 12 |

### G4 — Compliance Quality Gate

> **Pass criteria** (tracker §5): *"No prohibited framework usage. `bun run
> test` and `bun run lint` pass."* (Earlier revisions of the tracker wrote
> `bun test` here. `bun test` is Bun's own runner and is not the gate —
> `bunfig.toml:8`.)

**Verdict: MET.**

| Criterion | Met? | Evidence |
|---|---|---|
| No prohibited framework | ✅ | `tests/compliance.test.js` — 5 tests. Zero runtime dependencies; no prohibited package in `dependencies` or `devDependencies`; no prohibited import specifier anywhere under `src/` (53 package names blocked); no `innerHTML`/`outerHTML`/`document.write` under `src/`; no `addEventListener` under `src/todoapp/`. |
| `bun run test` passes | ✅ | Output below. |
| `bun run lint` passes | ✅ | Output below. |
| Build is repeatable | ✅ | `bun run build` output below; `emptyOutDir: true` at `vite.config.js:18`, locked by `tests/configHygiene.test.js:58`. |
| Enforced in CI | ✅ ⚠️ | `.github/workflows/ci.yml` runs lint, test, build and policy as four separate steps on `bun install --frozen-lockfile`. Asserted by `tests/configHygiene.test.js:64`. **Caveat**: the workflow is committed and its shape is asserted, but it has **never run on GitHub Actions** — there is no run URL and no CI log in this repository. Configuration is not execution; the evidence above is that the four commands pass *locally*, not that GitHub has ever executed them. |

#### Command output — `bun run test`

```
$ bun run test
$ vitest run

 RUN  v4.1.4 /home/ertval/code/zone-modules/mini-framework


 Test Files  27 passed (27)
      Tests  379 passed (379)
   Start at  20:01:47
   Duration  4.44s (transform 2.50s, setup 0ms, import 5.07s, tests 6.99s, environment 20.45s)
```

The duration varies with machine load — 4.4 s on an idle container, up to 6.9 s with a
second agent running suites alongside it. The 379/27 counts are the load-bearing part.

#### Command output — `bun run lint`

```
$ bun run lint
$ biome check .
Checked 57 files in 84ms. No fixes applied.
```

#### Command output — `bun run build`

```
$ bun run build
$ vite build
vite v6.4.2 building for production...
transforming...
✓ 19 modules transformed.
rendering chunks...
computing gzip size...
../../dist/index.html                  0.38 kB │ gzip: 0.26 kB
../../dist/assets/index-BrgeSQVE.css   5.65 kB │ gzip: 1.85 kB
../../dist/assets/index-CyVU3Grg.js   12.31 kB │ gzip: 4.53 kB
✓ built in 215ms
```

Byte counts re-derived at commit `4048f82`:
`dist/index.html` 375 B raw / 274 B gzip -9, `index-*.css` 5 652 / 1 851,
`index-*.js` 12 306 / 4 574 — **18 333 B raw / 6 699 B gzip** in total. The JS
filename is a content hash and moves with every source change.

#### Command output — `bun run policy` (lint → test → build, the aggregate gate)

```
$ bun run policy
```

`policy` is a composition of the three commands above (`package.json:13`) and
constitutes G4's full gate in CI.

---

## 6. Reference verification

Every test title and every `src/...:N` cited above was checked mechanically on
2026-09-29. Method and results:

1. **Test titles** were extracted from the Vitest JSON report
   (`vitest run --reporter=json`) — 367 titles across 26 files at the time of
   the pass, re-confirmed at 379 titles across 27 files on 2026-09-29 after
   `tests/todoMainSectionHelpers.test.js` was added — and every
   title quoted in this file was matched against that set. **Result: 0
   unmatched.** Two transcription errors were found and fixed during the pass:
   *"updates the counter to zero when all todos are completed"* had been typed
   as `…all todos is completed` in `docs/ticket-tracker.md`, and two titles in
   §2 AQ16 had been abbreviated with an ellipsis instead of quoted in full.
   Three titles are cited with a `describe › it` prefix
   (`bulk removal routes › …`) because they are nested two levels deep; the
   full titles were confirmed by grep.
2. **`src/...:N` references** were read at the cited line and compared against
   the claim. Every `file:line` citation in this file was re-derived from the
   source tree: each one resolves to a real file and to a line inside it, and
   each was read to confirm it names the construct the sentence attributes to
   it. The total is reproducible with the `rg` one-liner in the block below.
   **Six were off and were corrected in the first pass**:
   `TodoItem.js:126` → `:127`, `Footer.js:146` → `:145`,
   `Footer.js:158` → `:157`, `store.js:205` → `:225`, and `bunfig.toml:6` → `:8`
   (twice). **A later pass, after the recursive `findByClassName` helper in
   `src/todoapp/components/MainSection.js` was replaced by row-scoped
   `querySelector` calls**, corrected eleven more. Ten are in this file:
   `MainSection.js:322` → `:307` (twice), `:334` → `:319` (twice),
   `:197` → `:182`, `:206` → `:191`, `:131` → `:116`, `:170` → `:155`,
   `:109` → `:94`, `:162` → `:147` and its focus line `:257` → `:242`.
   `docs/RETROSPECTIVE.md` needed three (`:197` → `:182`, `:148` → `:136`,
   and `TodoItem.js:96` → `:89` with the two `preventDefault()` calls now cited at
   `:95` and `:101`), `docs/evidence/AQ20-performance.md` three (`:197` → `:182`,
   `:109` → `:94`, `:162` → `:157`), and `docs/evidence/AQ23-runtime.md` the two
   `MainSection.js` citations in its §6 table. Two further corrections in
   `docs/evidence/AQ24-asynchronicity.md` were unrelated to that rewrite: the
   `batch()` call sites in `src/todoapp/persist.js` are at `:253` and `:277`, not
   `:187` and `:210`.
3. **Structural-parity suite**: 16 tests, all passing, covering the official
   TodoMVC skeleton and the 9 adjacency rules the stylesheet relies on.

Reproduce with:

```bash
bun run test                          # 379 tests, 27 files (re-measured 2026-09-29)
npx vitest run --reporter=json --outputFile=/tmp/r.json   # machine-readable titles
rg -oN '[A-Za-z0-9_./-]+\.[A-Za-z]+:[0-9]+' docs/AUDIT-READINESS.md \
  | sort -u | wc -l                  # unique file:line citations in this file
rg -n "editTodo" src/todoapp/store.js                     # spot-check any citation
```
