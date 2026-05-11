import { createElement } from '../framework/index.js';
import { Footer } from './components/Footer.js';
import { Header } from './components/Header.js';
import { InfoFooter } from './components/InfoFooter.js';
import { MainSection } from './components/MainSection.js';

/**
 * Builds the root TodoMVC page structure.
 *
 * A DocumentFragment is an invisible container. It lets `.todoapp` and `.info`
 * render as siblings without adding an extra wrapper element around them.
 */
export function App() {
	return createElement(
		() => document.createDocumentFragment(),
		{},
		createElement('section', { class: 'todoapp' }, Header(), MainSection(), Footer()),
		InfoFooter(),
	);
}
