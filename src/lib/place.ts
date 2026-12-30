export interface Place { x: number; y: number; w: number; h: number }
/** Where an element lies on the page, whatever is moving it at the moment. */
export function place(el: HTMLElement): Place {
  let x = 0, y = 0;
  for (let at: HTMLElement | null = el; at; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}
