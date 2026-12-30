// The brushes of the dome: a field that wells up like water, thin gilded lines, and the page under it all.
import { type GL, NOISE, program } from '../gl';

const FULL = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** The field is drawn this many times smaller than the page. */
const COARSE = 4;
/** Strength of the field at the water's edge. */
const EDGE = 0.9;

/**
 * The blue ground. Every piece of garland adds a soft spot to a small picture; where enough of them
 * come together there is water. So it parts, runs and flows together again by itself.
 */
export function createWater(gl: GL, capacity: number) {
  const spot = program(gl, `#version 300 es
layout(location=0) in vec4 M;uniform vec2 R;out vec2 q;out float w;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;w=M.w;vec2 p=M.xy+c*M.z;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}`,
  `#version 300 es
precision mediump float;in vec2 q;in float w;out vec4 O;
void main(){float k=1.-dot(q,q);if(k<=0.)discard;O=vec4(k*k*w,0,0,1);}`);

  const page = program(gl, FULL, `#version 300 es
precision highp float;
uniform sampler2D F;uniform vec2 R,C,P;uniform float K,A,t,S,Y;uniform vec4 M,N;uniform vec2 U,V;uniform vec3 X;out vec4 O;
const float PI=3.14159265;
${NOISE}
// Smooth reading of the small picture, with its slope
vec4 cubic(float v){vec4 n=vec4(1.,2.,3.,4.)-v,s=n*n*n;float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x;return vec4(x,y,z,6.-x-y-z)/6.;}
float field(vec2 p){
  vec2 z=vec2(textureSize(F,0)),u=p*z-.5,f=fract(u);u-=f;vec4 x=cubic(f.x),y=cubic(f.y);
  vec4 c=u.xxyy+vec2(-.5,1.5).xyxy,s=vec4(x.xz+x.yw,y.xz+y.yw),o=(c+vec4(x.yw,y.yw)/s)/z.xxyy;
  float i=s.x/(s.x+s.y),j=s.z/(s.z+s.w);
  return mix(mix(texture(F,o.yw).r,texture(F,o.xw).r,i),mix(texture(F,o.yz).r,texture(F,o.xz).r,i),j);
}
// A ring of petals with pointed tips, open in the middle
float petals(vec2 q,float r0,float r1,float n,float turn){
  float r=length(q),a=atan(q.x,-q.y)+turn,f=abs(fract(a*n/(2.*PI))-.5)*2.;
  float tip=r1*(1.-.17*pow(max(f,1e-5),1.3)-.05*smoothstep(.7,1.,f));
  return min(tip-r,r-r0);
}
// Edge of a line, never sharper than a drawn pixel: thin lines stay whole when the picture gets coarser
float past(float a,float x){float e=max(.4*S,.65);return smoothstep(a*S-e,a*S+e,x);}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),q=(fc-C)/K;float r=length(q);
  // The star that the dome leaves open: sixteen notches at U.x, sixteen points at U.y
  float s=PI/16.,th=mod(atan(q.x,-q.y)-A+s,2.*s)-s;vec2 p=vec2(abs(sin(th))*r,cos(th)*r),a=vec2(0,U.x),b=vec2(sin(s),cos(s))*U.y,e=normalize(b-a);
  float star=((p.x-a.x)*e.y-(p.y-a.y)*e.x)*K;
  if(star<-3.){O=vec4(.29,.165,.07,1.);return;}
  vec3 paper=vec3(1.,.992,.968);
  float grain=vn(fc*.9/S)-.5,cloud=vn((fc+vec2(0.,Y))*.011/S);
  vec3 c=paper*(1.-.012*cloud+grain*.008);
  vec2 g=fc/R;g.y=1.-g.y;vec2 h=vec2(1.5)/R;
  float f=field(g);
  float d=1e3;
  if(f>.02){vec2 v=vec2(field(g+vec2(h.x,0))-field(g-vec2(h.x,0)),field(g+vec2(0,h.y))-field(g-vec2(0,h.y)))/3.;d=(f-${EDGE})/max(length(v),.0035);}else d=-1e3;
  if(M.w>0.){vec2 z=fc-M.xy;float m=petals(z,M.z,N.x,N.y,N.z);m=min(m,(X.z-abs(atan(z.x,-z.y)))*length(z));d=max(min(d,60.*S),m);d=min(d,length(fc-M.xy)-M.z+(1.-X.y)*500.*S);
    if(V.x+V.y>0.)for(int i=0;i<2;i++){vec2 o=(fc-M.xy)-V*(i==0?1.:-1.);d=max(d,petals(o,-1e3,N.w,8.,-N.z*1.7));}}
  float k=clamp(d+.5,0.,1.);
  // The page lies a little lower than what flows over it
  c*=1.-.20*smoothstep(-13.*S,0.,d)*(1.-k);
  if(k>0.){
    float deep=smoothstep(0.,26.*S,d);
    vec3 w=mix(vec3(.105,.305,.375),vec3(.062,.212,.282),deep);
    w*=1.+(cloud-.5)*.30+grain*.07;
    w+=vec3(.05,.10,.12)*exp(-dot(fc-P,fc-P)/(S*S*22000.));
    // Ink, gold, ink along the bank
    vec3 gold=vec3(.86,.68,.33)*(.86+.30*vn(fc*.35/S)+.25*exp(-dot(fc-P,fc-P)/(S*S*30000.)));
    const vec3 ink=vec3(.17,.12,.07);
    float i=smoothstep(0.,1.2,d);w=mix(ink,w,past(5.,d));w=mix(w,gold,past(1.4,d)*(1.-past(4.2,d)));w=mix(ink,w,past(.85,d));
    w=mix(w,vec3(.42,.66,.72),.5*smoothstep(1.1*S,0.,abs(d-9.*S)));
    // The two circles of the medallion are parted by a gilded line, and the outer one is lighter
    if(X.y>0.&&abs(atan(fc.x-M.x,M.y-fc.y))<X.z){float l=length(fc-M.xy)-X.x;if(l<N.x){w=mix(w,w*vec3(1.35,1.32,1.24)+.012,smoothstep(-1.,1.,l)*X.y);w=mix(w,ink,(1.-past(2.2,abs(l)))*X.y);w=mix(w,gold,(1.-past(1.15,abs(l)))*X.y);}}
    c=mix(c,w,k*max(i,.0));
  }
  // Shade of the vault on what lies in its opening
  c*=1.-.46*exp(-max(star,0.)/(15.*S));
  O=vec4(c,1.);
}`);

  const data = new Float32Array(capacity * 4);
  const vao = gl.createVertexArray(), none = gl.createVertexArray();
  const buffer = gl.createBuffer(), target = gl.createFramebuffer(), picture = gl.createTexture();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.bindVertexArray(null);
  let n = 0, w = 0, h = 0;

  return {
    compiled: () => spot.compiled() && page.compiled(),
    check() { spot.check(); page.check(); },
    resize(width: number, height: number) {
      w = Math.max(2, Math.ceil(width / COARSE));
      h = Math.max(2, Math.ceil(height / COARSE));
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('cannot draw into a half-float picture');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    put(x: number, y: number, radius: number, strength: number) {
      if (n >= capacity) return;
      const o = n++ * 4;
      data[o] = x; data[o + 1] = y; data[o + 2] = radius; data[o + 3] = strength;
    },
    /** Pours what was put, and paints the whole page with it. */
    draw(v: { t: number; unit: number; scroll: number; light: number[]; dome: { x: number; y: number; k: number; turn: number; notch: number; point: number }; medal: { x: number; y: number; hole: number; rim: number; petals: number; turn: number; on: boolean; side: number[]; sideRim: number; parting: number; bloom: number; front: number } }) {
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (n) {
        spot.use();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 4);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform2f(spot.at('R'), W, H);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        n = 0;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND);
      page.use();
      gl.bindVertexArray(none);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      const { dome, medal } = v;
      gl.uniform2f(page.at('R'), W, H);
      gl.uniform2f(page.at('C'), dome.x, dome.y);
      gl.uniform2f(page.at('P'), v.light[0], v.light[1]);
      gl.uniform1f(page.at('K'), dome.k);
      gl.uniform1f(page.at('A'), dome.turn);
      gl.uniform1f(page.at('t'), v.t);
      gl.uniform1f(page.at('S'), v.unit);
      gl.uniform1f(page.at('Y'), v.scroll);
      gl.uniform2f(page.at('U'), dome.notch, dome.point);
      gl.uniform4f(page.at('M'), medal.x, medal.y, medal.hole, medal.on ? 1 : 0);
      gl.uniform4f(page.at('N'), medal.rim, medal.petals, medal.turn, medal.sideRim);
      gl.uniform2f(page.at('V'), medal.side[0], medal.side[1]);
      gl.uniform3f(page.at('X'), medal.parting, medal.bloom, medal.front);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Many short lines with round ends; two passes give each stem its ink edge and its gold. */
export function createLines(gl: GL, capacity: number) {
  const line = program(gl, `#version 300 es
layout(location=0) in vec4 M;layout(location=1) in vec2 E;uniform vec2 R;uniform float B;out vec2 q;out float l,h,a;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,d=M.zw-M.xy;float len=length(d);vec2 u=len>1e-3?d/len:vec2(1,0);
  h=E.x*.5+B;l=len*.5;a=E.y;float o=h+1.;q=vec2(c.x*(l+o),c.y*o);
  vec2 p=(M.xy+M.zw)*.5+u*q.x+vec2(-u.y,u.x)*q.y;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);
}`, `#version 300 es
precision highp float;in vec2 q;in float l,h,a;uniform vec4 T;out vec4 O;
void main(){float d=length(vec2(max(abs(q.x)-l,0.),q.y));float k=clamp(h-d+.5,0.,1.)*a*T.a;if(k<=0.)discard;O=vec4(T.rgb*(1.+.22*clamp(-q.y/h,-1.,1.)),1.)*k;}`);
  const data = new Float32Array(capacity * 6);
  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);
  let n = 0;
  return {
    compiled: line.compiled,
    check: line.check,
    put(x0: number, y0: number, x1: number, y1: number, width: number, alpha: number) {
      if (n >= capacity) return;
      const o = n++ * 6;
      data[o] = x0; data[o + 1] = y0; data[o + 2] = x1; data[o + 3] = y1; data[o + 4] = width; data[o + 5] = alpha;
    },
    /** Each coat is [extra width, red, green, blue, opacity]. */
    flush(...coats: number[][]) {
      if (!n) return;
      line.use();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 6);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(line.at('R'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      for (const [more, r, g, b, a] of coats) {
        gl.uniform1f(line.at('B'), more);
        gl.uniform4f(line.at('T'), r, g, b, a);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
      gl.bindVertexArray(null);
      n = 0;
    },
  };
}
