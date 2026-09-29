/**
 * Shared benchmark harness — DOM bootstrap, mutation probe, timing helpers.
 *
 * Zero dependencies beyond what the repository already installs: this file
 * imports `happy-dom` (a devDependency used by `vitest.config.js`) and nothing
 * else. Every script in this directory runs under **Node 24** as
 * `node <file>.mjs`.
 *
 * ## Why the environment is built by hand
 *
 * `vitest.config.js` sets `environment: 'happy-dom'`, so under Vitest the DOM
 * is injected for free. A benchmark is not a test: it must run as a plain Node
 * process so the numbers include no test-runner overhead. The globals are
 * therefore published explicitly, mirroring `tests/happy-dom.js`.
 *
 * `jsdom` is deliberately NOT used. It is not a declared dependency of this
 * project (`package.json` lists only `@biomejs/biome`, `happy-dom`, `vite`,
 * `vitest` as devDependencies). It appears in `node_modules` only as an optional
 * peer of Vitest, so importing it here would depend on an undeclared package.
 *
 * ## Why Node and not Bun
 *
 * The project supports `bun run test` (Vitest), not `bun test` — see the
 * `[test]` block comment in `bunfig.toml`. A benchmark has to run as a bare
 * process, so these scripts target `node`, which is what the `bench` script in
 * `package.json` invokes.
 */

import { Window } from 'happy-dom';

/**
 * Installs a happy-dom `Window` onto `globalThis`.
 *
 * Must be called before any framework module is imported that touches
 * `document` at module scope, and before {@link instrumentDomWrites}, which
 * resolves element constructors from the installed window.
 *
 * @returns {Window} The installed window.
 */
export function installDom() {
	const window = new Window();
	const { document } = window;

	globalThis.window = window;
	globalThis.document = document;
	// Node 24 defines `globalThis.navigator` as a getter-only accessor, so a plain
	// assignment throws. `defineProperty` replaces the accessor outright.
	Object.defineProperty(globalThis, 'navigator', {
		configurable: true,
		writable: true,
		value: window.navigator,
	});
	globalThis.Node = window.Node;
	globalThis.Element = window.Element;
	globalThis.HTMLElement = window.HTMLElement;
	globalThis.DocumentFragment = window.DocumentFragment;
	globalThis.HTMLDivElement = document.createElement('div').constructor;
	globalThis.HTMLInputElement = document.createElement('input').constructor;
	globalThis.HTMLButtonElement = document.createElement('button').constructor;
	globalThis.HTMLSpanElement = document.createElement('span').constructor;
	globalThis.HTMLUListElement = document.createElement('ul').constructor;
	globalThis.HTMLLIElement = document.createElement('li').constructor;
	globalThis.HTMLLabelElement = document.createElement('label').constructor;
	globalThis.Event = window.Event;
	globalThis.KeyboardEvent = window.KeyboardEvent;
	globalThis.MutationObserver = window.MutationObserver;

	return window;
}

/**
 * Builds the sink list lazily, because the element prototypes only exist once
 * {@link installDom} has run.
 *
 * Every entry is a *write* the framework can perform. Reads (`getAttribute`,
 * `hasAttribute`, the `textContent` getter) are deliberately not instrumented:
 * the A11 optimisation is about avoiding writes, and counting reads would
 * measure the equality guards that must still run.
 *
 * @returns {Array<[string, object]>} `[methodName, prototype]` pairs.
 */
function resolveSinks() {
	return [
		['setAttribute', Element.prototype],
		['removeAttribute', Element.prototype],
		['appendChild', Node.prototype],
		['removeChild', Node.prototype],
		['insertBefore', Node.prototype],
		['textContent', Node.prototype],
		['className', Element.prototype],
		['value', HTMLInputElement.prototype],
		['checked', HTMLInputElement.prototype],
	];
}

/**
 * Patches every instrumented sink on its prototype and returns a counter.
 *
 * The patch lives on the PROTOTYPE, not on individual nodes, so no mutation can
 * hide by being routed through a different node type. Call `restore()` when the
 * measurement is finished.
 *
 * @returns {{ count: () => number, breakdown: () => Record<string, number>, reset: () => void, restore: () => void }}
 *   Live write counter, plus a per-sink breakdown so a flat total can be
 *   attributed rather than merely asserted.
 */
export function instrumentDomWrites() {
	const descriptors = resolveSinks();
	const restores = [];
	const perSink = new Map();
	let total = 0;

	for (const [method, proto] of descriptors) {
		const original = Object.getOwnPropertyDescriptor(proto, method);
		if (original === undefined) {
			throw new Error(`instrumentDomWrites: "${method}" is not an own property of its prototype`);
		}
		restores.push([proto, method, original]);

		const record = () => {
			total += 1;
			perSink.set(method, (perSink.get(method) ?? 0) + 1);
		};

		if (typeof original.get === 'function' && typeof original.set === 'function') {
			Object.defineProperty(proto, method, {
				configurable: true,
				enumerable: original.enumerable,
				get: original.get,
				set(value) {
					record();
					original.set.call(this, value);
				},
			});
			continue;
		}

		Object.defineProperty(proto, method, {
			configurable: true,
			enumerable: original.enumerable,
			writable: original.writable,
			value: function patched(...args) {
				record();
				return original.value.apply(this, args);
			},
		});
	}

	return {
		count: () => total,
		/** @returns {Record<string, number>} Per-sink write counts, highest first. */
		breakdown: () =>
			Object.fromEntries([...perSink].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])),
		reset() {
			total = 0;
			perSink.clear();
		},
		restore() {
			for (const [proto, method, original] of restores) {
				Object.defineProperty(proto, method, original);
			}
		},
	};
}

/**
 * Repeats `fn` for `warmup` warm-up iterations, then times `samples` iterations.
 *
 * Warm-up keeps JIT tiering and happy-dom's first touch of a prototype out of
 * the measurement, which is why the warm-up count is reported next to every
 * number produced with this helper.
 *
 * @param {() => void} fn - One measured iteration.
 * @param {{ warmup: number, samples: number }} config - Iteration counts.
 * @returns {number[]} Per-iteration milliseconds, warm-up excluded.
 */
export function measure(fn, { warmup, samples }) {
	for (let i = 0; i < warmup; i += 1) {
		fn();
	}

	const durations = [];
	for (let i = 0; i < samples; i += 1) {
		const start = performance.now();
		fn();
		durations.push(performance.now() - start);
	}
	return durations;
}

/** @param {number[]} values */
export function mean(values) {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** @param {number[]} values */
export function median(values) {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/**
 * Nearest-rank p95.
 *
 * @param {number[]} values
 * @returns {number}
 */
export function p95(values) {
	const sorted = [...values].sort((a, b) => a - b);
	const rank = Math.ceil(0.95 * sorted.length);
	return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))];
}

/**
 * Writes one line to stdout.
 *
 * The whole benchmark suite routes its output through this single function so
 * that `biome`'s `noConsole` rule is satisfied by exactly one suppression
 * comment rather than one per `console.log` call site.
 *
 * @param {string} message - Text to write, without the trailing newline.
 */
export function log(message = '') {
	process.stdout.write(`${message}\n`);
}

/**
 * Prints a fixed-width table to stdout.
 *
 * @param {string[]} headers - Column headers.
 * @param {Array<Array<string | number>>} rows - Body rows.
 */
export function printTable(headers, rows) {
	const table = [headers, ...rows.map((row) => row.map(String))];
	const widths = headers.map((_, column) =>
		Math.max(...table.map((row) => String(row[column] ?? '').length)),
	);

	const line = (cells) =>
		cells
			.map((cell, column) => String(cell ?? '').padEnd(widths[column]))
			.join('  ')
			.trimEnd();
	const rule = widths.map((width) => '-'.repeat(width)).join('  ');

	log(line(headers));
	log(rule);
	for (const row of table.slice(1)) {
		log(line(row));
	}
}

/** @param {number} value @param {number} [digits] */
export function fixed(value, digits = 3) {
	return value.toFixed(digits);
}

/**
 * Yields one microtask so a `batch()`-scheduled commit can run.
 * @returns {Promise<void>}
 */
export async function flushMicrotask() {
	await Promise.resolve();
}
