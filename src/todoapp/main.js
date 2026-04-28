import { mount } from '../framework/index.js';
import { App } from './App.js';

// `#app` is the empty mount point from index.html.
// App() returns the TodoMVC DOM skeleton built with the framework.
const root = document.querySelector('#app');

// Mount inserts the DOM tree returned by App() into the real browser page.
mount(App(), root);
