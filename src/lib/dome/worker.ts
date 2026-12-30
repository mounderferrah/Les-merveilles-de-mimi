import { createEngine, type Message } from './engine';

const engine = createEngine((state) => postMessage(state));
addEventListener('message', (e: MessageEvent<Message>) => engine.post(e.data));
