import { createEngine, type Message } from './engine';

const engine = createEngine((report) => postMessage(report));
addEventListener('message', (e: MessageEvent<Message>) => engine.post(e.data));
