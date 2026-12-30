// Small WebGL2 helpers shared by the hero's drawing and the Eid table.
export type GL = WebGL2RenderingContext;

export interface Program { use(): void; compiled(): boolean; check(): void; at(name: string): WebGLUniformLocation | null }

/** Compiles without waiting for the driver: call `check()` once everything else is ready. */
export function program(gl: GL, vert: string, frag: string): Program {
  const p = gl.createProgram();
  const shaders = ([[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const).map(([type, source]) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  const known = new Map<string, WebGLUniformLocation | null>();
  const background = gl.getExtension('KHR_parallel_shader_compile');
  return {
    use: () => gl.useProgram(p),
    compiled: () => !background || Boolean(gl.getProgramParameter(p, background.COMPLETION_STATUS_KHR)),
    check() {
      if (gl.getProgramParameter(p, gl.LINK_STATUS) || gl.isContextLost()) return;
      throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n') || gl.getProgramInfoLog(p) || 'link failed');
    },
    at(name) {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
      return known.get(name)!;
    },
  };
}

/** A mipmapped texture from an already decoded picture. It can repeat sideways only, or both ways. */
export function pictureTexture(gl: GL, image: TexImageSource, repeat?: 'across' | 'both'): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat === 'both' ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  return texture;
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export const NOISE = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return s;}`;

/** Gold answers the light: a sheen crosses the drawing like light on a turned dish. */
export const GILD = `
vec3 gild(vec3 c,vec2 q,vec2 light,float grain){
  float g=smoothstep(.20,.36,c.r-c.b)*smoothstep(.30,.20,c.r-c.g)*smoothstep(.35,.6,c.r);
  float a=max(abs(dot(normalize(q+1e-4),normalize(light+vec2(1e-4,2e-4)))),1e-5);
  float sheen=pow(a,14.)*.8+pow(a,3.)*.10,spark=smoothstep(.80,1.,grain)*(.3+sheen*1.5);
  return c*(1.+g*(sheen*.42+spark*.30))+g*vec3(1.,.90,.66)*(sheen*.15+spark*.12);
}`;

/** Many pieces of one picture, drawn in a single call. */
export function spriteBatch(gl: GL, atlas: WebGLTexture, size: number[], capacity: number) {
  const vert = `#version 300 es
layout(location=0) in vec4 M;layout(location=1) in vec4 F;layout(location=2) in vec4 S;layout(location=3) in vec4 E;
uniform vec2 R,Z;out vec2 uv,q,wp;out vec2 e;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1),l=c*S.xy-S.zw,k=vec2(l.x,l.y*E.z);
  vec2 p=M.xy+vec2(k.x*M.z-k.y*M.w,k.x*M.w+k.y*M.z);
  uv=(F.xy+c*S.xy)/Z;q=l;wp=p;e=E.xy;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);
}`;
  const frag = `#version 300 es
precision highp float;
uniform sampler2D A;uniform vec2 C,P;uniform float K;in vec2 uv,q,wp;in vec2 e;out vec4 O;
${NOISE}${GILD}
void main(){
  vec4 c=texture(A,uv,-.35);if(c.a<.004)discard;
  vec3 k=gild(c.rgb/c.a,(wp-C)/K,(P-C)/K,vn(q*1.4+3.))*e.x;
  O=vec4(k,1.)*c.a*e.y;
}`;
  const shader = program(gl, vert, frag);
  const data = new Float32Array(capacity * 16);
  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
  let n = 0;
  return {
    compiled: shader.compiled,
    check: shader.check,
    /** `frame` is [x, y, width, height, anchorX, anchorY] in the atlas; `flat` squeezes it vertically (a wing, a turning petal). */
    put(frame: number[], x: number, y: number, scale: number, angle: number, light = 1, alpha = 1, flat = 1) {
      if (n >= capacity) return;
      const o = n++ * 16;
      data[o] = x; data[o + 1] = y; data[o + 2] = Math.cos(angle) * scale; data[o + 3] = Math.sin(angle) * scale;
      data[o + 4] = frame[0]; data[o + 5] = frame[1];
      data[o + 8] = frame[2]; data[o + 9] = frame[3]; data[o + 10] = frame[4]; data[o + 11] = frame[5];
      data[o + 12] = light; data[o + 13] = alpha; data[o + 14] = flat;
    },
    flush(center: number[], scale: number, light: number[]) {
      if (!n) return;
      shader.use();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 16);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.uniform2f(shader.at('R'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(shader.at('Z'), size[0], size[1]);
      gl.uniform2f(shader.at('C'), center[0], center[1]);
      gl.uniform2f(shader.at('P'), light[0], light[1]);
      gl.uniform1f(shader.at('K'), scale);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
      n = 0;
    },
  };
}
export type Batch = ReturnType<typeof spriteBatch>;
