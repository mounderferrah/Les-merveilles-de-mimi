// The intro's honey: it pours from above the screen, runs along the strokes of "Les Merveilles
// de Mimi", draws tight into the letters and drains off them. The page's own brown lettering
// stays, with a few drops still hanging from it. On "Entrer" a sheet of honey runs down over
// the page.
//
// A plain worker script, started by the inline script of Preloader.tsx: it has to work long
// before the site's own JavaScript arrives, and nothing on the page can make it stutter.
//
// Messages in:  { canvas, view, words }   canvas: OffscreenCanvas
//               { view, words }           the window was resized
//               { bare: true }            the page shows its lettering under the honey: drain
//               { leave: true }           run the curtain
//   view   { w, h, dpr }                  size of the canvas in CSS px
//   words  [{ paths, x, y, s, vx, vy, w, h }]   where each word is on the page: its corner in CSS px,
//          px per unit, corner and size of its viewBox (Wordmark.tsx: 100 units to the em)
// Messages out: 'ready' | 'covered' (honey hides every letter) | 'failed'
'use strict';

const PAD = 40; // room around the letters, in units
const FAT = 0.9; // honey is a little rounder than print, and hides it
const CURTAIN = 1.25; // seconds — keep in step with EXIT_MS in Preloader.tsx
const DROPS = 36; // segments the shader draws: streams, drips, drops
const SPEED = 200; // how fast honey runs along a stroke, units per second
const DETAIL = 1.35; // the honey's shape is worked out at this many pixels per unit

const VERTEX = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;

const NOISE = `
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

// In every shader here: never pow() or sqrt() of 0 or less. Computers answer 0, some phones answer
// "not a number", which is drawn black. Hence the max(…,1e-5) below.

// Pass 1 — where is there honey? (distance to its edge, and how much of it is left)
const SHAPE = `#version 300 es
precision highp float;
uniform sampler2D F;uniform vec2 R,T;uniform vec3 V;uniform float t,b; // b: seconds since it began to drain
uniform vec4 C[${DROPS}];uniform vec3 Q[${DROPS}];
uniform vec3 X;out vec4 O; // X: lower edge of the curtain, upper edge, is it falling?
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
void main(){
  vec2 p=(vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)-V.xy)/V.z;
  // F: distance to the letters, the same softened, when the honey gets here
  vec2 q=(p+${PAD}.)/T,c=clamp(q,vec2(.002),vec2(.998));vec4 s=textureLod(F,c,0.);float e=length((q-c)*T);
  float u=t-s.z-e*.02;
  // It arrives fat and round, then surface tension draws it into the letter
  float tight=smoothstep(.30,1.45,u);tight=tight*tight*(3.-2.*tight);
  float ink=mix(s.y+e*1.25-7.5*smoothstep(-.1,.5,u),s.x+e-${FAT.toFixed(2)},tight);
  float front=-u*${SPEED}.,k=mix(22.,6.,tight),h=max(k-abs(ink-front),0.)/k;ink=max(ink,front)+h*h*k*.25;
  float film=1.-smoothstep(0.,.62,b*1.05-p.y/(T.y-80.)*.95-p.x*.0004);
  // Streams, drips and drops: segments with a radius at each end
  float g=1e3;for(int i=0;i<${DROPS};i++){vec4 m=C[i];vec2 pa=p-m.xy,ba=m.zw-m.xy;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-4),0.,1.);float x=length(pa-ba*h)-mix(Q[i].x,Q[i].y,1.-(1.-h)*(1.-h)*(1.-h));g=smin(g,x,Q[i].z);}
  if(X.z>0.){
    // The curtain carries everything it passes over away with it
    float top=X.y+16.*sin(p.x*.019+1.)+9.*sin(p.x*.043+4.)-p.y;
    g=smin(g,p.y-X.x-7.*sin(p.x*.027),34.);g=max(g,top);ink=max(ink,top);
  }
  O=vec4(film>0.?smin(ink,g,14.*film+.01):g,max(film,smoothstep(3.,-1.,g)),0,1);
}`;

// Pass 2 — how thick is it? A liquid film that clings to its edge: laplacian(h²/2) = -1, flattened
// by its own weight. Each frame takes a few steps from the last one, so it swells and settles.
const RELAX = `#version 300 es
precision highp float;
uniform sampler2D G,U;uniform float z;uniform int y;out vec4 O; // z: pixels per unit, y: how far the honey ran since
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy);float m=clamp(.5-texelFetch(G,i,0).x*z,0.,1.);
  if(m<=0.){O=vec4(0,0,0,1);return;}
  i.y+=y;float e=1./(z*z);
  O=vec4(m*(texelFetch(U,i+ivec2(1,0),0).x+texelFetch(U,i-ivec2(1,0),0).x+texelFetch(U,i+ivec2(0,1),0).x+texelFetch(U,i-ivec2(0,1),0).x+e)/(4.+e/200.),0,0,1);
}`;

// Pass 3 — light it
const LIGHT = `#version 300 es
precision highp float;
uniform sampler2D G,U;uniform vec2 R;uniform vec3 V;uniform float t,L,z;out vec4 O; // L: running as a curtain
${NOISE}
void main(){
  vec2 uv=gl_FragCoord.xy/R,px=V.z/R,o=1./z*px;vec2 c=textureLod(G,uv,0.).xy;
  float e=max(fwidth(c.x)*.75,.35/V.z),a=smoothstep(e,-e,c.x)*smoothstep(0.,.55,c.y);
  // Shadow, with the bright heart that honey throws on a table
  vec2 sh=textureLod(G,uv+vec2(-1.6,3.4)*px,0.).xy;
  float s1=smoothstep(3.5,-4.,sh.x)*sh.y,s2=smoothstep(0.,-6.,sh.x)*sh.y;
  vec4 col=vec4(vec3(.42,.19,.02)*.36*s1,.36*s1);col.rgb+=vec3(.95,.56,.10)*s2*.30;
  if(a>0.){
    vec2 p=(vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)-V.xy)/V.z;
    float u=textureLod(U,uv,0.).x,H=sqrt(2.*max(u,1e-6));
    vec2 g=vec2(textureLod(U,uv+vec2(o.x,0),0.).x-textureLod(U,uv-vec2(o.x,0),0.).x,textureLod(U,uv-vec2(0,o.y),0.).x-textureLod(U,uv+vec2(0,o.y),0.).x)*z*.5;
    vec3 n=normalize(vec3(-g,H*.95+.12));
    // Slow folds in the running honey
    n=normalize(n+vec3((vec2(vn(p*.045+vec2(0,-t*.7)),vn(p*.045+vec2(9.,-t*.7)))-.5)*.16*smoothstep(4.,11.,H),0));
    float T=min(H*.085,.8);
    vec3 B=mix(vec3(1.,.95,.80),vec3(.98,.84,.60),length(uv-.5)+n.x*.12);
    vec3 d=B*exp(-vec3(.11,.56,2.5)*(T+.42));
    // Light comes in at the top left, gathers inside and leaves at the lower right
    vec2 ld=normalize(vec2(-.55,-.83));
    d+=vec3(1.,.66,.13)*pow(max(dot(n.xy,-ld),1e-5),1.5)*.60*(1.-exp(-T*4.));
    vec2 d3=vec2(p.x*.030,p.y*.006-t*.5);
    float ca=mix(vn(p*.026+n.xy*.7+vec2(t*.10,-t*.12)),vn(d3)*.6+vn(d3*2.3+5.)*.4,L);
    d+=vec3(1.,.66,.17)*ca*ca*mix(.22,.42,L)*(1.-exp(-T*3.));
    d*=mix(vec3(.74,.54,.36),vec3(1.),smoothstep(0.,.55,n.z));
    // Reflections: a tall window up on the left, and the table from below
    vec3 r=reflect(vec3(0,0,-1),n);vec2 q=r.xy/(1.+r.z),w=q-vec2(-.33,-.47);w.x+=w.y*.20;
    float win=smoothstep(.17,.11,abs(w.x))*smoothstep(.17,.09,abs(w.y)),low=smoothstep(.36,.0,length((q-vec2(.42,.58))*vec2(1.,1.4)));
    float strip=smoothstep(.11,.0,abs(q.x+.40+q.y*.06))*smoothstep(.62,.25,abs(q.y+.04))*smoothstep(3.5,8.,H); // and a slim one beside it: a line of light down every stream
    d+=vec3(1.,.95,.82)*strip*.48+vec3(1.,.97,.90)*win*.92+vec3(1.,.82,.42)*low*.40+vec3(1.,.92,.74)*pow(max(1.-n.z,1e-5),4.)*.22;
    col=mix(col,vec4(d,1.),a);
  }
  O=col;
}`;

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const random = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** What the honey needs to know about the letters; and where it lands, and when. */
function letterField(words, W0, H0, res, top) {
  const TW = W0 + PAD * 2, TH = H0 + PAD * 2, W = Math.round(TW * res), H = Math.round(TH * res), N = W * H;
  const pen = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  for (const { paths, ox, oy } of words) {
    pen.setTransform(res, 0, 0, res, (PAD + ox) * res, (PAD + oy) * res);
    for (const d of paths) pen.fill(new Path2D(d));
  }
  const px = pen.getImageData(0, 0, W, H).data, INF = 1e20, out = new Float64Array(N), inn = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = px[i * 4 + 3] / 255, e = 0.5 - a; out[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, e) ** 2; inn[i] = a <= 0 ? 0 : a >= 1 ? INF : Math.max(0, -e) ** 2; }
  // Exact distances in two passes (Felzenszwalb and Huttenlocher)
  const m = Math.max(W, H), f = new Float64Array(m), v = new Uint16Array(m), z = new Float64Array(m + 1);
  const pass = (g, off, st, n) => {
    let k = 0, s = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 0; q < n; q++) f[q] = g[off + q * st];
    for (let q = 1; q < n; q++) { do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; const r = v[j]; g[off + q * st] = f[r] + (q - r) * (q - r); }
  };
  for (const g of [out, inn]) { for (let x = 0; x < W; x++) pass(g, x, W, H); for (let y = 0; y < H; y++) pass(g, y * W, 1, W); }
  const sdf = new Float32Array(N), soft = new Float32Array(N), tmp = new Float32Array(N);
  for (let i = 0; i < N; i++) soft[i] = sdf[i] = (Math.sqrt(out[i]) - Math.sqrt(inn[i])) / res;
  const blur = (a, b, st, ln, n, cnt, r) => { const k = 1 / (2 * r + 1); for (let l = 0; l < cnt; l++) { const o = l * ln; let s = a[o] * r; for (let i = 0; i < r; i++) s += a[o + Math.min(i, n - 1) * st]; for (let i = 0; i < n; i++) { s += a[o + Math.min(i + r, n - 1) * st]; b[o + i * st] = s * k; s -= a[o + Math.max(i - r, 0) * st]; } } };
  const soften = (a, b, w, h, r, times) => { for (let i = 0; i < times; i++) { blur(a, b, 1, w, w, h, r); blur(b, a, w, 1, h, w, r); } };
  soften(soft, tmp, W, H, Math.round(4.5 * res), 2);

  const inside = (x, y) => sdf[Math.round((y + PAD) * res) * W + Math.round((x + PAD) * res)];
  /** The stroke that ends lowest near x on the line y: a place a drop can hang from. */
  const foot = (x, y) => { let best = x, far = 1e9; for (let d = -26; d <= 26; d += 0.5) if (inside(x + d, y - 2.2) < -0.4 && Math.abs(d) < far) { far = Math.abs(d); best = x + d; } return best; };
  /** Free space under a foot, up to the next line of letters. */
  const room = (x, y) => { for (let d = 6; y + d < H0; d++) if (inside(x, y + d) < 3) return d; return 1e3; };

  // When does the honey get where? On a coarse grid: it runs along the strokes, and more slowly
  // across the gaps between them. Each word is filled on its own.
  const step = 3, gw = Math.ceil(TW / step), gh = Math.ceil(TH / step), when = new Float32Array(gw * gh).fill(1e3), cost = new Float32Array(gw * gh), owner = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, ux = x * step - PAD, uy = y * step - PAD;
    let near = 1e9;
    words.forEach((w, k) => { const d = Math.max(w.ax - ux, ux - w.ax - w.w, 0) + 2 * Math.max(w.ay - uy, uy - w.ay - w.h, 0); if (d < near) { near = d; owner[i] = k; } });
    const d = soft[Math.min(H - 1, Math.round(y * step * res)) * W + Math.min(W - 1, Math.round(x * step * res))];
    cost[i] = (step / SPEED) * (1 + 1.3 * smooth(2, 9, d));
  }
  // Sweeps from the four corners in turn, until nothing gets there any sooner
  const spread = (k) => {
    const w = words[k], x0 = Math.max(1, Math.floor((w.ax + PAD) / step) - 12), x1 = Math.min(gw - 2, Math.ceil((w.ax + w.w + PAD) / step) + 12), y0 = Math.max(1, Math.floor((w.ay + PAD) / step) - 12), y1 = Math.min(gh - 2, Math.ceil((w.ay + w.h + PAD) / step) + 12);
    for (let n = 0, sooner = 1; n < 16 && (sooner || n % 4); n++) {
      if (n % 4 === 0) sooner = 0;
      const dx = n & 1 ? -1 : 1, dy = n & 2 ? -1 : 1;
      for (let y = dy > 0 ? y0 : y1; y >= y0 && y <= y1; y += dy) for (let x = dx > 0 ? x0 : x1; x >= x0 && x <= x1; x += dx) {
        const i = y * gw + x;
        if (owner[i] !== k) continue;
        const l = owner[i - 1] === k ? when[i - 1] : 1e3, o = owner[i + 1] === k ? when[i + 1] : 1e3, u = owner[i - gw] === k ? when[i - gw] : 1e3, d = owner[i + gw] === k ? when[i + gw] : 1e3;
        const a = l < o ? l : o, b = u < d ? u : d, c = cost[i], lo = a < b ? a : b, apart = Math.abs(a - b);
        if (lo >= when[i]) continue;
        const at = apart >= c ? lo + c : (a + b + Math.sqrt(2 * c * c - apart * apart)) / 2;
        if (at < when[i] - 1e-4) { when[i] = at; sooner = 1; }
      }
    }
  };
  const cellAt = (x, y) => Math.round((y + PAD) / step) * gw + Math.round((x + PAD) / step);
  // word, place along it, seconds after the first, thickness, seconds it keeps pouring
  const pours = [];
  for (const [k, fx, wait, r, hold] of [[0, 0.42, 0.2, 7, 0.65], [1, 0.09, 0, 8.5, 0.8], [1, 0.47, 0.14, 7.5, 0.75], [1, 0.86, 0.3, 6.5, 0.6], [2, 0.1, 0, 4, 0.35], [2, 0.62, 0.1, 4.6, 0.4]]) {
    const w = words[k], x = w.ax + w.w * fx, y = w.ay + w.h * 0.55;
    // Is there a line of letters above? Then the honey drips from there.
    const above = words.filter((o) => o.ay + o.h < w.ay + w.h * 0.3 && x > o.ax + 4 && x < o.ax + o.w - 4).sort((p, q) => q.ay - p.ay)[0];
    const pour = { x, y, from: top - 14, begins: 0.05 + wait, falls: 0.55, r, hold };
    if (above) { pour.from = above.ay + above.h - 3; pour.x = foot(x, above.ay + above.h - 1.6); spread(words.indexOf(above)); pour.begins = when[cellAt(pour.x, pour.from - 4)] + 0.1 + wait; pour.falls = 0.36; }
    pour.lands = pour.begins + pour.falls;
    pours.push(pour);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = cellAt(pour.x, y) + dy * gw + dx; owner[i] = k; when[i] = Math.min(when[i], pour.lands); }
  }
  let last = 0;
  words.forEach((_, k) => spread(k));
  for (let i = 0; i < gw * gh; i++) { if (when[i] >= 1e3) when[i] = 9; const x = (i % gw) * step - PAD, y = Math.floor(i / gw) * step - PAD; if (x > 0 && y > 0 && x < W0 && y < H0 && inside(x, y) < 0) last = Math.max(last, when[i]); }
  soften(when, new Float32Array(gw * gh), gw, gh, 2, 2);
  const data = new Float32Array(N * 4);
  for (let y = 0, i = 0; y < H; y++) {
    const gy = Math.min(gh - 1.001, y / res / step), row = Math.floor(gy) * gw, b = gy % 1;
    for (let x = 0; x < W; x++, i++) {
      const gx = Math.min(gw - 1.001, x / res / step), j = row + Math.floor(gx), a = gx % 1;
      data[i * 4] = sdf[i];
      data[i * 4 + 1] = soft[i];
      data[i * 4 + 2] = (when[j] * (1 - a) + when[j + 1] * a) * (1 - b) + (when[j + gw] * (1 - a) + when[j + gw + 1] * a) * b;
    }
  }
  return { W, H, TW, TH, data, foot, room, pours, full: last + 0.5 };
}

function honey(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) throw new Error('WebGL2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('No float render targets');
  const program = (source) => {
    const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, source]].map(([type, text]) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const at = {};
    return { use: () => gl.useProgram(p), at: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))), check() { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('\n')); } };
  };
  // The driver compiles while the letters are being measured
  const shape = program(SHAPE), relax = program(RELAX), light = program(LIGHT);
  const texture = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  const target = () => ({ map: texture(), buffer: gl.createFramebuffer() });
  const letters = texture(), field = target();
  let film = target(), next = target(); // thickness, now and one step on
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  let V, zoom, sw, sh, top, wide, left, tall; // the view, and the screen's edges in units of the title
  let map, feet = [], drawn = '', ran = 0, fresh = true;
  const C = new Float32Array(DROPS * 4), Q = new Float32Array(DROPS * 3);

  const place = (view, words, quality) => {
    const s = words[0].s, x0 = Math.min(...words.map((w) => w.x)), y0 = Math.min(...words.map((w) => w.y)), D = view.dpr * quality;
    V = [x0 * D, y0 * D, s * D];
    top = -y0 / s; left = -x0 / s; wide = view.w / s; tall = view.h / s;
    const at = words.map((w) => ({ ...w, ax: (w.x - x0) / s, ay: (w.y - y0) / s })).map((w) => ({ ...w, ox: w.ax - w.vx, oy: w.ay - w.vy }));
    canvas.width = Math.round(view.w * D);
    canvas.height = Math.round(view.h * D);
    const k = Math.min(1, DETAIL / V[2]);
    sw = Math.round(canvas.width * k); sh = Math.round(canvas.height * k); zoom = V[2] * k;
    for (const { map: x, buffer } of [field, film, next]) {
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, sw, sh, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('No float render targets');
    }
    ran = 0;
    fresh = true;
    const layout = JSON.stringify(at.map((w) => [w.ax.toFixed(1), w.ay.toFixed(1)]));
    if (layout !== drawn) {
      drawn = layout;
      map = letterField(at, Math.max(...at.map((w) => w.ax + w.w)), Math.max(...at.map((w) => w.ay + w.h)), Math.min(1.6, Math.max(1.1, zoom)), top);
      gl.bindTexture(gl.TEXTURE_2D, letters);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, map.W, map.H, 0, gl.RGBA, gl.FLOAT, map.data);
      // Drops that stay: word, place along it, length, thickness, does it let drops fall?
      feet = [[0, 0.1, 25, 4.2, 1], [0, 0.88, 11, 3.3, 0], [1, 0.17, 14, 3.6, 0], [1, 0.79, 30, 3.9, 1], [1, 0.97, 13, 3.4, 0], [2, 0.42, 12, 3.2, 0], [2, 0.97, 21, 3.4, 1]].map(([word, fx, length, r, falls], i) => {
        const w = at[word], y = w.ay + w.h - 1.6, x = map.foot(w.ax + w.w * fx, y), room = map.room(x, y);
        return { x, y, length: Math.min(length, room * 0.42), r, falls: falls && room > 200, wait: 0.12 * i };
      });
    }
    shape.use();
    gl.uniform2f(shape.at('T'), map.TW, map.TH);
    gl.uniform2f(shape.at('R'), sw, sh);
    gl.uniform3f(shape.at('V'), V[0] * k, V[1] * k, zoom);
    relax.use();
    gl.uniform1i(relax.at('U'), 1);
    gl.uniform1f(relax.at('z'), zoom);
    light.use();
    gl.uniform1i(light.at('U'), 1);
    gl.uniform2f(light.at('R'), canvas.width, canvas.height);
    gl.uniform3f(light.at('V'), ...V);
    gl.uniform1f(light.at('z'), zoom);
  };

  /** Streams, drips and drops at time t; `x` is how far the curtain has come. */
  const segments = (t, bare, x) => {
    let n = 0;
    const put = (x0, y0, x1, y1, r0, r1, k = 12) => { if (n < DROPS) { C.set([x0, y0, x1, y1], n * 4); Q.set([r0, r1, k], n * 3); n++; } };
    let edges = [0, 0];
    if (x > 0) {
      // The curtain's fingers run ahead of it
      const count = Math.min(13, Math.max(6, Math.round(wide / 70))), edge = x * (tall * 1.75 + 130) + top - 30;
      for (let i = 0; i < count; i++) {
        const r = 9 + 11 * random(i + 31), reach = (24 + 100 * random(i + 71) ** 1.6) * smooth(0, 0.35, x), at = left + ((i + 0.5 + 0.7 * (random(i + 13) - 0.5)) / count) * wide;
        put(at, edge - 50, at, edge + reach, r * 1.3, r, 42);
      }
      edges = [edge, edge - tall * 0.62];
    }
    for (const [i, p] of map.pours.entries()) {
      const q = clamp((t - p.begins) / p.falls);
      if (q <= 0) continue;
      const since = Math.max(0, t - p.lands), ends = Math.max(0, since - p.hold);
      const y1 = p.from + (p.y - p.from) * q * q * (0.35 + 0.65 * q);
      // It thins to a thread, and the thread's end falls after the rest
      const thin = 1 - 0.8 * smooth(-0.35, 0.4, since - p.hold), y0 = p.from + Math.max(0, ends - 0.12) ** 2 * 1100;
      const mound = p.r * (0.7 + 0.75 * smooth(0, 0.35, since)) * (1 - smooth(p.hold - 0.1, p.hold + 0.6, since));
      if (since > 0 && mound > 0.4) put(p.x - 3, p.y, p.x + 3, p.y, mound, mound, 20);
      if (y0 > y1) continue;
      const sway = Math.sin(t * 7 + i) * 1.6 * smooth(0.9, 1, q) * (1 - smooth(0, 0.3, ends));
      put(p.x, y0, p.x + sway, y1, p.r * 1.1 * thin * (1 - 0.8 * smooth(0, 0.25, ends)), p.r * (q < 1 ? 1 : 0.8) * thin, 16);
    }
    // What drains from the letters hangs from some of them; now and then a drop falls
    for (const [i, f] of feet.entries()) {
      const since = bare - 0.35 - f.wait, grow = smooth(0, 2.2, since);
      if (grow <= 0) continue;
      const turn = f.falls && since > 2.6 + i * 0.7 ? ((since - 2.6 - i * 0.7) % 8.5) / 8.5 : 0;
      const swell = smooth(0, 0.5, turn) * (1 - smooth(0.5, 0.62, turn)), length = f.length * grow * (1 + 0.05 * Math.sin(t * 0.9 + i * 2)) + 9 * swell, r = f.r * (0.35 + 0.65 * grow) * (1 + 0.16 * swell);
      // It gathers along the foot of the letter, narrows to a neck and ends in a round drop
      const w = 4.5 * grow, y1 = f.y + length;
      put(f.x - w, f.y - 0.4, f.x + w, f.y - 0.4, 1.5 * grow, 1.5 * grow, 4);
      put(f.x, f.y - 1, f.x, f.y + Math.min(6, length * 0.6), r * 0.9, r * 0.4, 9);
      put(f.x, f.y, f.x, y1 - r, r * 0.42, r * 0.5, 6);
      put(f.x, y1 - r * 0.9, f.x, y1, r * 0.72, r, 7);
      const fall = Math.max(0, turn - 0.5) * 8.5, y = f.y + f.length + 9 + 6 * fall + fall * fall * 330;
      if (fall > 0 && y < top + tall + 20) put(f.x, y - 3 - Math.min(5, fall * 14), f.x, y, 1, r * 0.8, 9);
    }
    while (n < DROPS) put(0, -9e3, 0, -9e3, 0, 0);
    return edges;
  };

  const show = (a, b) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); };
  return {
    place,
    full: () => map.full,
    check() { shape.check(); relax.check(); light.check(); },
    lost: () => gl.isContextLost(),
    /** t: seconds since the start; bare: since the letters began to show; x: the curtain, 0 to 1. */
    draw(t, bare, x) {
      const [edge, end] = segments(t, bare, x);
      gl.viewport(0, 0, sw, sh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, field.buffer);
      shape.use();
      gl.bindTexture(gl.TEXTURE_2D, letters);
      gl.uniform1f(shape.at('t'), t);
      gl.uniform1f(shape.at('b'), bare);
      gl.uniform4fv(shape.at('C'), C);
      gl.uniform3fv(shape.at('Q'), Q);
      gl.uniform3f(shape.at('X'), edge, end, x > 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      relax.use();
      const moved = x > 0 ? Math.round(edge * zoom) : 0;
      gl.uniform1i(relax.at('y'), ran && moved ? moved - ran : 0);
      ran = moved;
      // After a change of size there is no last frame to start from: catch up at once
      for (let i = 0; i < (fresh ? 60 : 8); i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, next.buffer);
        show(field.map, film.map);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!i) gl.uniform1i(relax.at('y'), 0);
        [film, next] = [next, film];
      }
      fresh = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      light.use();
      show(field.map, film.map);
      gl.uniform1f(light.at('t'), t);
      gl.uniform1f(light.at('L'), smooth(0, 0.12, x));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// ── Running it ────────────────────────────────────────────────────────────────

let scene, view, words, quality = 1, start = 0, covered = false, bare = 0, leaving = 0, last = 0, frames = 0, spent = 0;

function frame(now) {
  const t = (now - start) / 1000, gone = leaving ? (now - leaving) / 1000 / CURTAIN : 0;
  if (gone >= 1 || scene.lost()) return close();
  scene.draw(t, bare ? (now - bare) / 1000 : -1, gone ? 0.0001 + gone ** 1.55 : 0);
  if (!covered && t > scene.full()) { covered = true; postMessage('covered'); }
  // Too slow for this device? Draw fewer pixels.
  const real = now - last;
  last = now;
  if (real < 250 && ++frames > 6) spent += real;
  if (frames === 36) {
    if (spent / 30 > 23 && quality > 0.45 && !leaving) scene.place(view, words, (quality *= 0.74));
    frames = spent = 0;
  }
  requestAnimationFrame(frame);
}

onmessage = ({ data }) => {
  try {
    if (data.leave) leaving ||= performance.now();
    if (data.bare) bare ||= performance.now();
    if (data.words) ({ view, words } = data);
    if (data.canvas) {
      scene = honey(data.canvas);
      scene.place(view, words, quality);
      scene.check();
      scene.draw(0, -1, 0);
      postMessage('ready');
      start = last = performance.now();
      requestAnimationFrame(frame);
    } else if (data.words && scene) scene.place(view, words, quality);
  } catch (e) {
    console.warn('[Intro] keeping the plain title:', e);
    postMessage('failed');
    close();
  }
};
