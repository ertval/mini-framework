import { Window } from 'happy-dom';

const window = new Window();
const document = window.document;

global.document = document;
global.window = window;
global.navigator = window.navigator;
global.Node = window.Node;
global.Element = window.Element;
global.HTMLElement = window.HTMLElement;
global.DocumentFragment = window.DocumentFragment;
global.HTMLDivElement = document.createElement('div').constructor;
global.HTMLInputElement = document.createElement('input').constructor;
global.HTMLButtonElement = document.createElement('button').constructor;
global.HTMLSpanElement = document.createElement('span').constructor;
global.Event = window.Event;
global.KeyboardEvent = window.KeyboardEvent;
