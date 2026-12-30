// Runs a drawing in a worker, where nothing on the page can make it stutter — or on the page
// itself in browsers that cannot draw from a worker. Either way it only talks in messages.
export interface Engine<Message> { post(message: Message): void; stop(): void }
export interface Drawing<Message> { post(message: Message): void }

export async function startDrawing<Message, Report>({ holder, signal, worker, engine, start, report }: {
  /** The canvas is made inside this element: it can be handed to a worker only once. */
  holder: HTMLElement;
  /** Aborting stops the drawing and removes its canvas. */
  signal: AbortSignal;
  worker: () => Worker;
  engine: () => Promise<(report: (r: Report) => void) => Engine<Message>>;
  start: (canvas: HTMLCanvasElement | OffscreenCanvas) => Message;
  report: (r: Report | 'failed') => void;
}): Promise<Drawing<Message> | null> {
  const canvas = document.createElement('canvas');
  holder.append(canvas);
  signal.addEventListener('abort', () => canvas.remove());
  const tell = (r: Report | 'failed') => { if (!signal.aborted) report(r); };

  if ('transferControlToOffscreen' in canvas && typeof OffscreenCanvas.prototype.getContext === 'function') {
    const w = worker();
    signal.addEventListener('abort', () => w.terminate());
    w.addEventListener('message', (e: MessageEvent<Report>) => tell(e.data));
    w.addEventListener('error', () => tell('failed'));
    const target = canvas.transferControlToOffscreen();
    w.postMessage(start(target), [target]);
    return { post: (message) => w.postMessage(message) };
  }
  const create = await engine();
  if (signal.aborted) return null;
  const local = create(tell);
  signal.addEventListener('abort', () => local.stop());
  local.post(start(canvas));
  return local;
}
