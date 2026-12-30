// Looking closely at a photo: mouse wheel, pinch, double click or tap, and dragging. At its own size a
// sideways swipe turns to the next photo instead. Everything moves by transform only, outside React,
// so that it keeps up with the hand.
const MOST = 5; // how close one can get
const CLOSER = 2.6; // what a double click zooms to
const SWIPE = 56; // px a swipe needs to turn to the next photo

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export interface Zoom {
  by(factor: number): void;
  reset(): void;
  pan(x: number, y: number): void;
  stop(): void;
}

/** Moves and scales `sheet` inside `stage`, and writes the scale in percent into `label`. */
export function createZoom({ stage, sheet, label, onZoomed, onSwipe }: {
  stage: HTMLElement;
  sheet: HTMLElement;
  label: HTMLElement;
  /** Told as soon as the photo grows larger than its frame, and when it is back. */
  onZoomed: (zoomed: boolean) => void;
  onSwipe: (way: 1 | -1) => void;
}): Zoom {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = { s: 1, x: 0, y: 0 }, to = { s: 1, x: 0, y: 0 }; // where the photo is, and where it is going
  let frame = 0, last = 0, rate = 14, large = false;

  const show = () => {
    sheet.style.transform = `translate3d(${now.x}px, ${now.y}px, 0) scale(${now.s})`;
    label.textContent = `${Math.round(now.s * 100)}%`;
    const is = to.s > 1.02;
    if (is !== large) { large = is; onZoomed(is); }
  };
  const step = (time: number) => {
    const k = calm ? 1 : 1 - Math.exp(-Math.min(0.05, (time - last) / 1000) * rate);
    last = time;
    now.s += (to.s - now.s) * k;
    now.x += (to.x - now.x) * k;
    now.y += (to.y - now.y) * k;
    const there = Math.abs(to.s - now.s) < 0.001 && Math.hypot(to.x - now.x, to.y - now.y) < 0.2;
    if (there) Object.assign(now, to);
    show();
    frame = there ? 0 : requestAnimationFrame(step);
  };
  const wake = (quick = false) => {
    rate = quick ? 45 : 14;
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
  };
  show();

  /** Keeps the photo from leaving its frame. */
  const hold = () => {
    const x = Math.max(0, (sheet.offsetWidth * to.s - stage.clientWidth) / 2), y = Math.max(0, (sheet.offsetHeight * to.s - stage.clientHeight) / 2);
    to.x = clamp(to.x, -x, x);
    to.y = clamp(to.y, -y, y);
  };
  /** Zooms to `s` while the spot (x, y), counted from the middle of the stage, stays where it is. */
  const zoomTo = (s: number, x = 0, y = 0) => {
    const next = clamp(s, 1, MOST), f = next / to.s;
    to.x = x - (x - to.x) * f;
    to.y = y - (y - to.y) * f;
    to.s = next;
    hold();
    wake();
  };

  const spot = (e: { clientX: number; clientY: number }) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
  const fingers = new Map<number, { x: number; y: number }>();
  let grip = { x: 0, y: 0, far: 1, s: 1, ox: 0, oy: 0 }; // where the hand took hold
  let moved = 0, speed = { x: 0, y: 0 }, at = 0, tap = { t: 0, x: 0, y: 0 }, pinched = false;

  const take = () => {
    const all = [...fingers.values()], x = all.reduce((a, p) => a + p.x, 0) / all.length, y = all.reduce((a, p) => a + p.y, 0) / all.length;
    grip = { x, y, far: all.length > 1 ? Math.max(20, Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)) : 1, s: to.s, ox: to.x, oy: to.y };
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    if (!fingers.size) { moved = 0; pinched = false; speed = { x: 0, y: 0 }; }
    fingers.set(e.pointerId, spot(e));
    if (fingers.size > 1) pinched = true;
    at = e.timeStamp;
    take();
  };
  const move = (e: PointerEvent) => {
    const before = fingers.get(e.pointerId);
    if (!before) return;
    const p = spot(e), dt = Math.max(1, e.timeStamp - at);
    speed = { x: speed.x * 0.6 + ((p.x - before.x) / dt) * 0.4, y: speed.y * 0.6 + ((p.y - before.y) / dt) * 0.4 };
    at = e.timeStamp;
    moved += Math.hypot(p.x - before.x, p.y - before.y);
    fingers.set(e.pointerId, p);
    const all = [...fingers.values()], k = to;
    if (all.length > 1) {
      const x = (all[0].x + all[1].x) / 2, y = (all[0].y + all[1].y) / 2, s = clamp((grip.s * Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)) / grip.far, 0.8, MOST);
      k.s = s;
      k.x = x - ((grip.x - grip.ox) * s) / grip.s;
      k.y = y - ((grip.y - grip.oy) * s) / grip.s;
    } else if (k.s > 1.02) {
      k.x = grip.ox + p.x - grip.x;
      k.y = grip.oy + p.y - grip.y;
      hold();
    } else if (!pinched) k.x = (p.x - grip.x) * 0.9; // a swipe carries the photo along
    wake(true);
  };
  const up = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    const k = to;
    if (fingers.size) { take(); return; }
    if (k.s <= 1.02) {
      const far = k.x;
      Object.assign(k, { s: 1, x: 0, y: 0 });
      if (!pinched && e.type === 'pointerup' && (Math.abs(far) > SWIPE || Math.abs(speed.x) > 0.7) && moved > 24) onSwipe(far < 0 ? 1 : -1);
    } else { k.x += speed.x * 160; k.y += speed.y * 160; hold(); } // it glides on a little
    if (moved < 8 && !pinched && e.type === 'pointerup') {
      const p = spot(e), t = e.timeStamp;
      if (t - tap.t < 320 && Math.hypot(p.x - tap.x, p.y - tap.y) < 30) { tap.t = 0; zoomTo(k.s > 1.02 ? 1 : CLOSER, p.x, p.y); } else tap = { t, x: p.x, y: p.y };
    }
    wake();
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = spot(e), lines = e.deltaMode === 1 ? 16 : 1;
    zoomTo(to.s * Math.exp(-clamp(e.deltaY * lines, -240, 240) * (e.ctrlKey ? 0.01 : 0.0024)), p.x, p.y);
  };
  stage.addEventListener('pointerdown', down);
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', wheel, { passive: false });
  const resize = new ResizeObserver(() => { hold(); wake(); });
  resize.observe(stage);
  return {
    by: (factor) => zoomTo(to.s * factor),
    reset: () => zoomTo(1),
    pan(x, y) { to.x += x; to.y += y; hold(); wake(); },
    stop() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerup', up);
      stage.removeEventListener('pointercancel', up);
      stage.removeEventListener('wheel', wheel);
    },
  };
}
