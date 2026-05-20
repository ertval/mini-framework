import { describe, expect, it, vi } from 'vitest';
import { ECSWorld } from '../src/framework/index.js';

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
