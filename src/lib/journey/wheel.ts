// The illuminated wheel. One set of pieces that can stand wide open and fill the screen, fold up
// into a flower that rolls along, and unroll into the straight crown of the garden.
//
// Everything is placed along one line, the middle of the inscription, by how far along it (s) and
// how far out from it (n) it lies. `curve` bends that line: a circle, or, at 0, straight.
import { type Batch, clamp, GILD, type GL, NOISE, pictureTexture, program, smooth } from '../gl';
import { BASE, COUNT, LINE, OUTER, PETALS, RIM, TALL, THIN } from './measures';

const TAU = Math.PI * 2;
const STEP = TAU / COUNT;

const FULL = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const HEAD = `#version 300 es
precision highp float;
const float RIM=${RIM}.,THIN=${THIN}.,TALL=${TALL}.,OUTER=${OUTER}.,LINE=${LINE}.,PETALS=${PETALS}.,PI=3.14159265;
${NOISE}${GILD}`;

/** The gold ground with its flowers, out to a scalloped edge, and the shadow of the folded wheel. */
const GROUND = `${HEAD}
uniform sampler2D B;uniform vec2 R,C,P;uniform float K,A,G,S;out vec4 O;
void main(){
  vec2 fc=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),q=(fc-C)/K;float r=length(q),th=atan(q.x,-q.y),px=1./K;
  float sh=smoothstep(PETALS+34.,PETALS-90.,length(q-vec2(0,20.)))*S;
  vec4 o=vec4(vec3(.24,.14,.05)*sh,sh);
  float edge=G*(1.+.022*abs(cos(16.*(th+A))))-r;
  if(r>OUTER-10.&&edge>-px){
    // Rings of the pattern grow with their distance, so it never looks stretched
    float m=8./PI,f=m*px/(r*r);vec2 a=vec2(-q.y,q.x)*f,b=q*f;
    vec3 c=textureGrad(B,vec2((th+A)*m,-log(r/OUTER)*m),vec2(a.x,b.x),vec2(a.y,b.y)).rgb;
    c=gild(c,q,(P-C)/K,vn(q*1.1));
    c*=1.-.42*exp(-(r-OUTER)/26.);
    float line=smoothstep(8.+px,8.,edge);
    c=mix(c,gild(vec3(.86,.68,.34),q,(P-C)/K,.5),line);
    c=mix(c,vec3(.15,.16,.11),max(smoothstep(1.6+px,1.6,edge),smoothstep(1.+px,1.,abs(edge-8.5))));
    o=mix(o,vec4(c,1.),smoothstep(-px,px,edge));
  }
  O=o;
}`;

/** The bands of writing and garland, and what they surround: quiet parchment or the green of night. */
const HEART = `${HEAD}
uniform sampler2D B,H;uniform vec2 R,C,P;uniform float K,V,t,T,G,M,N;uniform vec4 A,Q,W;out vec4 O;
vec4 gold(vec2 q,float r,float th,float px,float turn){
  float m=5./PI,f=m*px/(r*r);vec2 a=vec2(-q.y,q.x)*f,b=q*f;
  return textureGrad(H,vec2((th+turn)*m,-log(r/RIM)*m),vec2(a.x,b.x),vec2(a.y,b.y));
}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),p=(fc-C)/K,q=p-vec2(0,LINE);float px=1./K;
  float m=V*dot(p,p)-2.*p.y,kr=sqrt(max(1e-6,1.+V*m)),n=m/(1.+kr),th=atan(V*p.x,1.-V*p.y)/(V*LINE),r=LINE+n;
  vec2 out1=vec2(V*p.x,V*p.y-1.)/max(kr,1e-3),lt=(P-C)/K-vec2(0,LINE);
  const float r1=RIM+THIN,r2=r1+TALL,r3=OUTER;
  float drawn=T*1.12-abs(th)/PI;if(V*LINE<.98)drawn=1.;
  vec4 o=vec4(0);
  // Shadow of the bands on what lies around them
  float far=r-r3;if(far>0.)o.a=.34*(1.-smoothstep(0.,24.,far))*(1.-smoothstep(0.,8.,far)*.3)*smoothstep(0.,.08,drawn);
  if(r<RIM+1.&&N>0.){
    vec3 day=vec3(0),night=vec3(0);vec4 g=r>8.?gold(q,r,th,px,A.x*.5):vec4(0);vec3 leaf=gild(g.rgb/max(g.a,.01),q,lt,vn(q*1.3));
    if(M<1.){
      night=mix(vec3(.125,.350,.296),vec3(.060,.185,.155),smoothstep(0.,RIM,r))*(1.+(fbm(q*.02)-.45)*.14);
      night=mix(night,leaf,g.a*.85*smoothstep(80.,120.,r));
    }
    if(M>0.){
      // Warm parchment, lightest where the title rests
      float f=fbm(q*.012),fine=vn(q*vec2(.55,.09))-.5;
      day=mix(vec3(.996,.976,.930),vec3(.950,.893,.790),smoothstep(120.,900.,r));
      day*=1.+(f-.45)*.04+fine*.022;
      day=mix(day,vec3(1.,.985,.945),exp(-r*r/72000.)*.55);
      day+=vec3(.030,.020,.0)*exp(-dot(fc-P,fc-P)/(K*K*26000.));
      // The oven's glow while the title bakes, and the steam that leaves it
      if(G>0.){
        vec2 v=(fc-Q.xy)/Q.zw;float w=exp(-dot(v,v)*1.35);day=mix(day,day*vec3(1.,.80,.50)+vec3(.05,.01,.0),w*G*.62);
        vec2 s=vec2(q.x*.012+.5*sin(q.y*.012+t*.7),q.y*.0075+t*.42);float c=fbm(s+fbm(s*1.7)*1.3);
        float up=smoothstep(.6,-.2,v.y)*smoothstep(-2.6,-.6,v.y)*exp(-v.x*v.x*1.6);
        day=mix(day,vec3(1.,.985,.95),smoothstep(.42,.78,c)*up*G*.85);
      }
      // Fine gold work, which leaves the words alone
      vec2 v=abs((fc-W.xy)/W.zw);
      day=mix(day,leaf,g.a*.72*smoothstep(1.0,1.22,length(vec2(max(v.x,.0),max(v.y,.0))))*smoothstep(0.,.05,drawn-.05));
    }
    // The parchment closes like an iris
    vec3 c=mix(night,day,smoothstep(-1.5,1.5,M*(RIM+6.)-r));
    if(M>.004&&M<.996)c=mix(c,gild(vec3(.86,.68,.34),q,lt,.5),smoothstep(px,0.,abs(r-M*(RIM+6.))-2.2));
    c*=1.-.26*(1.-smoothstep(0.,24.,RIM-r))*smoothstep(0.,.08,drawn);
    // Fine gold lace just inside the rim
    if(r>RIM-26.&&px<3.){
      float k=72.,y=RIM-7.-r;vec2 v=vec2((fract((th+A.x*.6)*k/6.2831853)-.5)*6.2831853*(RIM-13.)/k,y);
      float d=min(abs(length(v-vec2(0,2.))-9.2)+step(y,-1.)*9.,abs(length(v-vec2(0,14.5))-2.3));d=min(min(d,abs(r-RIM+5.)),length(v-vec2(0,2.4))-1.6);
      c=mix(c,gild(vec3(.80,.62,.30),q,lt,.5),smoothstep(px*.9,-.1*px,d-.55)*smoothstep(0.,.05,drawn-.12)*.85);
    }
    o=vec4(c,1.)*N*smoothstep(RIM+1.,RIM-1.,r);
  }
  if(r>RIM-2.&&r<r3+1.){
    bool w=r>r1&&r<r2;float a=(th+(r<r1?A.x:w?A.y:A.z))/PI;
    float v=(w?r2-r:TALL+(r<r1?r1-r:r3-r))/(TALL+THIN);
    vec2 g=vec2(-out1.y,out1.x)/(LINE*max(kr,1e-3))/PI*px,nr=out1*px/(TALL+THIN);
    vec3 s=gild(textureGrad(B,vec2(a,v),vec2(-g.x,nr.x),vec2(-g.y,nr.y)).rgb,q,lt,vn(q*1.3));
    s*=1.-.12*(1.-smoothstep(0.,5.,min(r-RIM,r3-r)));
    // The band closes from the top, both ways at once
    o=mix(o,vec4(s,1.),smoothstep(0.,.05,drawn-(w?0.:.06))*smoothstep(RIM-px,RIM+px,r)*(1.-smoothstep(r3-px,r3+px,r)));
  }
  O=o;
}`;

/** A ring of cartouches: where it stands when the wheel is open, and when it is folded. */
interface Ring { name: string; group: number; r: number; s: number; offset: number; folded: number; small: number; order: number }
interface Piece { ring: Ring; frame: number[]; a: number; born: number; lift: number; v: number }

/** The places of the crown on the garden, in device pixels. */
export interface Crown {
  /** Where a spire stands, sideways, and how far it is to the next; the middle of the garden's first row. */
  x: number; period: number; y: number;
  /** Size of a unit of the garden's drawing. */
  u: number;
}
export interface Look {
  /** Centre and size of a unit, in device pixels. */
  x: number; y: number; k: number;
  open: number; core: number; flat: number;
  /** How far from the centre the screen reaches, in units. */
  far: number;
  light: number[];
  /** [strength, x, y, width, height] of the oven light behind the title. */
  glow: number[];
  /** Middle and half size of the words in the parchment, in device pixels. */
  words: number[];
  crown: Crown | null;
}

const REST = [-0.016, 0.024, -0.016, -0.03, 0.02]; // resting speeds of the three bands and the two groups of rings, in rad/s
const WEIGHT = [0.35, 0.8, 0.35, 0.6, 0.45]; // how readily the hand carries each of them
const WIND = [0.5, -0.9, 0.5, 0.7, -0.6]; // where they start from when the wheel first opens

const settle = (x: number) => { const k = clamp(x) - 1; return 1 + k * k * (2.2 * k + 1.2); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const sinc = (x: number) => (Math.abs(x) < 1e-4 ? 1 : Math.sin(x) / x);

const RINGS: Ring[] = [];
for (const [grow, order] of [[1, 0], [1.5, 0.42], [2.25, 0.72]]) {
  const far = grow > 1, ring = (name: string, group: number, r: number, s: number, offset: number, folded: number, small: number, at: number) => RINGS.push({ name, group, r: r * grow, s: s * grow, offset, folded: far ? OUTER - 40 : folded, small: far ? 0.5 : small, order: order + at });
  // From the back to the front
  ring('pin', 4, OUTER + 236, 0.95, 0, OUTER - 40, 0.5, 0.3);
  ring('pal', 4, OUTER + 205, 0.72, 0.5, OUTER - 60, 0.4, 0.24);
  ring('knot', 4, OUTER + 172, 1, 0, OUTER - 30, 0.4, 0.2);
  ring('teal', 4, OUTER + 148, 1.04, 0.5, OUTER + 8, 1, 0.1);
  ring('night', 3, OUTER + 60, 0.92, 0, OUTER + 24, 0.92, 0);
}
const BACK = [...RINGS].reverse().sort((a, b) => b.r - a.r);

export function createWheel(gl: GL, frames: Record<string, number[]>, pictures: { bands: TexImageSource; ground: TexImageSource; halkar: TexImageSource }) {
  const ground = program(gl, FULL, GROUND), heart = program(gl, FULL, HEART);
  const strip = pictureTexture(gl, pictures.bands, 'across'), field = pictureTexture(gl, pictures.ground, 'both'), fine = pictureTexture(gl, pictures.halkar, 'both');
  const none = gl.createVertexArray();
  const pieces: Piece[] = BACK.flatMap((ring) => Array.from({ length: COUNT }, (_, i) => {
    const a = ((i + ring.offset) / COUNT) * TAU;
    return { ring, frame: frames[ring.name], a, born: 0.35 + Math.min(1.1, (ring.r - RIM) * 0.0021) + 0.22 * Math.abs(Math.sin(a * 0.5 + 0.4)), lift: 0, v: 0 };
  }));
  const spin = [0, 0.4, 0, 0, 0], speed = [...REST];
  let slip = 0, held = false; // which place of the garden the crown is heading for
  let now: Look | null = null;

  /** Limits the next drawing to a part of the canvas, given from its top left corner. */
  const only = (x0: number, y0: number, x1: number, y1: number) => {
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = clamp(Math.floor(x0), 0, W), b = clamp(Math.floor(y0), 0, H), c = clamp(Math.ceil(x1), a, W), d = clamp(Math.ceil(y1), b, H);
    gl.scissor(a, H - d, c - a, d - b);
    return c > a && d > b;
  };
  const cover = (shader: ReturnType<typeof program>, look: Look, y: number) => {
    shader.use();
    gl.bindVertexArray(none);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(shader.at('R'), gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(shader.at('C'), look.x, y);
    gl.uniform2f(shader.at('P'), look.light[0], look.light[1]);
    gl.uniform1f(shader.at('K'), look.k);
  };

  return {
    compiled: () => ground.compiled() && heart.compiled(),
    check() { ground.check(); heart.check(); },
    pieces: pieces.length + COUNT * 2 + 1,
    /** A sweep of the hand around the centre carries the rings along. */
    push(turn: number) { for (let i = 0; i < 5; i++) speed[i] = clamp(speed[i] + turn * WEIGHT[i], -0.9, 0.9); },
    /** The whole wheel rolls on by an angle. */
    roll(angle: number) { for (let i = 0; i < 5; i++) spin[i] += angle; },
    /** A tap sends a ripple through the cartouches. */
    ripple(x: number, y: number) {
      if (!now) return;
      for (const p of pieces) { const a = p.a + spin[p.ring.group], r = mix(p.ring.folded, p.ring.r, now.open) * now.k, d = Math.hypot(now.x + Math.sin(a) * r - x, now.y - Math.cos(a) * r - y) / now.k; p.v += 5.5 * Math.exp(-d / 170); }
    },
    /** Draws the wheel, except for its front pieces, which it leaves in the batch. `t`: seconds since it began to open. */
    draw(look: Look, t: number, dt: number, batch: Batch) {
      now = look;
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, { x: cx, y: cy, k: K, open, flat, light, crown } = look;
      const wound = 1 - smooth(0, 1.9, t);
      const turn = spin.map((s, i) => { speed[i] += (REST[i] - speed[i]) * Math.min(1, dt * 1.3); spin[i] = s + speed[i] * dt; return spin[i] - wound * WIND[i]; });

      // The line and how it bends. It grows until the pieces stand as far apart as those of the garden, and then only straightens.
      const curve = Math.max(4e-7, (1 - flat) ** 2 / LINE), top = cy - LINE * K;
      const widest = crown ? crown.period / (STEP * LINE * K) : 1, stretch = flat > 0 ? ((curve * LINE) ** 4 + widest ** -4) ** -0.25 : 1;
      let shift = 0;
      if (crown && flat > 0) {
        const place = ((crown.x - cx) / crown.period) * STEP;
        if (!held || flat >= 1) slip = Math.round((turn[4] - place) / STEP);
        held = true;
        shift = (place + slip * STEP - turn[4]) * smooth(0, 0.62, flat);
      } else held = false;

      const spread = smooth(0.45, 1.75, t), reach = mix(OUTER + 6, Math.max(look.far + 40, OUTER + 200), open ** 1.15 * spread);
      const shade = 0.34 * (1 - smooth(0, 0.35, open)) * (1 - smooth(0, 0.3, flat)) * smooth(0.2, 1.2, t);
      cover(ground, look, cy);
      const size = Math.max(reach * 1.03, shade > 0.004 ? PETALS + 60 : 0) * K;
      if ((open > 0.004 || shade > 0.004) && only(cx - size, cy - size, cx + size, cy + size)) {
        gl.bindTexture(gl.TEXTURE_2D, field);
        gl.uniform1f(ground.at('A'), -turn[4]);
        gl.uniform1f(ground.at('G'), open > 0.004 ? reach : 0);
        gl.uniform1f(ground.at('S'), shade);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);

      for (const p of pieces) {
        const { ring } = p, small = ring.order > 0.15;
        if (t < p.born || (ring.r - 100 * ring.s > look.far + 60 && open > 0.98)) continue;
        // The outer rings fold in first, and come out last
        const out = clamp(open * 1.7 - ring.order * 0.7), o = out * out * (3 - 2 * out), crowning = ring.order < 0.4 && small && ring.name !== 'knot' ? flat : 0;
        if (small && o < 0.004 && crowning <= 0) continue;
        let n = mix(ring.folded, ring.r, o) - LINE, s = mix(ring.small, ring.s, o) * K, alpha = small ? smooth(0, 0.3, o) : 1;
        if (crowning && crown) {
          // Out of the sinking wheel rise the palmettes and spires of the garden
          const up = smooth(0.25, 1, flat), rest = ring.name === 'pal' ? BASE.pal : BASE.pin;
          n = mix(-60, (top - crown.y + rest.y * crown.u) / K, up);
          s = mix(0.4 * K, rest.s * crown.u, up);
          alpha = smooth(0.2, 0.36, flat);
        }
        let angle = p.a + turn[ring.group] + shift;
        angle -= TAU * Math.round(angle / TAU);
        const e = settle((t - p.born) / 0.85), along = angle * LINE * stretch, bend = along * curve;
        n = (n + LINE) * (0.9 + 0.1 * e) - LINE;
        const x = cx + (along * sinc(bend) + n * Math.sin(bend)) * K, y = top + (along * Math.sin(bend / 2) * sinc(bend / 2) - n * Math.cos(bend)) * K;
        const margin = 220 * s;
        if (x < -margin || x > W + margin || y < -margin || y > H + margin) continue;
        const d2 = ((x - light[0]) ** 2 + (y - light[1]) ** 2) / (K * K), near = 1 - flat;
        p.v += (Math.exp(-d2 / 9800) * near - p.lift) * dt * 70 - p.v * dt * 11;
        p.lift += p.v * dt;
        const breath = 1 + 0.012 * near * Math.sin(t * 1.1 + p.a * 5 + ring.group);
        batch.put(p.frame, x, y, s * e * breath * (1 + p.lift * 0.11 * near), bend + (1 - e) * 0.9, 1 + p.lift * 0.14 * near, clamp((t - p.born) * 5) * alpha);
      }
      batch.flush([cx, cy], K, light);

      const heartAlpha = 1 - smooth(0.02, 0.3, flat), low = heartAlpha > 0 ? top + (LINE * 2 + 60) / ((1 - flat) ** 2) * K : H;
      cover(heart, look, top);
      if (only(flat > 0 ? 0 : cx - (OUTER + 26) * K, top - (OUTER - LINE + 26) * K, flat > 0 ? W : cx + (OUTER + 26) * K, flat > 0 ? low : cy + (OUTER + 26) * K)) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, fine);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, strip);
        gl.uniform1i(heart.at('H'), 1);
        gl.uniform1f(heart.at('V'), curve);
        gl.uniform1f(heart.at('t'), t);
        gl.uniform1f(heart.at('T'), smooth(0.05, 1.5, t));
        gl.uniform1f(heart.at('G'), look.glow[0]);
        gl.uniform1f(heart.at('M'), look.core);
        gl.uniform1f(heart.at('N'), heartAlpha);
        gl.uniform4f(heart.at('Q'), look.glow[1], look.glow[2], look.glow[3], look.glow[4]);
        gl.uniform4f(heart.at('W'), look.words[0], look.words[1], look.words[2], look.words[3]);
        gl.uniform4f(heart.at('A'), -turn[0], -turn[1], -turn[2], 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);

      // Beads on the outer edge of the bands, and a rosette in the dark heart
      const beads = clamp((t - 1.1) * 2) * (1 - smooth(0, 0.3, flat));
      if (beads <= 0) return;
      for (let i = 0; i < COUNT; i++) {
        const a = (i + 0.5) * STEP + turn[3], r = (OUTER + 11) * K, x = cx + Math.sin(a) * r, y = cy - Math.cos(a) * r;
        if (x > -20 && x < W + 20 && y > -20 && y < H + 20) batch.put(frames.knot, x, y, K * 0.8, a, 1, beads);
      }
      if (look.core < 1) batch.put(frames.rosette, cx, cy, K * 2.5, turn[1] * 1.5, 1, beads * smooth(0.4, 0, look.core));
    },
    dispose() { for (const texture of [strip, field, fine]) gl.deleteTexture(texture); },
  };
}
export type Wheel = ReturnType<typeof createWheel>;
