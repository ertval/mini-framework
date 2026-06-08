import { describe, expect, it, vi } from 'vitest';
import { createLoop, ECSWorld } from '../src/framework/index.js';

/** Test double that captures the latest rAF callback for manual frame advancement. */
function createFrameScheduler() {
	let callback = null;
	let handle = 0;
	return {
		scheduleFrame(cb) {
			callback = cb;
			return ++handle;
		},
		cancelFrame(id) {
			if (id === handle) callback = null;
		},
		advanceTo(timestampMs) {
			const cb = callback;
			callback = null;
			cb?.(timestampMs);
		},
	};
}

describe('ecs.js (B09: ECSWorld)', () => {
	describe('entities', () => {
		it('createEntity returns unique, monotonically increasing ids', () => {
			const world = new ECSWorld();
			const a = world.createEntity();
			const b = world.createEntity();
			const c = world.createEntity();

			expect(a).toBe(1);
			expect(b).toBe(2);
			expect(c).toBe(3);
			expect(world.entityCount).toBe(3);
		});

		it('hasEntity reflects creation and destruction', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			expect(world.hasEntity(e)).toBe(true);
			expect(world.destroyEntity(e)).toBe(true);
			expect(world.hasEntity(e)).toBe(false);
			expect(world.entityCount).toBe(0);
		});

		it('destroyEntity returns false for unknown ids and does not throw', () => {
			const world = new ECSWorld();
			expect(world.destroyEntity(999)).toBe(false);
		});

		it('destroyEntity wipes every attached component', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 1, y: 2 });
			world.addComponent(e, 'Velocity', { vx: 0, vy: 0 });

			world.destroyEntity(e);

			expect(world.hasComponent(e, 'Position')).toBe(false);
			expect(world.hasComponent(e, 'Velocity')).toBe(false);
			expect(world.getComponent(e, 'Position')).toBeUndefined();
		});

		it('destroyed entity ids are not reused for new entities', () => {
			const world = new ECSWorld();
			const a = world.createEntity();
			world.destroyEntity(a);
			const b = world.createEntity();

			expect(b).not.toBe(a);
			expect(b).toBeGreaterThan(a);
		});
	});

	describe('components', () => {
		it('addComponent stores the component by reference (mutable in place)', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			const data = { x: 0, y: 0 };
			const stored = world.addComponent(e, 'Position', data);

			expect(stored).toBe(data);
			expect(world.getComponent(e, 'Position')).toBe(data);

			data.x = 42;
			expect(world.getComponent(e, 'Position').x).toBe(42);
		});

		it('addComponent overwrites an existing component slot', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 0, y: 0 });
			const replacement = { x: 9, y: 9 };
			world.addComponent(e, 'Position', replacement);

			expect(world.getComponent(e, 'Position')).toBe(replacement);
		});

		it('hasComponent reflects attachment state', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			expect(world.hasComponent(e, 'Position')).toBe(false);
			world.addComponent(e, 'Position', { x: 0, y: 0 });
			expect(world.hasComponent(e, 'Position')).toBe(true);
		});

		it('removeComponent removes only the targeted slot', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 0, y: 0 });
			world.addComponent(e, 'Velocity', { vx: 1, vy: 0 });

			expect(world.removeComponent(e, 'Velocity')).toBe(true);
			expect(world.hasComponent(e, 'Velocity')).toBe(false);
			expect(world.hasComponent(e, 'Position')).toBe(true);
		});

		it('removeComponent returns false when the component is not attached', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			expect(world.removeComponent(e, 'Missing')).toBe(false);
			world.addComponent(e, 'Position', { x: 0, y: 0 });
			expect(world.removeComponent(e, 'Velocity')).toBe(false);
		});

		it('getComponent returns undefined when the entity has no such component', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			expect(world.getComponent(e, 'Position')).toBeUndefined();
		});

		it('addComponent rejects unknown entities', () => {
			const world = new ECSWorld();
			expect(() => world.addComponent(999, 'Position', { x: 0, y: 0 })).toThrow(TypeError);
		});

		it('addComponent rejects non-object data', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			expect(() => world.addComponent(e, 'Position', null)).toThrow(TypeError);
			expect(() => world.addComponent(e, 'Position', 'string')).toThrow(TypeError);
			expect(() => world.addComponent(e, 'Position', [1, 2])).toThrow(TypeError);
		});

		it('addComponent rejects empty/non-string names', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			expect(() => world.addComponent(e, '', { x: 0 })).toThrow(TypeError);
			expect(() => world.addComponent(e, 42, { x: 0 })).toThrow(TypeError);
		});
	});

	describe('query', () => {
		it('returns every entity matching the full component signature', () => {
			const world = new ECSWorld();
			const a = world.createEntity();
			const b = world.createEntity();
			const c = world.createEntity();

			world.addComponent(a, 'Position', { x: 0, y: 0 });
			world.addComponent(a, 'Velocity', { vx: 1, vy: 0 });
			world.addComponent(b, 'Position', { x: 5, y: 5 });
			world.addComponent(c, 'Velocity', { vx: 2, vy: 2 });

			const matches = world.query(['Position', 'Velocity']);
			expect(matches).toHaveLength(1);
			expect(matches[0].entity).toBe(a);
			expect(matches[0].components.Position).toEqual({ x: 0, y: 0 });
			expect(matches[0].components.Velocity).toEqual({ vx: 1, vy: 0 });
		});

		it('returns an empty list when any signature component has no attachments', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 0, y: 0 });

			expect(world.query(['Position', 'NeverAttached'])).toEqual([]);
		});

		it('returns matches keyed by component name regardless of signature ordering', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 1, y: 2 });
			world.addComponent(e, 'Velocity', { vx: 3, vy: 4 });

			const [forward] = world.query(['Position', 'Velocity']);
			const [reversed] = world.query(['Velocity', 'Position']);

			expect(forward.components.Position).toBe(reversed.components.Position);
			expect(forward.components.Velocity).toBe(reversed.components.Velocity);
		});

		it('rejects an empty or non-array signature', () => {
			const world = new ECSWorld();
			expect(() => world.query([])).toThrow(TypeError);
			expect(() => world.query('Position')).toThrow(TypeError);
			expect(() => world.query([''])).toThrow(TypeError);
		});

		it('deduplicates duplicate names in the signature (first occurrence wins)', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			const position = { x: 1, y: 2 };
			world.addComponent(e, 'Position', position);

			const [match] = world.query(['Position', 'Position']);
			expect(match.entity).toBe(e);
			expect(match.components).toEqual({ Position: position });
			expect(Object.keys(match.components)).toEqual(['Position']);
		});
	});

	describe('systems', () => {
		it('addSystem registers a system retrievable via systemCount', () => {
			const world = new ECSWorld();
			expect(world.systemCount).toBe(0);
			world.addSystem({ components: ['Position'], update: () => undefined });
			expect(world.systemCount).toBe(1);
		});

		it('runSystems invokes update with dt and matching entities only', () => {
			const world = new ECSWorld();
			const a = world.createEntity();
			const b = world.createEntity();
			world.addComponent(a, 'Position', { x: 0, y: 0 });
			world.addComponent(a, 'Velocity', { vx: 1, vy: 2 });
			world.addComponent(b, 'Position', { x: 9, y: 9 });

			const update = vi.fn((dt, entities) => {
				for (const {
					components: { Position, Velocity },
				} of entities) {
					Position.x += Velocity.vx * dt;
					Position.y += Velocity.vy * dt;
				}
			});

			world.addSystem({ components: ['Position', 'Velocity'], update });
			world.runSystems(0.5);

			expect(update).toHaveBeenCalledTimes(1);
			const [dtArg, entitiesArg] = update.mock.calls[0];
			expect(dtArg).toBe(0.5);
			expect(entitiesArg).toHaveLength(1);
			expect(entitiesArg[0].entity).toBe(a);
			expect(world.getComponent(a, 'Position')).toEqual({ x: 0.5, y: 1 });
			expect(world.getComponent(b, 'Position')).toEqual({ x: 9, y: 9 });
		});

		it('runs systems in registration order', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Tag', { v: 0 });

			const order = [];
			world.addSystem({
				name: 'A',
				components: ['Tag'],
				update() {
					order.push('A');
				},
			});
			world.addSystem({
				name: 'B',
				components: ['Tag'],
				update() {
					order.push('B');
				},
			});
			world.addSystem({
				name: 'C',
				components: ['Tag'],
				update() {
					order.push('C');
				},
			});

			world.runSystems(1);
			expect(order).toEqual(['A', 'B', 'C']);
		});

		it('runs distinct systems with distinct signatures independently', () => {
			const world = new ECSWorld();
			const player = world.createEntity();
			const projectile = world.createEntity();
			world.addComponent(player, 'Health', { hp: 100 });
			world.addComponent(player, 'Position', { x: 0, y: 0 });
			world.addComponent(projectile, 'Position', { x: 10, y: 10 });
			world.addComponent(projectile, 'Velocity', { vx: 1, vy: 0 });

			const healthSeen = [];
			const motionSeen = [];

			world.addSystem({
				name: 'HealthSystem',
				components: ['Health'],
				update(_dt, entities) {
					for (const { entity } of entities) healthSeen.push(entity);
				},
			});
			world.addSystem({
				name: 'MotionSystem',
				components: ['Position', 'Velocity'],
				update(_dt, entities) {
					for (const { entity } of entities) motionSeen.push(entity);
				},
			});

			world.runSystems(1);
			expect(healthSeen).toEqual([player]);
			expect(motionSeen).toEqual([projectile]);
		});

		it('removeSystem prevents further execution and returns true once', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Tag', {});
			const update = vi.fn();
			const system = world.addSystem({ components: ['Tag'], update });

			world.runSystems(1);
			expect(update).toHaveBeenCalledTimes(1);

			expect(world.removeSystem(system)).toBe(true);
			expect(world.removeSystem(system)).toBe(false);

			world.runSystems(1);
			expect(update).toHaveBeenCalledTimes(1);
		});

		it('iterates a stable snapshot — a system may destroy/spawn entities mid-tick', () => {
			const world = new ECSWorld();
			const a = world.createEntity();
			const b = world.createEntity();
			world.addComponent(a, 'Reaper', {});
			world.addComponent(b, 'Reaper', {});

			let visited = 0;
			world.addSystem({
				components: ['Reaper'],
				update(_dt, entities) {
					for (const { entity } of entities) {
						visited += 1;
						world.destroyEntity(entity);
						const fresh = world.createEntity();
						world.addComponent(fresh, 'Reaper', {});
					}
				},
			});

			world.runSystems(1);
			expect(visited).toBe(2);
			expect(world.entityCount).toBe(2);
		});

		it('runSystems is a no-op when no systems are registered', () => {
			const world = new ECSWorld();
			expect(() => world.runSystems(1)).not.toThrow();
		});

		it('addSystem rejects malformed system definitions', () => {
			const world = new ECSWorld();
			expect(() => world.addSystem(null)).toThrow(TypeError);
			expect(() => world.addSystem({ components: [], update: () => undefined })).toThrow(TypeError);
			expect(() => world.addSystem({ components: ['X'], update: 'nope' })).toThrow(TypeError);
			expect(() => world.addSystem({ components: ['', 'Y'], update: () => undefined })).toThrow(
				TypeError,
			);
		});

		it('assigns anonymous when name is omitted', () => {
			const world = new ECSWorld();
			const handle = world.addSystem({ components: ['Tag'], update: () => undefined });
			expect(handle.name).toBe('anonymous');
		});

		it('rejects invalid system.name (empty or non-string)', () => {
			const world = new ECSWorld();
			const base = { components: ['Tag'], update: () => undefined };
			expect(() => world.addSystem({ ...base, name: '' })).toThrow(TypeError);
			expect(() => world.addSystem({ ...base, name: 42 })).toThrow(TypeError);
		});

		it('deduplicates duplicate component names in the system signature', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 0, y: 0 });

			const update = vi.fn((_dt, entities) => {
				expect(entities).toHaveLength(1);
				expect(Object.keys(entities[0].components)).toEqual(['Position']);
			});

			world.addSystem({ components: ['Position', 'Position'], update });
			world.runSystems(1);
			expect(update).toHaveBeenCalledTimes(1);
		});
	});
});

describe('ecs.js (B10: createLoop — deterministic fixed timestep)', () => {
	describe('validation', () => {
		it('rejects non-object options', () => {
			expect(() => createLoop(null)).toThrow(TypeError);
		});

		it('requires fixedUpdate and render callbacks', () => {
			expect(() => createLoop({ fixedUpdate: () => undefined })).toThrow(TypeError);
			expect(() => createLoop({ render: () => undefined })).toThrow(TypeError);
		});

		it('rejects non-positive or non-finite fps', () => {
			const base = { fixedUpdate: () => undefined, render: () => undefined };
			expect(() => createLoop({ ...base, fps: 0 })).toThrow(TypeError);
			expect(() => createLoop({ ...base, fps: -1 })).toThrow(TypeError);
			expect(() => createLoop({ ...base, fps: Number.NaN })).toThrow(TypeError);
		});

		it('rejects non-positive maxFrameTime', () => {
			const base = { fixedUpdate: () => undefined, render: () => undefined };
			expect(() => createLoop({ ...base, maxFrameTime: 0 })).toThrow(TypeError);
		});
	});

	describe('lifecycle', () => {
		it('start schedules rAF; stop cancels and prevents further ticks', () => {
			const scheduler = createFrameScheduler();
			const fixedUpdate = vi.fn();
			const render = vi.fn();
			const loop = createLoop({
				fixedUpdate,
				render,
				scheduleFrame: scheduler.scheduleFrame.bind(scheduler),
				cancelFrame: scheduler.cancelFrame.bind(scheduler),
			});

			expect(loop.isRunning).toBe(false);
			loop.start();
			expect(loop.isRunning).toBe(true);

			scheduler.advanceTo(0);
			scheduler.advanceTo(16.67);
			expect(fixedUpdate).toHaveBeenCalled();
			expect(render).toHaveBeenCalled();

			loop.stop();
			expect(loop.isRunning).toBe(false);

			const updateCalls = fixedUpdate.mock.calls.length;
			const renderCalls = render.mock.calls.length;
			scheduler.advanceTo(100);
			expect(fixedUpdate.mock.calls.length).toBe(updateCalls);
			expect(render.mock.calls.length).toBe(renderCalls);
		});

		it('start is idempotent while already running', () => {
			const scheduler = createFrameScheduler();
			const loop = createLoop({
				fixedUpdate: () => undefined,
				render: () => undefined,
				scheduleFrame: scheduler.scheduleFrame.bind(scheduler),
				cancelFrame: scheduler.cancelFrame.bind(scheduler),
			});

			loop.start();
			loop.start();
			scheduler.advanceTo(0);
			scheduler.advanceTo(16.67);
			loop.stop();
			expect(loop.isRunning).toBe(false);
		});

		it('exposes fps and fixedDt derived from configuration', () => {
			const loop = createLoop({
				fps: 30,
				fixedUpdate: () => undefined,
				render: () => undefined,
			});
			expect(loop.fps).toBe(30);
			expect(loop.fixedDt).toBeCloseTo(1 / 30);
		});
	});

	describe('frame stability', () => {
		/** 50 Hz + 20 ms frames — exact integer math, no 1000/60 float drift. */
		const FPS = 50;
		const FRAME_MS = 20;

		function runChunkedFrames(frameMsChunks) {
			const scheduler = createFrameScheduler();
			const fixedUpdate = vi.fn();
			const render = vi.fn();
			const loop = createLoop({
				fps: FPS,
				fixedUpdate,
				render,
				scheduleFrame: scheduler.scheduleFrame.bind(scheduler),
				cancelFrame: scheduler.cancelFrame.bind(scheduler),
			});

			loop.start();
			let elapsed = 0;
			scheduler.advanceTo(0);
			for (const chunk of frameMsChunks) {
				elapsed += chunk;
				scheduler.advanceTo(elapsed);
			}
			loop.stop();

			return { fixedUpdate, render };
		}

		it('produces the same fixedUpdate count for equal elapsed time regardless of frame chunking', () => {
			// 200 ms total at 50 Hz → exactly ten fixed steps
			const fine = runChunkedFrames(Array(10).fill(FRAME_MS));
			const coarse = runChunkedFrames(Array(5).fill(FRAME_MS * 2));

			expect(fine.fixedUpdate.mock.calls.length).toBe(10);
			expect(coarse.fixedUpdate.mock.calls.length).toBe(10);
			expect(fine.fixedUpdate.mock.calls.length).toBe(coarse.fixedUpdate.mock.calls.length);
		});

		it('passes a constant fixed dt to every simulation step', () => {
			const { fixedUpdate } = runChunkedFrames(Array(10).fill(FRAME_MS));
			const expectedDt = 1 / FPS;
			for (const [dt] of fixedUpdate.mock.calls) {
				expect(dt).toBeCloseTo(expectedDt);
			}
		});

		it('calls render once per animation frame, not per fixed step', () => {
			const { fixedUpdate, render } = runChunkedFrames([FRAME_MS, FRAME_MS, FRAME_MS]);
			expect(fixedUpdate.mock.calls.length).toBe(3);
			expect(render.mock.calls.length).toBe(3);
		});

		it('passes extrapolation in [0, 1) between fixed steps', () => {
			const { render } = runChunkedFrames([FRAME_MS, FRAME_MS / 2]);
			for (const [extrapolation] of render.mock.calls) {
				expect(extrapolation).toBeGreaterThanOrEqual(0);
				expect(extrapolation).toBeLessThan(1);
			}
		});

		it('caps oversized frame deltas to avoid spiral-of-death catch-up storms', () => {
			const scheduler = createFrameScheduler();
			const fixedUpdate = vi.fn();
			const loop = createLoop({
				fps: 60,
				maxFrameTime: 0.1,
				fixedUpdate,
				render: () => undefined,
				scheduleFrame: scheduler.scheduleFrame.bind(scheduler),
				cancelFrame: scheduler.cancelFrame.bind(scheduler),
			});

			loop.start();
			scheduler.advanceTo(0);
			scheduler.advanceTo(5000);
			loop.stop();

			expect(fixedUpdate.mock.calls.length).toBeLessThanOrEqual(6);
		});
	});

	describe('ECSWorld integration', () => {
		it('advances simulation deterministically via fixedUpdate + runSystems', () => {
			const world = new ECSWorld();
			const e = world.createEntity();
			world.addComponent(e, 'Position', { x: 0, y: 0 });
			world.addComponent(e, 'Velocity', { vx: 60, vy: 0 });
			world.addSystem({
				components: ['Position', 'Velocity'],
				update(dt, entities) {
					for (const {
						components: { Position, Velocity },
					} of entities) {
						Position.x += Velocity.vx * dt;
					}
				},
			});

			const scheduler = createFrameScheduler();
			const loop = createLoop({
				fps: 50,
				fixedUpdate: (dt) => world.runSystems(dt),
				render: () => undefined,
				scheduleFrame: scheduler.scheduleFrame.bind(scheduler),
				cancelFrame: scheduler.cancelFrame.bind(scheduler),
			});

			loop.start();
			let elapsed = 0;
			scheduler.advanceTo(0);
			for (let i = 0; i < 50; i++) {
				elapsed += 20;
				scheduler.advanceTo(elapsed);
			}
			loop.stop();

			expect(world.getComponent(e, 'Position').x).toBeCloseTo(60, 5);
		});

		it('reaches the same final state for equal elapsed time with different rAF cadences', () => {
			function simulateWithChunks(frameMsChunks) {
				const world = new ECSWorld();
				const e = world.createEntity();
				world.addComponent(e, 'Position', { x: 0, y: 0 });
				world.addComponent(e, 'Velocity', { vx: 120, vy: 0 });
				world.addSystem({
					components: ['Position', 'Velocity'],
					update(dt, entities) {
						for (const {
							components: { Position, Velocity },
						} of entities) {
							Position.x += Velocity.vx * dt;
						}
					},
				});

				const scheduler = createFrameScheduler();
				const loop = createLoop({
					fps: 50,
					fixedUpdate: (dt) => world.runSystems(dt),
					render: () => undefined,
					scheduleFrame: scheduler.scheduleFrame.bind(scheduler),
					cancelFrame: scheduler.cancelFrame.bind(scheduler),
				});

				loop.start();
				let elapsed = 0;
				scheduler.advanceTo(0);
				for (const chunk of frameMsChunks) {
					elapsed += chunk;
					scheduler.advanceTo(elapsed);
				}
				loop.stop();
				return world.getComponent(e, 'Position').x;
			}

			const fine = simulateWithChunks(Array(25).fill(20));
			const coarse = simulateWithChunks(Array(5).fill(100));
			expect(fine).toBeCloseTo(60, 4);
			expect(coarse).toBeCloseTo(60, 4);
			expect(fine).toBeCloseTo(coarse, 6);
		});
	});
});
