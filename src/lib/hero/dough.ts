// The title as pastry: balls of dough drop, rise into letters, bake, and take a honey glaze.
import type { Glyph } from '@/lib/wordmark';
import { type Batch, clamp, type GL, NOISE, program, smooth } from '../gl';

/** Where a letter goes: centre and scale, in device pixels. */
export interface Place { x: number; y: number; s: number }

const PAD = 14;
const INF = 1e20;

/** Distance to the outline, softened distance, and the height of a drop of dough in each letter. */
function field(letters: Glyph[], res: number) {
  const width = 460;
  let x = 0, y = 0, tall = 0;
  const tiles = letters.map(({ box }) => {
    const w = Math.ceil(box[2] - box[0]) + PAD * 2, h = Math.ceil(box[3] - box[1]) + PAD * 2;
    if (x + w > width) { x = 0; y += tall; tall = 0; }
    const tile = [x, y, w, h];
    x += w; tall = Math.max(tall, h);
    return tile;
  });
  const height = y + tall, W = Math.round(width * res), H = Math.round(height * res), N = W * H;
  const canvas = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : new OffscreenCanvas(W, H);
  const pen = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  letters.forEach(({ d, box }, i) => {
    const [tx, ty, tw, th] = tiles[i];
    pen.setTransform(res, 0, 0, res, (tx + tw / 2 - (box[0] + box[2]) / 2) * res, (ty + th / 2 - (box[1] + box[3]) / 2) * res);
    pen.fill(new Path2D(d));
  });
  const ink = pen.getImageData(0, 0, W, H).data;
  const outside = new Float64Array(N), inside = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = ink[i * 4 + 3] / 255, e = 0.5 - a;
    outside[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, e) ** 2;
    inside[i] = a <= 0 ? 0 : a >= 1 ? INF : Math.max(0, -e) ** 2;
  }
  // Exact distances in two passes (Felzenszwalb and Huttenlocher)
  const m = Math.max(W, H), f = new Float64Array(m), v = new Uint16Array(m), z = new Float64Array(m + 1);
  const pass = (g: Float64Array, start: number, step: number, n: number) => {
    let k = 0, s = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 0; q < n; q++) f[q] = g[start + q * step];
    for (let q = 1; q < n; q++) {
      do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const r = v[j]; g[start + q * step] = f[r] + (q - r) * (q - r); }
  };
  for (const g of [outside, inside]) { for (let i = 0; i < W; i++) pass(g, i, W, H); for (let j = 0; j < H; j++) pass(g, j * W, 1, W); }
  const data = new Float32Array(N * 2), u = new Float32Array(N), within: number[] = [];
  for (let i = 0; i < N; i++) {
    const d = (Math.sqrt(outside[i]) - Math.sqrt(inside[i])) / res;
    data[i * 2] = d;
    if (d < 0 && i > W && i < N - W) within.push(i);
  }
  // A membrane blown up from the outline: rounded where strokes are thick, low where they are thin
  const cell = 1 / (res * res);
  for (let it = 0; it < 34; it++) for (const i of within) u[i] += 1.72 * ((u[i - 1] + u[i + 1] + u[i - W] + u[i + W] + cell) / 4 - u[i]);
  for (const i of within) data[i * 2 + 1] = Math.sqrt(Math.max(0, 2 * u[i]));
  // Each letter grows from its thickest point; the crushed pistachio lands well inside the strokes
  let seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const roots = tiles.map(([tx, ty, tw, th]) => {
    let best = -1, bx = 0, by = 0, reach = 0;
    const each = (visit: (x: number, y: number, i: number) => void) => { for (let j = Math.ceil(ty * res); j < (ty + th) * res - 1; j++) for (let i = Math.ceil(tx * res); i < (tx + tw) * res - 1; i++) visit(i / res - tx, j / res - ty, j * W + i); };
    each((x, y, i) => { const h = data[i * 2 + 1] - 0.012 * Math.hypot(x - tw / 2, y - th / 2); if (h > best) { best = h; bx = x; by = y; } });
    each((x, y, i) => { if (data[i * 2] < 0) reach = Math.max(reach, Math.hypot(x - bx, y - by)); });
    return [bx, by, reach];
  });
  const spots = tiles.map(([tx, ty, tw, th]) => {
    const found: number[][] = [];
    for (let i = 0; i < 160 && found.length < 4; i++) {
      const x = PAD + rnd() * (tw - PAD * 2), y = PAD + rnd() * (th - PAD * 2), d = data[(Math.round((ty + y) * res) * W + Math.round((tx + x) * res)) * 2];
      if (d < -2.5 && found.every((o) => Math.hypot(o[0] + tw / 2 - x, o[1] + th / 2 - y) > 6)) found.push([x - tw / 2, y - th / 2, rnd(), rnd()]);
    }
    return found;
  });
  return { W, H, width, height, data, tiles, roots, spots };
}

const VERT = `#version 300 es
layout(location=0) in vec4 M;layout(location=1) in vec4 F;layout(location=2) in vec4 S;layout(location=3) in vec4 E;layout(location=4) in vec4 B;
uniform vec2 R;uniform float D;out vec2 l,w;flat out vec4 f,s,e,b;
void main(){
  l=vec2(gl_VertexID&1,gl_VertexID>>1)*F.zw;f=F;s=S;e=E;b=B;
  // Squashed around its foot; its shadow stays on the page while the ball is in the air
  vec2 k=(l-F.zw*.5)*vec2(E.w,1./E.w);k.y+=(1.-1./E.w)*F.w*.3;
  k+=mix(vec2(0,-M.w),vec2(-1.6,4.)*(1.+M.w*.05),D);vec2 p=M.xy+k*M.z;w=l+M.xy*.37;
  gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);
}`;

// S: how far the letter has grown, radius of the ball, swelling · E: baked, glazed, present, squash · B: root of the letter, its reach
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D T;uniform vec2 Z,L;uniform float D,U;in vec2 l,w;flat in vec4 f,s,e,b;out vec4 O;
${NOISE}
// Distance to the dough and its height: a ball that pours itself into the strokes
vec2 dh(vec2 p){
  vec2 m=texture(T,(f.xy+p)/Z).xy;float q=length(p-b.xy),r=s.y*sqrt(max(1e-6,1.-s.x*1.1)),front=q-mix(s.y*.3,b.z+9.,s.x),ball=q-r;
  float h=max(8.-abs(m.x-front),0.)/8.,g=max(m.x,front)+h*h*2.;h=max(7.-abs(g-ball),0.)/7.;
  float d=min(g,ball)-h*h*1.75-s.z,k=clamp(-d/2.4,0.,1.),n=clamp(-ball/max(r,.1),0.,1.);
  float drop=m.y*.92*smoothstep(1.,-9.,front)+1.6*sqrt(max(1e-6,1.-(1.-k)*(1.-k))),dome=r*.85*sqrt(max(1e-6,1.-(1.-n)*(1.-n)));
  h=max(2.5-abs(drop-dome),0.)/2.5;return vec2(d,max(drop,dome)+h*h*.6);
}
void main(){
  vec2 c=dh(l);
  if(D>.5){
    float far=1.-e.z,a=(smoothstep(6.5+far*7.,-5.,c.x)*.40+smoothstep(2.4,-1.5,c.x)*.22)*e.z;
    vec2 m=min(l,f.zw-l);O=vec4(vec3(.25,.13,.03),1.)*a*smoothstep(0.,5.,min(m.x,m.y));return;
  }
  float a=smoothstep(.65*U,-.65*U,c.x)*step(.001,e.z);if(a<=0.)discard;
  const float g=.62;
  vec2 q=vec2(dh(l+vec2(g,0)).y-dh(l-vec2(g,0)).y,dh(l+vec2(0,g)).y-dh(l-vec2(0,g)).y)/(2.*g);
  float baked=e.x,broad=fbm(w*.21),fine=vn(w*1.35),grain=vn(w*2.9);
  // Small blisters come up in the oven
  vec2 k=vec2(vn(w*.85+vec2(.35,0))-vn(w*.85-vec2(.35,0)),vn(w*.85+vec2(0,.35))-vn(w*.85-vec2(0,.35)))+.5*vec2(vn(w*2.3+vec2(.3,0))-vn(w*2.3-vec2(.3,0)),vn(w*2.3+vec2(0,.3))-vn(w*2.3-vec2(0,.3)));
  vec3 n=normalize(vec3(-q-k*(.10+.42*baked)*(1.-.6*e.y),1.05));
  float in1=smoothstep(.4,-4.4,c.x),top=smoothstep(1.2,6.2,c.y);
  vec3 raw=mix(vec3(.80,.655,.44),vec3(.985,.915,.77),in1);raw=mix(raw,vec3(1.,.97,.90),smoothstep(.42,.62,broad)*.5);
  // From pale to golden, the rim first, with a few toasted places
  float done=clamp(baked*1.5-in1*.34-(broad-.45)*.4,0.,1.);
  vec3 gold=mix(vec3(.45,.225,.070),mix(vec3(.760,.465,.175),vec3(.935,.705,.370),top*(.65+.35*fine)),in1);
  gold=mix(gold,vec3(.60,.325,.110),smoothstep(.40,.66,broad)*.62*in1);gold*=.88+.14*fine+.10*grain;
  vec3 col=mix(raw,mix(vec3(.955,.79,.47),gold,smoothstep(.35,1.,done)),smoothstep(0.,.45,done));
  // Light from the upper left, bounced warm from the page below
  float lit=clamp(dot(n,normalize(vec3(-.42,-.62,.72)))*.62+.45,0.,1.);
  col*=mix(vec3(.60,.43,.30),vec3(1.12,1.09,1.03),lit);col+=vec3(.26,.12,.03)*clamp(dot(n.xy,vec2(.35,.8)),0.,1.)*.36;
  float hot=smoothstep(0.,.35,baked)*(1.-smoothstep(.65,1.,baked));col+=vec3(.36,.15,.02)*hot*(.35+.65*(1.-in1));
  if(e.y>0.){
    // Honey glaze: a deeper colour and the reflection of a window
    col=mix(col,col*vec3(1.05,.965,.83),e.y*.6);
    vec3 r=reflect(vec3(0,0,-1),n);vec2 h=r.xy/(1.+max(r.z,-.5))-L*.12,v=h-vec2(-.30,-.46);v.x+=v.y*.2;
    float win=smoothstep(.20,.12,abs(v.x))*smoothstep(.17,.09,abs(v.y)),low=smoothstep(.36,0.,length((h-vec2(.36,.62))*vec2(1.,1.5)));
    col+=(vec3(1.,.95,.82)*win*.74+vec3(1.,.78,.40)*low*.30+vec3(1.,.90,.70)*smoothstep(.16,0.,length(h-vec2(-.12,-.22)))*.20+vec3(1.,.82,.46)*pow(clamp(1.-n.z,1e-5,1.),3.)*.20)*e.y;
  }
  O=vec4(col,1.)*a;
}`;

const FLOATS = 20;

export function createDough(gl: GL, letters: Glyph[], frames: Record<string, number[]>, res: number) {
  const shader = program(gl, VERT, FRAG);
  const map = field(letters, res);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, map.W, map.H, 0, gl.RG, gl.FLOAT, map.data);
  for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w);

  const n = letters.length, data = new Float32Array(n * FLOATS), buffer = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);

  let places: Place[] = [], left = 0, wide = 1;
  const press = letters.map(() => ({ x: 0, v: 0 }));
  const crumbs = ['crumb1', 'crumb2', 'crumb1', 'crumb3', 'crumb2', 'crumb1', 'gold', 'crumb2', 'sliver'].map((k) => frames[k]);
  const radius = letters.map(({ box }) => clamp(Math.sqrt((box[2] - box[0]) * (box[3] - box[1])) * 0.21, 6.5, 12.5));

  return {
    compiled: shader.compiled,
    check: shader.check,
    /** Crumbs the batch has to make room for. */
    crumbs: map.spots.reduce((s, p) => s + p.length, 0),
    place(next: Place[]) { places = next; left = Math.min(...next.map((p) => p.x)); wide = Math.max(1, Math.max(...next.map((p) => p.x)) - left); },
    /** `t` runs from the moment the hero is uncovered; `x`, `y` is the pointer, in device pixels. */
    draw(t: number, dt: number, x: number, y: number, light: number[], batch: Batch, flush: () => void) {
      if (!places.length) return;
      for (let i = 0; i < n; i++) {
        const p = places[i], o = i * FLOATS, across = (p.x - left) / wide, [tx, ty, tw, th] = map.tiles[i], root = map.roots[i];
        const land = 0.52 + i * 0.042, fall = clamp((t - land + 0.42) / 0.42), since = Math.max(0, t - land);
        const rise = clamp((since - 0.10) / 0.72), k = rise * rise * (3 - 2 * rise);
        const d = Math.hypot((x - p.x) / p.s / (tw * 0.62), (y - p.y) / p.s / (th * 0.62)), want = Math.exp(-d * d * 1.3) * smooth(1.2, 1.8, t), q = press[i];
        q.v += ((want - q.x) * 190 - q.v * 13) * dt; q.x += q.v * dt;
        const bounce = since > 0 ? 0.42 * Math.exp(-since * 7.5) * Math.cos(since * 21) : -0.12 * fall;
        const puff = 1.9 * Math.sin(Math.PI * smooth(0.25, 1.15, since)) + 0.35 * k;
        data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.s; data[o + 3] = (1 - fall * fall) * 170;
        data[o + 4] = tx; data[o + 5] = ty; data[o + 6] = tw; data[o + 7] = th;
        data[o + 8] = k; data[o + 9] = radius[i]; data[o + 10] = puff + q.x * 0.5; data[o + 11] = i;
        data[o + 12] = smooth(1.25 + across * 0.55, 2.45 + across * 0.55, t);
        data[o + 13] = smooth(2.3 + across * 0.7, 2.75 + across * 0.7, t);
        data[o + 14] = fall > 0 ? 0.25 + 0.75 * fall : 0;
        data[o + 15] = 1 + bounce * (1 - k * 0.72) + q.x * 0.075;
        data[o + 16] = root[0]; data[o + 17] = root[1]; data[o + 18] = root[2];
      }
      shader.use();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform2f(shader.at('R'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(shader.at('Z'), map.width, map.height);
      gl.uniform2f(shader.at('L'), light[0], light[1]);
      gl.uniform1f(shader.at('U'), 1 / places[0].s);
      for (const shadow of [1, 0]) { gl.uniform1f(shader.at('D'), shadow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      gl.bindVertexArray(null);

      // Crushed pistachio, slivers of almond and gold leaf rain down once the glaze is sticky
      if (t < 2.3) return;
      for (let i = 0; i < n; i++) {
        const p = places[i], across = (p.x - left) / wide, squash = data[i * FLOATS + 15];
        map.spots[i].forEach(([sx, sy, r1, r2], j) => {
          const drop = clamp((t - 2.45 - across * 0.7 - r1 * 0.55) / 0.38); if (drop <= 0) return;
          const up = (1 - drop * drop) * 120, kind = crumbs[(i * 3 + j) % crumbs.length];
          batch.put(kind, p.x + (sx * squash + (1 - drop) * (r2 - 0.5) * 16) * p.s, p.y + (sy / squash - up) * p.s, p.s * (0.20 + 0.11 * r2), r1 * 6.3 + (1 - drop) * 7 * (r2 - 0.5), 1, Math.min(1, drop * 4));
        });
      }
      flush();
    },
  };
}
