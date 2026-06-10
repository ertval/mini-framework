/**
 * Entity-Component-System (ECS) — minimal world container.
 *
 * Scope (ticket **B09**):
 *   - Entity creation / destruction (entities are opaque integer IDs).
 *   - Component attachment (raw, **mutable** data records keyed by name).
 *   - Systems: callables that process every entity matching a component signature.
 *
 * The framework's primary contract is fine-grained reactivity (Signals).
 * The ECS bypasses that contract by design: high-frequency workloads
 * (games, simulations) need in-place mutation and zero allocations per
 * tick to stay within a 16 ms frame budget — see `docs/HIGH-FREQUENCY-ARCHITECTURE.md`.
 *
 * Component data is stored **by reference**; systems are expected to mutate
 * it in place. Do NOT replace a component slot by reassigning — call
 * `addComponent` to overwrite, or mutate the returned data object directly.
 *
 * @example
 * const world = new ECSWorld();
 * const e = world.createEntity();
 * world.addComponent(e, 'Position', { x: 0, y: 0 });
 * world.addComponent(e, 'Velocity', { vx: 1, vy: 0 });
 *
 * world.addSystem({
 *   name: 'MovementSystem',
 *   components: ['Position', 'Velocity'],
 *   update(dt, entities) {
 *     for (const { components: { Position, Velocity } } of entities) {
 *       Position.x += Velocity.vx * dt;
 *       Position.y += Velocity.vy * dt;
 *     }
 *   },
 * });
 *
 * world.runSystems(1 / 60);
 */

function isPlainObject(value) {
	return (
		value !== null &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		Object.getPrototypeOf(value) === Object.prototype
	);
}

function assertNonEmptyString(value, label) {
	if (typeof value !== 'string' || value.length === 0) {
		throw new TypeError(`${label} must be a non-empty string`);
	}
}

function assertComponentList(value, label) {
	if (!Array.isArray(value) || value.length === 0) {
		throw new TypeError(`${label} must be a non-empty array of component names`);
	}
	for (const name of value) {
		assertNonEmptyString(name, `${label} entry`);
	}
}

/** Preserves first-occurrence order; drops duplicate component names in a signature. */
function dedupeComponentNames(names) {
	const seen = new Set();
	const unique = [];
	for (const name of names) {
		if (!seen.has(name)) {
			seen.add(name);
			unique.push(name);
		}
	}
	return unique;
}

export class ECSWorld {
	constructor() {
		/** Monotonic id counter — never reused so stale references can't alias a new entity. */
		this._nextEntityId = 1;
		/** @type {Set<number>} */
		this._entities = new Set();
		/** Per-component storage: name -> entityId -> data. Optimised for signature queries. */
		/** @type {Map<string, Map<number, object>>} */
		this._components = new Map();
		/** Systems run in insertion order. */
		/** @type {Array<{ name: string, components: string[], update: (dt: number, entities: Iterable<{ entity: number, components: Record<string, object> }>) => void }>} */
		this._systems = [];
	}

	get entityCount() {
		return this._entities.size;
	}

	get systemCount() {
		return this._systems.length;
	}

	createEntity() {
		const id = this._nextEntityId++;
		this._entities.add(id);
		return id;
	}

	hasEntity(entity) {
		return this._entities.has(entity);
	}

	destroyEntity(entity) {
		if (!this._entities.has(entity)) {
			return false;
		}
		this._entities.delete(entity);
		for (const store of this._components.values()) {
			store.delete(entity);
		}
		return true;
	}

	addComponent(entity, name, data) {
		if (!this._entities.has(entity)) {
			throw new TypeError(`ECSWorld.addComponent: unknown entity ${entity}`);
		}
		assertNonEmptyString(name, 'ECSWorld.addComponent: component name');
		if (!isPlainObject(data)) {
			throw new TypeError('ECSWorld.addComponent: data must be a plain object');
		}
		let store = this._components.get(name);
		if (store === undefined) {
			store = new Map();
			this._components.set(name, store);
		}
		store.set(entity, data);
		return data;
	}

	removeComponent(entity, name) {
		const store = this._components.get(name);
		if (store === undefined) return false;
		return store.delete(entity);
	}

	getComponent(entity, name) {
		return this._components.get(name)?.get(entity);
	}

	hasComponent(entity, name) {
		return this._components.get(name)?.has(entity) ?? false;
	}

	/**
	 * Iterate every entity carrying **all** of the named components, yielding
	 * `{ entity, components }` where `components` is a record keyed by the
	 * requested names. Iteration is driven by the smallest matching store to
	 * minimise wasted comparisons.
	 *
	 * @param {string[]} names - One or more component names forming the signature.
	 *   Duplicate names are deduplicated (first occurrence wins) before matching.
	 * @returns {Array<{ entity: number, components: Record<string, object> }>}
	 */
	query(names) {
		assertComponentList(names, 'ECSWorld.query: names');
		const signature = dedupeComponentNames(names);
		const stores = signature.map((name) => this._components.get(name));
		if (stores.some((store) => store === undefined || store.size === 0)) {
			return [];
		}
		let smallestIdx = 0;
		for (let i = 1; i < stores.length; i++) {
			if (stores[i].size < stores[smallestIdx].size) smallestIdx = i;
		}
		const results = [];
		for (const [entity, firstData] of stores[smallestIdx]) {
			const components = { [signature[smallestIdx]]: firstData };
			let matched = true;
			for (let i = 0; i < stores.length; i++) {
				if (i === smallestIdx) continue;
				const data = stores[i].get(entity);
				if (data === undefined) {
					matched = false;
					break;
				}
				components[signature[i]] = data;
			}
			if (matched) results.push({ entity, components });
		}
		return results;
	}

	/**
	 * Register a system. On each `runSystems(dt)` tick the system's
	 * `update(dt, entities)` is called with:
	 *   - `dt` — elapsed time since the previous step (unit agreed by callers).
	 *   - `entities` — a **snapshot** array of `{ entity, components }` for every
	 *     entity matching the system's component signature at query time.
	 *
	 * **Mid-update safety:** `update` may call `createEntity`, `destroyEntity`,
	 * `addComponent`, and `removeComponent` without invalidating the `entities`
	 * array passed to that invocation — it is materialised before `update` runs.
	 * Structural changes take effect on the next `runSystems` tick.
	 *
	 * `name` is optional; omit it to register as `'anonymous'`. If provided,
	 * it must be a non-empty string (invalid values throw `TypeError`).
	 * Duplicate entries in `components` are deduplicated (first occurrence wins).
	 *
	 * @param {{ name?: string, components: string[], update: (dt: number, entities: Array<{ entity: number, components: Record<string, object> }>) => void }} system
	 * @returns {object} The normalised system handle (use for `removeSystem`).
	 */
	addSystem(system) {
		if (!isPlainObject(system)) {
			throw new TypeError('ECSWorld.addSystem: system must be a plain object');
		}
		assertComponentList(system.components, 'ECSWorld.addSystem: system.components');
		if (typeof system.update !== 'function') {
			throw new TypeError('ECSWorld.addSystem: system.update must be a function');
		}
		let name = 'anonymous';
		if (system.name !== undefined) {
			assertNonEmptyString(system.name, 'ECSWorld.addSystem: system.name');
			name = system.name;
		}
		const handle = {
			name,
			components: dedupeComponentNames(system.components),
			update: system.update,
		};
		this._systems.push(handle);
		return handle;
	}

	removeSystem(system) {
		const idx = this._systems.indexOf(system);
		if (idx === -1) return false;
		this._systems.splice(idx, 1);
		return true;
	}

	/**
	 * Run every registered system once, in insertion order. Each system is
	 * given a fresh snapshot of matching entities, so a system may safely
	 * spawn/destroy entities or add/remove components during its `update`
	 * without invalidating the in-flight iteration.
	 *
	 * @param {number} dt - Elapsed time since previous step, in the unit the systems agree on.
	 */
	runSystems(dt) {
		for (const system of [...this._systems]) {
			const entities = this.query(system.components);
			system.update(dt, entities);
		}
	}
}

const DEFAULT_FPS = 60;
/** Cap per-frame delta (seconds) to avoid a spiral of death after long pauses. */
const DEFAULT_MAX_FRAME_TIME = 0.25;

function assertLoopCallback(value, label) {
	if (typeof value !== 'function') {
		throw new TypeError(`${label} must be a function`);
	}
}

function assertPositiveFiniteNumber(value, label) {
	if (!Number.isFinite(value) || value <= 0) {
		throw new TypeError(`${label} must be a positive finite number`);
	}
}

function resolveCreateLoopOptions(options) {
	if (!isPlainObject(options)) {
		throw new TypeError('createLoop: options must be a plain object');
	}

	const fps = options.fps ?? DEFAULT_FPS;
	assertPositiveFiniteNumber(fps, 'createLoop: fps');
	assertLoopCallback(options.fixedUpdate, 'createLoop: fixedUpdate');
	assertLoopCallback(options.render, 'createLoop: render');

	const maxFrameTime = options.maxFrameTime ?? DEFAULT_MAX_FRAME_TIME;
	assertPositiveFiniteNumber(maxFrameTime, 'createLoop: maxFrameTime');

	const scheduleFrame = options.scheduleFrame ?? ((cb) => requestAnimationFrame(cb));
	const cancelFrame = options.cancelFrame ?? ((id) => cancelAnimationFrame(id));

	if (typeof scheduleFrame !== 'function') {
		throw new TypeError('createLoop: scheduleFrame must be a function');
	}
	if (typeof cancelFrame !== 'function') {
		throw new TypeError('createLoop: cancelFrame must be a function');
	}

	return {
		fps,
		fixedUpdate: options.fixedUpdate,
		render: options.render,
		maxFrameTime,
		scheduleFrame,
		cancelFrame,
		fixedDt: 1 / fps,
		fixedDtMs: 1000 / fps,
	};
}

function createLoopTick(state) {
	function tick(timestamp) {
		if (!state.running) return;

		state.frameHandle = state.scheduleFrame(tick);

		if (state.previousTimestamp === null) {
			state.previousTimestamp = timestamp;
			return;
		}

		let frameTimeMs = timestamp - state.previousTimestamp;
		state.previousTimestamp = timestamp;

		const maxFrameTimeMs = state.maxFrameTime * 1000;
		if (frameTimeMs > maxFrameTimeMs) {
			frameTimeMs = maxFrameTimeMs;
		}

		state.accumulatorMs += frameTimeMs;

		const steps = Math.trunc(state.accumulatorMs / state.fixedDtMs);
		if (steps > 0) {
			state.accumulatorMs -= steps * state.fixedDtMs;
			for (let i = 0; i < steps; i++) {
				state.fixedUpdate(state.fixedDt);
			}
		}

		const extrapolation = state.fixedDtMs > 0 ? state.accumulatorMs / state.fixedDtMs : 0;
		state.render(extrapolation);
	}

	return tick;
}

function createLoopControls(state, tick) {
	return {
		start() {
			if (state.running) return;
			state.running = true;
			state.previousTimestamp = null;
			state.accumulatorMs = 0;
			state.frameHandle = state.scheduleFrame(tick);
		},
		stop() {
			if (!state.running) return;
			state.running = false;
			if (state.frameHandle !== null) {
				state.cancelFrame(state.frameHandle);
				state.frameHandle = null;
			}
			state.previousTimestamp = null;
			state.accumulatorMs = 0;
		},
		get isRunning() {
			return state.running;
		},
		fps: state.fps,
		fixedDt: state.fixedDt,
	};
}

/**
 * Fixed-step game loop that decouples simulation from rendering.
 *
 * Scope (ticket **B10**):
 *   - `fixedUpdate(dt)` runs at a constant rate (`fps`, default 60 Hz).
 *   - `render(extrapolation)` runs once per animation frame via `requestAnimationFrame`.
 *   - Simulation time advances deterministically from elapsed wall-clock time, not
 *     from render cadence — fast or slow frames produce the same number of fixed steps
 *     for the same elapsed interval.
 *
 * Timestamps follow the DOMHighResTimeStamp convention (milliseconds). `fixedUpdate`
 * receives `dt` in **seconds** (matching `ECSWorld.runSystems`).
 *
 * @param {{
 *   fps?: number,
 *   fixedUpdate: (dt: number) => void,
 *   render: (extrapolation: number) => void,
 *   maxFrameTime?: number,
 *   scheduleFrame?: (callback: (timestamp: number) => void) => number,
 *   cancelFrame?: (handle: number) => void,
 * }} options
 * @returns {{
 *   start: () => void,
 *   stop: () => void,
 *   get isRunning(): boolean,
 *   fps: number,
 *   fixedDt: number,
 * }}
 *
 * @example
 * const world = new ECSWorld();
 * const loop = createLoop({
 *   fixedUpdate: (dt) => world.runSystems(dt),
 *   render: (extrapolation) => commitSprites(world, extrapolation),
 * });
 * loop.start();
 */
export function createLoop(options) {
	const config = resolveCreateLoopOptions(options);
	const state = {
		...config,
		running: false,
		frameHandle: null,
		previousTimestamp: null,
		/** Elapsed time not yet consumed by fixed steps, in milliseconds. */
		accumulatorMs: 0,
	};
	const tick = createLoopTick(state);
	return createLoopControls(state, tick);
}
