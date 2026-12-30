// The hero's 3D calligraphy: the flat drawing in src/assets/hero/calligraphy.svg,
// raised off the page as cast relief. Letters near the pointer lift, lean towards it
// and turn to gold. Loaded on demand by HeroCalligraphy.tsx — never import it statically.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  Euler,
  FloatType,
  InstancedMesh,
  Matrix3,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  OctahedronGeometry,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShadowMaterial,
  ShapeUtils,
  Sphere,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type IUniform,
  type WebGLProgramParametersWithUniforms,
} from 'three';

export interface CalligraphyScene {
  /** Starts the wave that lifts the ink off the page. */
  reveal(): void;
  dispose(): void;
}

// World units: the drawing's viewBox (36 × 20) — keep in sync with the SVG.
const FRAME_W = 36;
const FRAME_H = 20;
const FOV = 35;

const PAPER = '#FFFCF6'; // a touch lighter than the page, to come out the same under warm light
const INK = '#8B6A54';
const GOLD = '#F3B95C';

// Relief profile, as a fraction of each word's size.
const HEIGHT = 0.115;
const BEVEL = 0.034;

const REACH = 5.8; // how far around the pointer letters respond
const CHUNK = 6; // the sheet is split into strips this wide so phones only build what they show
const WAVE_END = 60; // well past the far corner of the sheet
const TEX_W = 64;

type Ring = Vector2[];

interface Relief {
  position: number[];
  normal: number[];
  index: number[];
  accent: boolean;
  centre: Vector2;
}

interface Piece {
  x: number;
  y: number;
  accent: boolean;
  seed: number;
  lift: number;
  liftV: number;
  gold: number;
  tiltX: number;
  tiltY: number;
}

interface Placement {
  word: number;
  x: number;
  y: number;
  angle: number;
  size: number;
  firstPiece: number;
}

// ── Reading the drawing ───────────────────────────────────────────────────────

const signedArea = (r: Ring): number => ShapeUtils.area(r);

/** Paths only use `M x y l dx dy … z`. A ring that turns the other way is a hole. */
function parsePath(d: string): Ring[][] {
  const polygons: Ring[][] = [];
  let outerSign = 0;
  for (const sub of d.split('M').slice(1)) {
    const n = (sub.match(/-?[\d.]+/g) ?? []).map(Number);
    let x = n[0];
    let y = n[1];
    const ring: Ring = [new Vector2(x / 1000, -y / 1000)];
    for (let i = 2; i + 1 < n.length; i += 2) {
      x += n[i];
      y += n[i + 1];
      ring.push(new Vector2(x / 1000, -y / 1000));
    }
    const sign = Math.sign(signedArea(ring));
    if (!outerSign) outerSign = sign;
    if (sign === outerSign) polygons.push([ring]);
    else polygons[polygons.length - 1].push(ring);
  }
  // Outer rings anticlockwise, holes clockwise: the solid is then always on the left.
  for (const rings of polygons) {
    rings.forEach((r, i) => {
      if (signedArea(r) > 0 !== (i === 0)) r.reverse();
    });
  }
  return polygons;
}

// ── Relief ────────────────────────────────────────────────────────────────────

/** Every edge of a shape as ax, ay, dx, dy — flat, because strokeWidth reads it millions of times. */
function edgesOf(rings: Ring[]): Float64Array {
  const edges = new Float64Array(rings.reduce((n, r) => n + r.length, 0) * 4);
  let o = 0;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      edges[o++] = a.x;
      edges[o++] = a.y;
      edges[o++] = b.x - a.x;
      edges[o++] = b.y - a.y;
    }
  }
  return edges;
}

/** Distance from (px, py) along (dx, dy), straight across the stroke to its other side. */
function strokeWidth(px: number, py: number, dx: number, dy: number, edges: Float64Array): number {
  let best = Infinity;
  for (let o = 0; o < edges.length; o += 4) {
    const ex = edges[o + 2];
    const ey = edges[o + 3];
    const det = ex * dy - ey * dx;
    if (det < 1e-12 && det > -1e-12) continue;
    const wx = edges[o] - px;
    const wy = edges[o + 1] - py;
    const t = (ex * wy - ey * wx) / det;
    // t ≈ 0 is one of the two edges that meet at this very point.
    if (t < 1e-5 || t >= best) continue;
    const u = (dx * wy - dy * wx) / det;
    if (u >= 0 && u <= 1) best = t;
  }
  return best;
}

/** Raises an outline into a rounded relief. The rounding follows the pen's width, so
    broad strokes get a full shoulder and hairlines come to a ridge. */
function buildRelief(rings: Ring[], accent: boolean): Relief {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const caps: Ring[] = [];
  const capIndex: number[] = [];
  const edges = edgesOf(rings);

  for (const ring of rings) {
    const n = ring.length;
    const normals = ring.map((p, i) => {
      const before = ring[(i + n - 1) % n];
      const after = ring[(i + 1) % n];
      const a = new Vector2(p.y - before.y, before.x - p.x).normalize();
      const b = new Vector2(after.y - p.y, p.x - after.x).normalize();
      const sum = a.add(b);
      return sum.lengthSq() < 1e-8 ? b : sum.normalize();
    });
    const raw = ring.map((p, i) =>
      Math.min(BEVEL, 0.42 * strokeWidth(p.x, p.y, -normals[i].x, -normals[i].y, edges)),
    );
    const inset = raw.map((v, i) => Math.min(v, (raw[(i + n - 1) % n] + v + raw[(i + 1) % n]) / 3));

    const base = position.length / 3;
    const cap: Ring = [];
    ring.forEach((p, i) => {
      const m = normals[i];
      const d = inset[i];
      const row = (k: number, z: number, up: number) => {
        position.push(p.x - m.x * d * k, p.y - m.y * d * k, z);
        const flat = Math.sqrt(1 - up * up);
        normal.push(m.x * flat, m.y * flat, up);
      };
      row(0, 0, 0);
      row(0, HEIGHT - d, 0);
      row(0.3, HEIGHT - d * 0.3, 0.7);
      row(1, HEIGHT, 1);
      cap.push(new Vector2(p.x - m.x * d, p.y - m.y * d));
      capIndex.push(base + i * 4 + 3);
      const a = base + i * 4;
      const b = base + ((i + 1) % n) * 4;
      for (let r = 0; r < 3; r++) index.push(a + r, b + r, b + r + 1, a + r, b + r + 1, a + r + 1);
    });
    caps.push(cap);
  }

  for (const [a, b, c] of ShapeUtils.triangulateShape(caps[0], caps.slice(1))) {
    index.push(capIndex[a], capIndex[b], capIndex[c]);
  }

  const xs = rings[0].map((p) => p.x);
  const ys = rings[0].map((p) => p.y);
  const centre = new Vector2(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
  );
  return { position, normal, index, accent, centre };
}

/** The drawing, ready to be raised: one relief per stroke or dot, and where each word goes. */
export interface CalligraphySheet {
  words: Relief[][];
  uses: { word: number; x: number; y: number; deg: number; size: number }[];
}

/** Works in short slices so that a tap on "Entrer" is never kept waiting. */
export async function prepareSheet(svg: string): Promise<CalligraphySheet> {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const words: Relief[][] = [];
  let sliceStart = performance.now();
  for (const g of doc.querySelectorAll('defs > g')) {
    const reliefs: Relief[] = [];
    for (const path of g.querySelectorAll('path')) {
      for (const rings of parsePath(path.getAttribute('d') ?? '')) {
        reliefs.push(buildRelief(rings, path.classList.contains('d')));
      }
    }
    words.push(reliefs);
    if (performance.now() - sliceStart > 12) {
      await new Promise((resolve) => setTimeout(resolve));
      sliceStart = performance.now();
    }
  }
  const uses = Array.from(doc.querySelectorAll('use'), (u) => {
    const [x, y, deg, size] = (u.getAttribute('transform')?.match(/-?[\d.]+/g) ?? []).map(Number);
    return { word: Number(u.getAttribute('href')?.slice(2)), x, y, deg, size };
  });
  return { words, uses };
}

// ── Light ─────────────────────────────────────────────────────────────────────
// What the gold reflects: a warm room with two tall windows and a lamp. Written as math
// rather than an environment map, whose preparation alone froze the page for ~0.7 s.

const ROOM = /* glsl */ `
uniform mat3 uRoom;
const vec3 ROOM_TINT = vec3(.85, .775, .665);
float roomLamp(vec3 d, vec3 at, float size, float power, float blur) {
  // A rougher surface sees a wider, dimmer lamp.
  float k = 1. / (1. / size + blur);
  return power * (k + 1.) / (size + 1.) * pow(max(0., dot(d, normalize(at))), k);
}
vec3 roomReflection(vec3 d, float roughness) {
  float a = roughness * roughness;
  float blur = a * a / max(.02, 2. - 2. * a * a);
  return ROOM_TINT * (max(.3, .42 + .5 * d.y + .2 * d.z)
    + roomLamp(d, vec3(-.55, .7, .75), 26., 7., blur)
    + roomLamp(d, vec3(.75, .35, .7), 40., 5., blur)
    + roomLamp(d, vec3(.05, -.75, .7), 30., 1.6, blur));
}
vec3 roomAmbient(vec3 n) {
  return ROOM_TINT * (.42 + .33 * n.y + .13 * n.z
    + .52 * max(0., dot(n, normalize(vec3(-.55, .7, .75))))
    + .24 * max(0., dot(n, normalize(vec3(.75, .35, .7))))
    + .1 * max(0., dot(n, normalize(vec3(.05, -.75, .7)))));
}
`;

const ROOM_LIGHT = /* glsl */ `
vec3 roomNormal = uRoom * inverseTransformDirection(geometryNormal, viewMatrix);
vec3 roomRay = uRoom * inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
iblIrradiance += PI * roomAmbient(roomNormal);
radiance += roomReflection(roomRay, material.roughness);
`;

// ── Shader patches ────────────────────────────────────────────────────────────
// Every stroke and dot is a "piece" whose motion lives in one texel of uState:
// lift, gold, tilt x, tilt y. uMeta holds its fixed centre.

const VERTEX_HEAD = /* glsl */ `
attribute float aPiece;
uniform sampler2D uState;
uniform sampler2D uMeta;
uniform float uWave;
uniform vec4 uClear;
varying float vGold;
varying float vInk;
mat3 pieceTilt(vec2 t) {
  vec2 c = cos(t), s = sin(t);
  return mat3(c.y, 0., -s.y, s.x * s.y, c.x, s.x * c.y, c.x * s.y, -s.x, c.x * c.y);
}
`;

const VERTEX_PIECE = /* glsl */ `
ivec2 pieceAt = ivec2(int(aPiece) % ${TEX_W}, int(aPiece) / ${TEX_W});
vec4 pieceState = texelFetch(uState, pieceAt, 0);
vec2 pieceCentre = texelFetch(uMeta, pieceAt, 0).xy;
float ink = smoothstep(.72, 1.3, length((position.xy - uClear.xy) / uClear.zw));
float rise = smoothstep(0., 1., (uWave - length(pieceCentre)) / 6.);
float relief = max(.02, rise * mix(.2, 1., ink));
mat3 tilt = pieceTilt(pieceState.zw);
vGold = pieceState.y * mix(.3, 1., ink);
vInk = ink;
`;

const VERTEX_NORMAL = /* glsl */ `
vec3 objectNormal = tilt * normalize(vec3(normal.xy * relief, normal.z));
`;

const VERTEX_POSITION = /* glsl */ `
vec3 transformed = tilt * vec3(position.xy - pieceCentre, position.z * relief)
  + vec3(pieceCentre, pieceState.x * mix(.35, 1., ink));
`;

// ── Scene ─────────────────────────────────────────────────────────────────────

export async function createCalligraphyScene(
  section: HTMLElement,
  canvas: HTMLCanvasElement,
  content: HTMLElement,
  { words, uses }: CalligraphySheet,
  signal: AbortSignal,
): Promise<CalligraphyScene> {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;

  // ── Pieces ──
  const pieces: Piece[] = [];
  const placements: Placement[] = uses.map(({ word, x, y, deg, size }) => {
    const p: Placement = {
      word,
      x,
      y: -y,
      angle: (-deg * Math.PI) / 180,
      size: size * 1000,
      firstPiece: pieces.length,
    };
    const c = Math.cos(p.angle) * p.size;
    const s = Math.sin(p.angle) * p.size;
    for (const { centre, accent } of words[p.word]) {
      pieces.push({
        x: p.x + centre.x * c - centre.y * s,
        y: p.y + centre.x * s + centre.y * c,
        accent,
        seed: Math.random(),
        lift: 0,
        liftV: 0,
        gold: 0,
        tiltX: 0,
        tiltY: 0,
      });
    }
    return p;
  });

  const texH = Math.ceil(pieces.length / TEX_W);
  const dataTexture = () => new DataTexture(new Float32Array(TEX_W * texH * 4), TEX_W, texH, RGBAFormat, FloatType);
  const state = dataTexture();
  const meta = dataTexture();
  const stateData = state.image.data as Float32Array;
  const metaData = meta.image.data as Float32Array;
  pieces.forEach((p, i) => metaData.set([p.x, p.y, 0, 0], i * 4));
  meta.needsUpdate = true;

  // ── Renderer ──
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    // Without a real GPU this throws, and the hero keeps its flat drawing.
    failIfMajorPerformanceCaveat: true,
  });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  let pixelRatio = Math.min(window.devicePixelRatio, 2);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 5, 80);

  const sun = new DirectionalLight('#FFE9C9', 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 1;
  scene.add(sun, sun.target);

  const uniforms: Record<string, IUniform> = {
    uState: { value: state },
    uMeta: { value: meta },
    uWave: { value: 0 },
    uClear: { value: new Vector4(0, 0, 10, 6) },
    uPaper: { value: new Color(PAPER) },
    uInk: { value: new Color(INK) },
    uGold: { value: new Color(GOLD) },
    uRoom: { value: new Matrix3() },
  };

  const letters = new MeshStandardMaterial();
  letters.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <beginnormal_vertex>', VERTEX_PIECE + VERTEX_NORMAL)
      .replace('#include <begin_vertex>', VERTEX_POSITION);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uPaper, uInk, uGold;
        varying float vGold;
        varying float vInk;
        ${ROOM}`,
      )
      .replace('#include <lights_fragment_maps>', ROOM_LIGHT)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(mix(uPaper, uInk, vInk), uGold, vGold);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.6, .24, vGold);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vGold;');
  };
  const lettersDepth = new MeshDepthMaterial();
  lettersDepth.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', VERTEX_PIECE + VERTEX_POSITION);
  };

  // The page itself is the CSS background; this plane only catches the shadows.
  const paper = new Mesh(
    new PlaneGeometry(80, 60),
    new ShadowMaterial({ color: '#4A2A17', opacity: 0.34 }),
  );
  paper.receiveShadow = true;
  scene.add(paper);

  // ── Letters, built strip by strip ──
  const chunks = new Map<number, { mesh: Mesh; pieces: number[] }>();
  const buildChunk = (key: number) => {
    const position: number[] = [];
    const normal: number[] = [];
    const id: number[] = [];
    const index: number[] = [];
    const own: number[] = [];
    for (const p of placements) {
      if (Math.floor(p.x / CHUNK) !== key) continue;
      const c = Math.cos(p.angle);
      const s = Math.sin(p.angle);
      words[p.word].forEach((r, k) => {
        const base = position.length / 3;
        own.push(p.firstPiece + k);
        for (let i = 0; i < r.position.length; i += 3) {
          const x = r.position[i];
          const y = r.position[i + 1];
          position.push(p.x + (x * c - y * s) * p.size, p.y + (x * s + y * c) * p.size, r.position[i + 2] * p.size);
          const nx = r.normal[i];
          const ny = r.normal[i + 1];
          normal.push(nx * c - ny * s, nx * s + ny * c, r.normal[i + 2]);
          id.push(p.firstPiece + k);
        }
        for (const i of r.index) index.push(base + i);
      });
    }
    if (!index.length) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
    geometry.setAttribute('aPiece', new BufferAttribute(new Float32Array(id), 1));
    geometry.setIndex(index);
    geometry.boundingSphere = new Sphere(new Vector3((key + 0.5) * CHUNK, 0, 2), 18);
    const mesh = new Mesh(geometry, letters);
    mesh.customDepthMaterial = lettersDepth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    chunks.set(key, { mesh, pieces: own });
  };

  // ── Floating nuqta — the diamond dot that every Arabic letter is measured in ──
  const nuqtaCount = small ? 7 : 15;
  const nuqtaGold = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.2, flatShading: true });
  nuqtaGold.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uRoom = uniforms.uRoom;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${ROOM}`)
      .replace('#include <lights_fragment_maps>', ROOM_LIGHT);
  };
  const nuqta = new InstancedMesh(new OctahedronGeometry(0.34, 0), nuqtaGold, nuqtaCount);
  nuqta.castShadow = true;
  nuqta.frustumCulled = false;
  scene.add(nuqta);
  const nuqtaSeeds = Array.from({ length: nuqtaCount }, (_, i) => ({
    x: ((i * 0.618034 + 0.13) % 1) * 2 - 1,
    y: ((i * 0.754878 + 0.37) % 1) * 2 - 1,
    z: 1.6 + ((i * 0.5698) % 1) * 5,
    size: 0.55 + ((i * 0.381) % 1) * 0.75,
    phase: i * 1.7,
  }));
  const dummy = new Object3D();

  // ── Layout ──
  let halfW = FRAME_W / 2;
  let halfH = FRAME_H / 2;
  let distance = 30;
  const resize = () => {
    const w = section.clientWidth;
    const h = section.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    // Same framing as the SVG's object-fit: cover, so the two line up exactly.
    const unit = Math.max(w / FRAME_W, h / FRAME_H);
    halfW = w / unit / 2;
    halfH = h / unit / 2;
    distance = halfH / Math.tan((FOV * Math.PI) / 360);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // Behind the words the relief stays paper-coloured, like a blind emboss.
    const s = section.getBoundingClientRect();
    const c = content.getBoundingClientRect();
    (uniforms.uClear.value as Vector4).set(
      (c.left + c.width / 2 - s.left - w / 2) / unit,
      -(c.top + c.height / 2 - s.top - h / 2) / unit,
      (c.width / unit / 2) * 1.04 + 0.6,
      (c.height / unit / 2) * 1.04 + 0.6,
    );

    const view = sun.shadow.camera;
    view.left = -halfW - 3;
    view.right = halfW + 3;
    view.top = halfH + 3;
    view.bottom = -halfH - 3;
    view.near = 1;
    view.far = 60;
    view.updateProjectionMatrix();

    const last = Math.floor((halfW + CHUNK) / CHUNK);
    for (let key = -last - 1; key <= last; key++) if (!chunks.has(key)) buildChunk(key);
    for (const [key, { mesh }] of chunks) mesh.visible = key >= -last - 1 && key <= last;
  };

  // ── Interaction ──
  const pointer = new Vector2(); // where the visitor points, world units
  const focus = new Vector2(-9, 3); // the smoothed point letters react to
  const look = new Vector2();
  let lastMove = -Infinity;
  const ripples: { x: number; y: number; t: number }[] = [];
  const toWorld = (e: PointerEvent, out: Vector2) => {
    const r = section.getBoundingClientRect();
    out.set(((e.clientX - r.left) / r.width - 0.5) * 2 * halfW, -((e.clientY - r.top) / r.height - 0.5) * 2 * halfH);
  };
  const onMove = (e: PointerEvent) => {
    toWorld(e, pointer);
    lastMove = performance.now();
  };
  const onDown = (e: PointerEvent) => {
    onMove(e);
    ripples.push({ x: pointer.x, y: pointer.y, t: 0 });
    if (ripples.length > 4) ripples.shift();
  };

  // ── Frame ──
  const roomAngle = new Euler();
  const roomTurn = new Matrix4();
  let wave = 0;
  let revealed = false;
  let time = 0;
  const update = (dt: number) => {
    time += dt;
    if (revealed) wave = Math.min(WAVE_END, wave + dt * (5 + wave * 0.75));
    uniforms.uWave.value = wave;

    // Left alone, a slow light wanders over the sheet so the gold never dies.
    const idle = performance.now() - lastMove > 2600;
    const tx = idle ? Math.sin(time * 0.31) * halfW * 0.8 : pointer.x;
    const ty = idle ? Math.sin(time * 0.47 + 1) * halfH * 0.72 : pointer.y;
    const follow = 1 - Math.exp(-dt * (idle ? 0.9 : 7));
    focus.x += (tx - focus.x) * follow;
    focus.y += (ty - focus.y) * follow;
    look.x += (focus.x / halfW - look.x) * (1 - Math.exp(-dt * 2.4));
    look.y += (focus.y / halfH - look.y) * (1 - Math.exp(-dt * 2.4));

    const scroll = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / section.clientHeight));
    const drift = Math.min(1, halfW / 9);
    camera.position.set(look.x * 3.4 * drift, look.y * 2.2, distance - scroll * 5);
    camera.lookAt(look.x * 0.35 * drift, look.y * 0.25, 0);
    sun.position.set(-9 + look.x * 9, 12 + look.y * 5, 17);
    roomTurn.makeRotationFromEuler(roomAngle.set(look.y * 0.35, -look.x * 0.6, 0));
    (uniforms.uRoom.value as Matrix3).setFromMatrix4(roomTurn);

    for (const r of ripples) r.t += dt;
    const goldIn = 1 - Math.exp(-dt * 9);
    const goldOut = 1 - Math.exp(-dt * 1.1);
    const lean = 1 - Math.exp(-dt * 6);
    for (const { mesh, pieces: own } of chunks.values()) {
      if (!mesh.visible) continue;
      for (const i of own) {
        const p = pieces[i];
        const dx = focus.x - p.x;
        const dy = focus.y - p.y;
        const d = Math.hypot(dx, dy);
        const near = d < REACH ? (1 - (d / REACH) ** 2) ** 2 : 0;
        let lift = near * 1.5;
        let gold = near * 1.9;
        for (const r of ripples) {
          const ring = Math.hypot(r.x - p.x, r.y - p.y) - r.t * 13;
          const crest = Math.exp(-ring * ring * 0.35) * Math.max(0, 1 - r.t / 2.2);
          lift += crest * 1.7;
          gold += crest * 1.2;
        }
        // The first wave passes as a flash of gold.
        const front = wave - Math.hypot(p.x, p.y) - 3.2;
        if (front > -3 && front < 5) {
          const crest = Math.exp(-front * front * 0.3);
          lift += crest * 1.1;
          gold += crest;
        }
        if (p.accent) gold += wave > Math.hypot(p.x, p.y) + 3 ? 0.92 : 0;
        lift += scroll * scroll * (2 + p.seed * 9);
        gold = Math.min(1, gold);

        p.liftV += ((lift - p.lift) * 60 - p.liftV * 11) * dt;
        p.lift += p.liftV * dt;
        p.gold += (gold - p.gold) * (gold > p.gold ? goldIn : goldOut);
        const k = d > 0.001 ? (near * 0.42) / d : 0;
        const spin = scroll * (p.seed - 0.5) * 1.6;
        p.tiltX += (-dy * k + spin - p.tiltX) * lean;
        p.tiltY += (dx * k - spin - p.tiltY) * lean;
        stateData[i * 4] = Math.max(0, p.lift);
        stateData[i * 4 + 1] = p.gold;
        stateData[i * 4 + 2] = p.tiltX;
        stateData[i * 4 + 3] = p.tiltY;
      }
    }
    state.needsUpdate = true;

    const bloom = Math.min(1, wave / 24);
    nuqtaSeeds.forEach((n, i) => {
      // Kept to the margins, out of the way of the words.
      const side = Math.sign(n.x) * (0.62 + Math.abs(n.x) * 0.36);
      dummy.position.set(
        (halfW > 9 ? side : n.x * 0.95) * halfW + Math.sin(time * 0.24 + n.phase) * 0.7,
        (halfW > 9 ? n.y : Math.sign(n.y) * (0.6 + Math.abs(n.y) * 0.35)) * halfH + Math.cos(time * 0.19 + n.phase) * 0.8 + scroll * n.z * 2,
        n.z * bloom,
      );
      dummy.rotation.set(time * 0.22 + n.phase, time * 0.3 + n.phase * 2, 0);
      dummy.scale.set(n.size * bloom, n.size * bloom, n.size * bloom * 0.62);
      dummy.updateMatrix();
      nuqta.setMatrixAt(i, dummy.matrix);
    });
    nuqta.instanceMatrix.needsUpdate = true;
  };

  let frame = 0;
  let before = 0;
  let onScreen = true;
  let slow = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const ms = now - before;
    before = now;
    update(Math.min(ms, 50) / 1000);
    renderer.render(scene, camera);
    // Trade sharpness for smoothness on devices that can't keep up.
    slow = ms > 24 && ms < 200 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 24 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio * 0.75);
      slow = 0;
      resize();
    }
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const wake = () => {
    const run = revealed && !still && onScreen && document.visibilityState === 'visible';
    if (run && !frame) {
      before = performance.now();
      frame = requestAnimationFrame(loop);
    } else if (!run) stop();
  };
  const drawStill = () => {
    // Reduced motion: the finished relief, lit but motionless.
    wave = WAVE_END;
    focus.set(-halfW * 0.6, halfH * 0.45);
    pointer.copy(focus);
    lastMove = Infinity;
    for (let i = 0; i < 60; i++) update(1 / 30);
    renderer.render(scene, camera);
  };

  const sizes = new ResizeObserver(() => {
    resize();
    if (still && revealed) drawStill();
  });
  const views = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    wake();
  });
  resize();
  update(0);
  await renderer.compileAsync(scene, camera); // in the driver's own threads: the page stays responsive
  if (!signal.aborted) renderer.render(scene, camera); // uploads everything while the intro hides the cost
  sizes.observe(section);
  sizes.observe(content);
  views.observe(section);
  document.addEventListener('visibilitychange', wake);
  if (!still) {
    window.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerdown', onDown, { passive: true });
  }

  return {
    reveal() {
      if (revealed) return;
      revealed = true;
      if (still) drawStill();
      else wake();
    },
    dispose() {
      stop();
      sizes.disconnect();
      views.disconnect();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerdown', onDown);
      for (const { mesh } of chunks.values()) mesh.geometry.dispose();
      for (const m of [paper, nuqta]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      nuqta.dispose();
      letters.dispose();
      lettersDepth.dispose();
      state.dispose();
      meta.dispose();
      renderer.dispose();
    },
  };
}
