import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createElement } from '../src/framework/dom.js';
import { createSignal } from '../src/framework/store.js';

/**
 * Recursively collects all `.js` file paths under a directory.
 *
 * @param {string} dir - Absolute directory path.
 * @returns {string[]}
 */
function collectJsFiles(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const fullPath = join(dir, entry.name);
		if (entry.isDirectory()) return collectJsFiles(fullPath);
		return entry.name.endsWith('.js') ? [fullPath] : [];
	});
}

// Resolve through `process.cwd()` rather than `import.meta.url` because
// happy-dom (the Vitest environment) intercepts `URL` such that
// `new URL(..., import.meta.url).pathname` returns the URL path, not the
// filesystem path — `readdirSync` would then throw `ENOENT`. Vitest runs from
// the project root, so `process.cwd()` resolves correctly. This mirrors the
// convention already in `tests/compliance.test.js`.
const FRAMEWORK_DIR = join(process.cwd(), 'src/framework');
const TODOAPP_DIR = join(process.cwd(), 'src/todoapp');

/**
 * DOM-string manipulation patterns that bypass surgical reactive updates.
 * Each parses or replaces HTML in bulk, which is exactly what RQ1 forbids.
 */
const DANGEROUS_DOM_STRING_PATTERNS = [
	'innerHTML',
	'outerHTML',
	'insertAdjacentHTML',
	'document.write',
	'DOMParser',
	'createContextualFragment',
];

/**
 * Strips `// line` and `/* block *\/` comments from a JS source string.
 *
 * Naïve regex — does not understand string-literal context, so a string that
 * happens to contain `//` or `/*` will be partly elided. Acceptable for this
 * codebase (no such strings exist) and prevents false positives from
 * documentation comments that legitimately mention `innerHTML` etc.
 *
 * @param {string} src
 * @returns {string}
 */
function stripComments(src) {
	return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

/**
 * Asserts that no file in `files` contains any of the dangerous patterns
 * outside of comments.
 *
 * @param {string[]} files
 */
function assertNoDangerousDomStrings(files) {
	expect(files.length).toBeGreaterThan(0);
	for (const file of files) {
		const codeOnly = stripComments(readFileSync(file, 'utf-8'));
		for (const pattern of DANGEROUS_DOM_STRING_PATTERNS) {
			expect(codeOnly, `${file} must not reference ${pattern}`).not.toContain(pattern);
		}
	}
}

describe('A10 — render smoke test (no innerHTML / outerHTML / insertAdjacentHTML)', () => {
	describe('static: source files do not use bulk DOM-string mutation', () => {
		it('no framework file uses dangerous DOM-string patterns', () => {
			assertNoDangerousDomStrings(collectJsFiles(FRAMEWORK_DIR));
		});

		it('no todoapp file uses dangerous DOM-string patterns', () => {
			assertNoDangerousDomStrings(collectJsFiles(TODOAPP_DIR));
		});
	});

	describe('runtime: reactive updates are surgical', () => {
		it('reactive text update mutates the existing text node in place', () => {
			const [text, setText] = createSignal('before');
			const el = createElement('span', {}, () => text());

			const originalTextNode = el.childNodes[0];
			expect(originalTextNode.nodeType).toBe(Node.TEXT_NODE);
			expect(originalTextNode.nodeValue).toBe('before');

			setText('after');

			// innerHTML destroys and recreates child nodes; a surgical update
			// reuses the same text node object — the reference must be identical
			expect(el.childNodes[0]).toBe(originalTextNode);
			expect(originalTextNode.nodeValue).toBe('after');
		});

		it('repeated reactive text updates keep reusing the same text node', () => {
			const [text, setText] = createSignal('1');
			const el = createElement('span', {}, () => text());
			const textNode = el.childNodes[0];

			for (const value of ['2', '3', '4', '5']) {
				setText(value);
				expect(el.childNodes[0]).toBe(textNode);
				expect(textNode.nodeValue).toBe(value);
			}
		});

		it('reactive text update does not alter the child node count', () => {
			const [text, setText] = createSignal('hello');
			const el = createElement('div', {}, () => text(), ' world');
			const childCount = el.childNodes.length;

			setText('goodbye');

			expect(el.childNodes.length).toBe(childCount);
		});

		it('reactive className update leaves existing child nodes untouched', () => {
			const [cls, setCls] = createSignal('a');
			const child = document.createElement('span');
			const el = createElement('div', { className: () => cls() }, child);

			setCls('b');

			expect(el.className).toBe('b');
			expect(el.children[0]).toBe(child);
		});

		it('reactive style update leaves existing child nodes untouched', () => {
			const [theme, setTheme] = createSignal({ color: 'red' });
			const child = document.createElement('span');
			const el = createElement('div', { style: () => theme() }, child);

			expect(el.style.color).toBe('red');
			expect(el.children[0]).toBe(child);

			setTheme({ color: 'blue' });

			expect(el.style.color).toBe('blue');
			expect(el.children[0]).toBe(child);
		});

		it('reactive boolean attribute update leaves existing child nodes untouched', () => {
			const [disabled, setDisabled] = createSignal(false);
			const child = document.createElement('span');
			const el = createElement('button', { disabled: () => disabled() }, child);

			expect(el.hasAttribute('disabled')).toBe(false);
			expect(el.children[0]).toBe(child);

			setDisabled(true);

			expect(el.hasAttribute('disabled')).toBe(true);
			expect(el.children[0]).toBe(child);

			setDisabled(false);

			expect(el.hasAttribute('disabled')).toBe(false);
			expect(el.children[0]).toBe(child);
		});

		it('reactive text update to null/false/undefined reuses the same text node (just empties nodeValue)', () => {
			const [val, setVal] = createSignal('hello');
			const el = createElement('span', {}, () => val());
			const textNode = el.childNodes[0];
			expect(textNode.nodeValue).toBe('hello');

			setVal(null);
			expect(el.childNodes[0]).toBe(textNode);
			expect(textNode.nodeValue).toBe('');

			setVal('back');
			expect(el.childNodes[0]).toBe(textNode);
			expect(textNode.nodeValue).toBe('back');

			setVal(false);
			expect(el.childNodes[0]).toBe(textNode);
			expect(textNode.nodeValue).toBe('');

			setVal(undefined);
			expect(el.childNodes[0]).toBe(textNode);
			expect(textNode.nodeValue).toBe('');
		});

		it('reactive update on a nested child leaves ancestor element references intact', () => {
			const [text, setText] = createSignal('initial');
			const inner = createElement('span', {}, () => text());
			const middle = createElement('div', {}, inner);
			const root = createElement('section', {}, middle);
			const textNode = inner.childNodes[0];

			setText('updated');

			// The reactive update should only touch the text node inside inner;
			// every ancestor element reference must be preserved
			expect(root.children[0]).toBe(middle);
			expect(middle.children[0]).toBe(inner);
			expect(inner.childNodes[0]).toBe(textNode);
			expect(textNode.nodeValue).toBe('updated');
		});

		it('a single signal driving multiple reactive bindings updates all targets surgically', () => {
			const [val, setVal] = createSignal('a');
			const staticChild = document.createElement('em');
			const el = createElement(
				'div',
				{
					className: () => val(),
					id: () => `id-${val()}`,
				},
				staticChild,
				() => val(),
			);
			const textNode = el.childNodes[1]; // static <em>, then reactive text node

			expect(el.children[0]).toBe(staticChild);
			expect(el.className).toBe('a');
			expect(el.id).toBe('id-a');
			expect(textNode.nodeValue).toBe('a');

			setVal('b');

			// All three bindings updated; both child node references preserved
			expect(el.children[0]).toBe(staticChild);
			expect(el.childNodes[1]).toBe(textNode);
			expect(el.className).toBe('b');
			expect(el.id).toBe('id-b');
			expect(textNode.nodeValue).toBe('b');
		});

		it('independent reactive bindings each update only their own target', () => {
			const [text, setText] = createSignal('x');
			const [cls, setCls] = createSignal('foo');
			const el = createElement('div', { className: () => cls() }, () => text());

			const textNode = el.childNodes[0];

			setText('y');
			expect(el.childNodes[0]).toBe(textNode); // same node — text update left structure intact
			expect(el.className).toBe('foo'); // class not affected by text update

			setCls('bar');
			expect(el.childNodes[0]).toBe(textNode); // same node — class update left structure intact
			expect(el.textContent).toBe('y'); // text not affected by class update
		});
	});
});
