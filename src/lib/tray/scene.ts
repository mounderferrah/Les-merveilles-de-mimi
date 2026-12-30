// The Eid table: the lantern photo with a living flame, and on its table a bronze tray of
// gâteaux in 3D, two glasses of mint tea and a garland of lights.
//
// Lengths on the table are in units of about one small gâteau's radius: x to the right,
// y up, z towards the viewer, with the middle of the tray at 0.
import { clamp, type GL, NOISE, pictureTexture, program, type Program, smooth } from '../gl';
import { type Layout, ROOM } from './layout';
import { glass, type Model, MODELS, type Piece, scattered, stand, tea, TRAY, tray } from './models';

const VIEW = 0.335; // how steeply we look down on the table, in radians
const FAR = 46; // distance of the viewer
const LIGHT = [-0.56, 0.72, 0.41].map((v, _, a) => v / Math.hypot(...a)); // the window
const SHADOW = 1024, REACH = 9.6;

// ── What is on the tray ───────────────────────────────────────────────────────
interface Place { piece: Piece; x: number; y: number; z: number; turn: number; size: number }
const AROUND: Piece[] = ['pistachios', 'tcherek-msaker', 'mchawek-amande', 'coque-pistaches', 'nougatine-pignons', 'framboisier', 'samsa', 'mchakla', 'bracelets-pistaches', 'mchawek-amande', 'makroud-lawz', 'pistachios', 'nougatine-pignons', 'framboisier'];
const TURN: Partial<Record<Piece, number>> = { 'coque-pistaches': 0.9, 'bracelets-pistaches': 1.4, 'makroud-lawz': 1.3, 'tcherek-msaker': 0.4 };
export const PLACES: Place[] = [
  ...AROUND.map((piece, i): Place => { const a = (i / AROUND.length) * Math.PI * 2; return { piece, x: Math.sin(a) * 6.12, y: TRAY.floor, z: Math.cos(a) * 6.12, turn: a + (TURN[piece] ?? 0), size: 1.14 }; }),
  ...Array.from({ length: 6 }, (_, i): Place => { const a = (i / 6) * Math.PI * 2; return { piece: 'baklawa', x: Math.sin(a) * 1.66, y: TRAY.top + 0.02, z: Math.cos(a) * 1.66, turn: a - Math.PI / 2, size: 1.13 }; }),
  { piece: 'mchawek-amande', x: 0, y: TRAY.top + 0.7, z: 0, turn: 0, size: 0.98 },
];

// They come one after the other: when the first starts, how far the starts are spread, how long each takes
const ARRIVE = 0.16, EACH = 0.52, LAND = 0.32;

// ── Shaders ───────────────────────────────────────────────────────────────────
const HEAD = `#version 300 es
precision highp float;`;
const v3 = (v: number[]) => `vec3(${v.map((x) => x.toFixed(4)).join(',')})`;
const CAMERA = `
uniform vec2 uSize;uniform vec3 uTray;
const float D=${FAR.toFixed(1)},CE=${Math.cos(VIEW).toFixed(5)},SE=${Math.sin(VIEW).toFixed(5)};
vec4 project(vec3 w){
  float d=D-(w.y*SE+w.z*CE);vec2 s=uTray.xy+vec2(w.x,-(w.y*CE-w.z*SE))*uTray.z*D/d;
  return vec4((s.x/uSize.x*2.-1.)*d,(1.-s.y/uSize.y*2.)*d,(d*${((FAR + 30 + FAR - 30) / 60).toFixed(4)}-${((2 * (FAR + 30) * (FAR - 30)) / 60).toFixed(4)}),d);
}`;
const PLACED = `
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec2 aS;
layout(location=4) in vec4 iAt;layout(location=5) in vec4 iTurn;
vec3 turned(vec3 v){return vec3(v.x*iTurn.x+v.z*iTurn.y,v.y,v.z*iTurn.x-v.x*iTurn.y);}`;

/** The room as shiny things see it: pale walls, a tall window on the left, the candle on the right. */
const LIGHTING = `
uniform vec3 uCandle;uniform float uFire;
const vec3 L=${v3(LIGHT)};
const vec3 EYE=vec3(0.,D*SE,D*CE);
vec3 around(vec3 d,float r){
  float s=.05+r*.85;
  vec3 c=mix(vec3(.50,.36,.21),vec3(.80,.64,.43),smoothstep(-.25-s,.25+s,d.y));
  c=mix(c,vec3(.13,.075,.035),smoothstep(.15-s*.5,.75+s*.5,d.z)*smoothstep(.95+s,.25,abs(d.y-.15))*.72);
  c+=vec3(1.,.90,.74)*.75*smoothstep(.62-s*.6,1.05+s*.3,d.y);
  vec2 q=d.zy/max(-d.x,.06)-vec2(.32,.62);
  float pane=smoothstep(.42+s,.42-s,abs(q.x))*smoothstep(.50+s,.50-s,abs(q.y))*(1.-smoothstep(.05,.0,abs(q.x))*(1.-r)*.8);
  c+=vec3(1.,.93,.80)*4.4*pane*smoothstep(-.02,-.25,d.x)/(1.+s*s*9.);
  return c;
}
vec3 fill(vec3 n){return mix(vec3(.31,.205,.105),vec3(.62,.505,.355),n.y*.5+.5)+vec3(.21,.17,.115)*max(0.,.45-n.x*.6+n.z*.25);}
/** The candle: how much of its light arrives, and its glint. */
vec3 candle(vec3 w,vec3 n,vec3 r,float rough,out vec3 glint){
  vec3 to=uCandle-w;float far=dot(to,to);to*=inversesqrt(far);
  float e=uFire*46./(far+40.),k=.018+rough*rough*.5;
  glint=vec3(1.,.55,.20)*e*exp((dot(r,to)-1.)/k)*.22/k*.55;
  return vec3(1.,.52,.19)*e*max(0.,(dot(n,to)+.3)/1.3);
}
uniform highp sampler2DShadow uShade;uniform mat3 uSun;
float shade(vec3 w,vec3 n){
  vec3 p=uSun*(w+n*.09)/${REACH.toFixed(2)}*.5+.5;p.z-=.0022;
  float s=0.;const float o=1.25/${SHADOW}.;
  for(int i=0;i<9;i++)s+=texture(uShade,vec3(p.xy+vec2(i%3-1,i/3-1)*o,p.z));
  return s/9.;
}
vec3 print(vec3 c){
  float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;
  float p=max(c.r,max(c.g,c.b));if(p>.76){float q=1.-.0576/(p+.24-.76);c*=q/p;c=mix(c,vec3(q),1.-1./(.15*(p-q)+1.));}
  return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(.41666))-.055,step(.0031308,c));
}`;
const GRAIN = `
float gr( vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0,57,113,170)+dot(i,vec3(1,57,113));vec4 u=fract(sin(a)*43758.5453),v=fract(sin(a+1.)*43758.5453);vec4 m=mix(u,v,f.x);vec2 n=mix(m.xz,m.yw,f.y);return mix(n.x,n.y,f.z);}`;

const PASTRY_V = `${HEAD}${PLACED}${CAMERA}
out vec3 vW,vN,vC,vO;out vec2 vS;out float vUp;
void main(){vW=turned(aP)*iAt.w+iAt.xyz;vN=turned(aN);vC=aC*iTurn.z;vS=aS;vO=aP;vUp=aP.y;gl_Position=project(vW);}`;
const PASTRY_F = `${HEAD}
in vec3 vW,vN,vC,vO;in vec2 vS;in float vUp;out vec4 O;uniform sampler2D uPhoto;uniform vec3 uAt;uniform float uPage;
const float D=${FAR.toFixed(1)},CE=${Math.cos(VIEW).toFixed(5)},SE=${Math.sin(VIEW).toFixed(5)};
${LIGHTING}${GRAIN}
void main(){
  vec3 V=normalize(EYE-vW),n=normalize(vN);if(dot(n,V)<0.)n=-n;
  float g=max(vS.y,0.);
  if(g>.02){
    float h=gr(vO*17.)*.6+gr(vO*39.)*.4;vec3 dx=dFdx(vW),dy=dFdy(vW),a=cross(dy,n),b=cross(n,dx);float det=dot(dx,a);
    n=normalize(abs(det)*n-sign(det)*(dFdx(h)*a+dFdy(h)*b)*g*.014);
  }
  float rough=vS.x,sun=dot(n,L),lit=shade(vW,n),nv=clamp(dot(n,V),1e-5,.99999),open=mix(.42,1.,smoothstep(-.1,.75,vUp+n.y*.35));
  vec3 r=reflect(-V,n),glint,fire=candle(vW,n,r,rough,glint);
  // Paste and sugar let some light in: the edge between light and shade is soft and warm
  float d=max(0.,sun)*lit,soft=max(0.,(sun+.35)/1.35)*mix(.35,1.,lit);
  vec3 light=fill(n)*open+vec3(1.,.875,.68)*(d*1.12+soft*.22)+vec3(.30,.13,.04)*(soft-d)*.5+fire;
  vec3 c=vC*light;
  if(vS.y<0.){
    // Tea is clear: the room shows through it, mirrored as in any round glass, and golden where it is thin
    vec2 q=(vec2(gl_FragCoord.x,uPage-gl_FragCoord.y)-uAt.xy)/uAt.z+vec2(-n.x*150.,-18.);
    float thick=.30+1.5*pow(nv,1.3);vec3 room=pow(max(texture(uPhoto,q/vec2(${ROOM.width}.,${ROOM.height}.),2.5).rgb,1e-5),vec3(2.2));
    c=(room*1.25+vec3(.9,.5,.2)*uFire*.10*smoothstep(.0,1.,n.x))*exp(-vec3(.20,.72,2.3)*thick)*mix(1.,vC.r/.4,.5)+vec3(.30,.13,.03)*max(0.,sun)*.3;
  }
  float f=mix(.085,.04,smoothstep(.1,.3,rough))+.75*pow(1.-nv,5.)*(1.-rough);
  c+=(around(r,rough)*open*mix(.6,1.,lit)+glint)*f*(1.-rough*.55);
  vec3 h=normalize(L+V);float a2=rough*rough;a2*=a2;float nh=max(dot(n,h),0.),q=nh*nh*(a2-1.)+1.;
  c+=vec3(1.,.92,.78)*lit*max(0.,sun)*min(6.,a2/(q*q*12.))*.10;
  O=vec4(print(c),1.);
}`;

const BRONZE_V = `${HEAD}${PLACED}${CAMERA}
out vec3 vW,vN,vO;
void main(){vW=turned(aP)*iAt.w+iAt.xyz;vN=turned(aN);vO=aP;gl_Position=project(vW);}`;
/** Bronze, engraved with one twelfth of the drawing folded all the way round. */
const BRONZE_F = `${HEAD}
in vec3 vW,vN,vO;out vec4 O;
uniform sampler2D uCut,uNear;uniform vec2 uTurn;uniform float uSpan,uServed;
const float D=${FAR.toFixed(1)},CE=${Math.cos(VIEW).toFixed(5)},SE=${Math.sin(VIEW).toFixed(5)};
${LIGHTING}${NOISE}
float cut(vec2 p,float bias){
  float r=length(p),a=atan(p.y,p.x);const float w=${(Math.PI / 6).toFixed(6)};
  a=abs(mod(a+w*.5,w)-w*.5);
  return texture(uCut,vec2(r*cos(a),r*sin(a)*${(1024 / 272).toFixed(5)}),bias).r;
}
void main(){
  vec3 V=normalize(EYE-vW),n=normalize(vN);if(dot(n,V)<0.)n=-n;
  vec2 p=vO.xz/uSpan;float up=smoothstep(.35,.8,n.y),e=1.6/1024.;
  float h=mix(.42,cut(p,-.4),up),hx=mix(h,cut(p+vec2(e,0.),-.4),up)-h,hy=mix(h,cut(p+vec2(0.,e),-.4),up)-h;
  // Slopes of the engraving, turned with the tray; long hammer waves under them
  vec2 wave=vec2(vn(vO.xz*2.3),vn(vO.zx*2.3+9.))-.5,s=vec2(hx,hy)*2.1+wave*.05;
  n=normalize(n-vec3(s.x*uTurn.x+s.y*uTurn.y,0.,s.y*uTurn.x-s.x*uTurn.y)*step(.2,abs(n.y)));
  float worn=vn(vO.xz*1.1+3.)*.6+vn(vO.xz*4.7)*.4,deep=1.-smoothstep(.02,.36,h),rough=mix(.23,.40,worn)+deep*.28+(1.-smoothstep(.45,.8,h))*.07;
  float lit=shade(vW,n),sun=max(dot(n,L),0.),nv=clamp(dot(n,V),1e-5,.99999);
  vec3 r=reflect(-V,n),glint,fire=candle(vW,n,r,rough,glint),see=around(r,rough)*mix(.72,1.,lit);
  // The gâteaux stand in the way of the light, and show in the metal
  vec2 rl=vec2(r.x*uTurn.x-r.z*uTurn.y,r.z*uTurn.x+r.x*uTurn.y);
  vec2 at=(vO.xz+rl/max(r.y,.25)*.62)/${(TRAY.radius * 2).toFixed(2)}+.5;
  vec4 near=texture(uNear,at,2.2),under=texture(uNear,vO.xz/${(TRAY.radius * 2).toFixed(2)}+.5,2.6);
  float come=clamp((uServed-${ARRIVE.toFixed(3)}-fract(atan(vO.x,vO.z)/6.283185+.036)*${((EACH * AROUND.length) / PLACES.length).toFixed(4)})/${LAND.toFixed(3)},0.,1.);
  float flat_=up*mix(smoothstep(.72,1.,come),1.,smoothstep(3.6,3.,length(vO.xz)))*step(vO.y,${(TRAY.floor + 0.3).toFixed(2)});
  see=mix(see,near.rgb/max(near.a,.05)*(.45+.35*lit),near.a*.85*flat_);
  float open =1.-under.a*.78*flat_;
  vec3 metal=mix(vec3(.50,.30,.115),vec3(.88,.62,.29),smoothstep(.22,.80,h))*mix(1.,.80,worn);
  metal=mix(metal,vec3(.13,.06,.02),deep*.9);
  // A dish turned on the lathe catches light in two opposite fans
  vec3 t=normalize(vec3(-vW.z,0.,vW.x)+1e-4),hs=normalize(L+V),hc=normalize(normalize(uCandle-vW)+V);
  float fan=pow(max(1e-5,1.-dot(t,hs)*dot(t,hs)),70.)*lit,ember=pow(max(1e-5,1.-dot(t,hc)*dot(t,hc)),46.)*uFire;
  vec3 sheen=(vec3(1.,.90,.72)*fan*.85+vec3(1.,.58,.24)*ember*.55)*smoothstep(.12,.5,length(p))*(.55+.45*worn)*up;
  metal+=(1.-metal)*pow(1.-nv,5.)*.6;
  vec3 h2v=normalize(L+V);float a2=rough*rough;a2*=a2;float nh=max(dot(n,h2v),0.),q=nh*nh*(a2-1.)+1.;
  vec3 c=metal*(see*open*1.12+sheen*open+glint*1.7+vec3(1.,.92,.78)*lit*sun*min(9.,a2/(q*q*6.))*.55+fire*.22)+vec3(.10,.055,.02)*(fill(n)*open+sun*lit*.6)*(.4+deep);
  O=vec4(print(c),1.);
}`;

const DEPTH_V = `${HEAD}${PLACED}
uniform mat3 uSun;
void main(){gl_Position=vec4(uSun*(turned(aP)*iAt.w+iAt.xyz)/${REACH.toFixed(2)},1.);}`;
const DEPTH_F = `${HEAD}
void main(){}`;

/** Thin glass with a gilded border. */
const GLASS_F = `${HEAD}
in vec3 vW,vN,vC,vO;in vec2 vS;in float vUp;out vec4 O;
const float D=${FAR.toFixed(1)},CE=${Math.cos(VIEW).toFixed(5)},SE=${Math.sin(VIEW).toFixed(5)};
${LIGHTING}
void main(){
  vec3 V=normalize(EYE-vW),n=normalize(vN);float side=dot(n,V)<0.?-1.:1.;n*=side;
  float nv=clamp(dot(n,V),1e-5,.99999),f=.05+.95*pow(1.-nv,3.6),rim=smoothstep(.10,.02,abs(vUp-2.87))+smoothstep(.10,.02,abs(vUp-.06));
  float a=atan(vO.z,vO.x)*9./3.14159,u=abs(fract(a)-.5)*2.,y=vUp;
  // Gold: two lines, and a row of small arches with a dot in each
  float gold=smoothstep(.035,.012,abs(y-2.55))+smoothstep(.035,.012,abs(y-1.42)),arch=1.55+.74*sqrt(max(0.,1.-u*u*.92));
  gold+=smoothstep(.055,.02,abs(y-arch))+smoothstep(.17,.10,length(vec2(u*.27,y-1.80)))+smoothstep(.10,.05,length(vec2((1.-u)*.27,y-2.30)));
  gold=min(gold,1.);
  vec3 r=reflect(-V,n),glint,fire=candle(vW,n,r,gold>.5?.3:.06,glint);
  vec3 c=around(r,gold*.35)*f+glint*.05;float k=f*.55+rim*.18;
  c=c*.9+vec3(1.,.93,.8)*rim*.16;
  vec3 g=vec3(.86,.60,.27)*(around(r,.35)+max(dot(n,L),0.)*.5+fire*.6);
  c=mix(c,g,gold*.92);k=mix(k,1.,gold*.92)*(side<0.?.55:1.);
  O=vec4(print(c)*k,k);
}`;

/** Everything flat behind: the photo, its flame, the garland's string, and shadows on the table. */
const ROOM_V = `${HEAD}
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,.9999,1.);}`;
const ROOM_F = `${HEAD}
uniform sampler2D uPhoto;uniform vec2 uSize;uniform vec3 uAt,uTray;uniform float uT,uFire,uBend,uTall,uDpr;uniform vec4 uSwag;uniform vec3 uThings[4];out vec4 O;
const float D=${FAR.toFixed(1)},CE=${Math.cos(VIEW).toFixed(5)},SE=${Math.sin(VIEW).toFixed(5)};
const vec2 Z=vec2(${ROOM.width}.,${ROOM.height}.),F=vec2(${ROOM.flame[0].toFixed(1)},${ROOM.flame[1].toFixed(1)});
${NOISE}
vec3 at(vec2 p){return texture(uPhoto,p/Z).rgb;}
void main(){
  vec2 s=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y),p=(s-uAt.xy)/uAt.z;
  vec3 c=at(p);
  // ── The candle. y counts upwards from the wick, in pixels of the photo
  vec2 f=vec2(p.x-F.x,F.y-p.y);float far=length((f-vec2(0.,24.))*vec2(1.,.8));
  if(far<330.){
    float old=smoothstep(1.12,.62,length((f-vec2(0.,28.))/vec2(27.,46.)));
    if(old>0.)c=mix(c,mix(at(p+vec2(-25.,4.)),at(p+vec2(25.,4.)),smoothstep(-20.,20.,f.x))*vec3(1.,.95,.86),old);
    // The glass and the lace around it brighten and dim with the flame
    float warm=exp(-far*far/7200.);
    c*=1.+(uFire-1.)*vec3(.34,.38,.46)*warm*1.5;
    float t=f.y/uTall,b=clamp(t,1e-4,.9999);
    float x=f.x-uBend*pow(b,1.7)-(vn(vec2(f.y*.045-uT*3.4,uT*.7))-.5)*7.*b*b;
    float w=16.5*pow(b,.40)*pow(1.-b,.80)*1.36+.01,e=abs(x)/w;
    float body=smoothstep(1.,.30,e)*step(0.,t)*step(t,1.)*smoothstep(0.,.10,t);
    vec3 fire=mix(vec3(1.,.50,.10),vec3(1.,.86,.46),smoothstep(.95,.35,e));
    fire=mix(fire,vec3(1.,.985,.90),smoothstep(.62,.10,e)*smoothstep(.10,.34,b)*smoothstep(1.,.70,b));
    fire=mix(fire,vec3(.42,.36,.62),smoothstep(.17,.02,b)*.55);
    // Seen through engraved glass, the pattern stays visible at its edges
    vec3 halo=vec3(1.,.72,.34)*uFire*(exp(-dot(f-vec2(0.,uTall*.45),f-vec2(0.,uTall*.45))/900.)*.52+exp(-far*far/9800.)*.20);
    c=1.-(1.-c)*(1.-halo);
    c=mix(c,fire,min(1.,body*1.35));
    c=mix(c,vec3(.20,.09,.03),smoothstep(1.9,.6,abs(f.x))*smoothstep(-4.,-1.,f.y)*smoothstep(12.,5.,f.y)*.8);
  }
  // Its light on the wall and the table
  c*=1.+(uFire-1.)*vec3(.09,.10,.12)*exp(-dot(p-F,p-F)/170000.);
  // ── The garland's string
  if(s.y<uSwag.x+uSwag.y*2.){
    float u=fract((s.x-uSwag.z)/uSwag.w),y=uSwag.x+uSwag.y*4.*u*(1.-u),k=uSwag.y*4.*(1.-2.*u)/uSwag.w,d=abs(s.y-y)/sqrt(1.+k*k);
    c=mix(c,vec3(.45,.30,.16),smoothstep(1.05*uDpr,.25*uDpr,d)*.75);
  }
  // ── Shadows on the table: where does this pixel lie on it?
  float v=(s.y-uTray.y)/(uTray.z*D),z=v*D/(SE+v*CE);
  if(z>-15.){
    float k=(D-z*CE)/D;vec3 w=vec3((s.x-uTray.x)/uTray.z*k,0.,z);
    float r=length(w.xz),r2=length(w.xz-vec2(.62,-.32));
    float dark=smoothstep(9.35,7.9,r2)*.42+smoothstep(10.6,7.6,r)*.24+smoothstep(8.75,7.5,r)*.5;
    for(int i=0;i<4;i++){vec3 q=uThings[i];if(q.z<=0.)continue;vec2 o=w.xz-q.xy;float l=length(o),m=length(vec2(o.x-clamp(o.x,0.,q.z*1.5),o.y+clamp(o.x,0.,q.z*1.5)*.6));dark+=smoothstep(q.z*1.5,q.z*.6,l)*.34+smoothstep(q.z*1.3,q.z*.3,m)*.17;}
    c*=1.-min(dark,.86)*vec3(.62,.74,.86);
    for(int i=0;i<2;i++){vec3 q=uThings[i];if(q.z<=0.)continue;vec2 o=w.xz-q.xy-vec2(1.75,-.95);c+=vec3(1.,.55,.16)*.16*smoothstep(1.,.1,length(o*vec2(.75,1.25)))*(.6+.4*uFire);}
    // The rim throws a little gold back on the table
    float g=smoothstep(1.1,.0,abs(r-9.6))*smoothstep(-.2,1.,dot(normalize(w.xz+1e-4),normalize(vec2(.75,.66))));
    c+=vec3(1.,.72,.34)*g*(.045+.05*vn(vec2(atan(w.x,w.z)*14.,r*1.2)))*(.6+.4*uFire);
  }
  O=vec4(c,1.);
}`;

/** Small lights and airs: bulbs, charms, dust, steam. One point each. */
const AIR_V = `${HEAD}
layout(location=0) in vec4 aAt;layout(location=1) in vec4 aLook;uniform vec2 uSize;out vec4 vLook;
void main(){gl_Position=vec4(aAt.x/uSize.x*2.-1.,1.-aAt.y/uSize.y*2.,-1.,1.);gl_PointSize=aAt.z;vLook=vec4(aAt.w,aLook.xyz);}`;
const AIR_F = `${HEAD}
in vec4 vLook;out vec4 O;uniform float uT;
${NOISE}
void main(){
  vec2 q=gl_PointCoord*2.-1.;float k=vLook.x,a=vLook.z,r=length(q);
  if(k<.5){ // a bulb and its glow
    float core=smoothstep(.115,.07,r),glow=max(0.,exp(-r*r*9.)*.55+exp(-r*3.4)*.35-.02);
    O=vec4(mix(vec3(1.,.63,.22),vec3(1.,.97,.84),core)*(glow*a*.72+core*a),core*(.35+.65*a));
  }else if(k<1.5){ // soft dust or a light out of focus
    float g=smoothstep(1.,.2,r);O=vec4(vec3(1.,.74,.34)*g*a,0.);
  }else if(k<3.5){ // charms in gold: crescent, star
    float c=cos(vLook.y),s=sin(vLook.y),d;vec2 p=mat2(c,-s,s,c)*q;
    if(k<2.5)d=max(length(p)-.80,.62-length(p-vec2(.30,-.10)));
    else{vec2 m=abs(p);float d1=max(m.x,m.y),d2=(m.x+m.y)*.7071;d=min(d1,d2)-.56;d=max(d,.20-r);}
    float e=vLook.w,in_=smoothstep(e,-e,d),edge=smoothstep(.16,.02,-d);
    vec3 g=mix(vec3(.62,.41,.17),vec3(.97,.80,.47),.5+.5*sin(p.x*2.6-p.y*2.2+vLook.y*9.))+edge*.10;
    O=vec4(g,1.)*in_*a;
  }else{ // steam
    float g=smoothstep(1.,.0,r);g*=g*(.45+.85*vn(q*1.7+vec2(vLook.y,uT*.35+vLook.y)));O=vec4(vec3(1.,.985,.95),1.)*g*a;
  }
}`;

// ── Scene ─────────────────────────────────────────────────────────────────────
interface Mesh { vao: WebGLVertexArrayObject; count: number; at: WebGLBuffer; places: number }
interface Air { kind: number; x: number; y: number; size: number; angle: number; alpha: number; soft: number }

export interface State {
  t: number;
  /** Turn of the tray, in radians. */
  turn: number;
  /** 0–1: the lights go on, the gâteaux arrive on the tray. */
  served: number;
  /** For every place: how far it is lifted, 0–1. */
  lift: Float32Array;
}

export function createScene(canvas: HTMLCanvasElement | OffscreenCanvas, pictures: { room: ImageBitmap; engraving: ImageBitmap }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) as GL | null;
  if (!gl) return null;
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

  const pastry = program(gl, PASTRY_V, PASTRY_F), bronze = program(gl, BRONZE_V, BRONZE_F), depth = program(gl, DEPTH_V, DEPTH_F);
  const crystal = program(gl, PASTRY_V, GLASS_F), room = program(gl, ROOM_V, ROOM_F), air = program(gl, AIR_V, AIR_F);
  const programs = [pastry, bronze, depth, crystal, room, air];

  const mesh = (model: Model, places: number): Mesh => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    ([[model.position, 3], [model.normal, 3], [model.color, 3], [model.surface, 2]] as const).forEach(([data, size], i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.index, gl.STATIC_DRAW);
    const at = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, at);
    gl.bufferData(gl.ARRAY_BUFFER, places * 32, gl.DYNAMIC_DRAW);
    for (const i of [4, 5]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 4) * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    return { vao, count: model.index.length, at, places };
  };
  /** Each: x, y, z, size, cos, sin, light. */
  const place = (m: Mesh, list: number[][]) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.at);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.flatMap((p) => [...p, 0].slice(0, 8))));
  };
  const show = (m: Mesh) => { gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.places); };

  // The gâteaux, by kind, and which places each kind fills
  const colour = new Map<Piece, number[]>();
  const kinds = [...new Set(PLACES.map((p) => p.piece))].map((piece) => {
    const model = MODELS[piece](), who = PLACES.flatMap((p, i) => (p.piece === piece ? [i] : [])), mean = [0, 0, 0];
    for (let i = 0; i < model.color.length; i++) mean[i % 3] += model.color[i] / (model.color.length / 3);
    colour.set(piece, mean);
    return { who, mesh: mesh(model, who.length) };
  });
  const dish = mesh(tray(), 1), foot = mesh(stand(), 1), cup = mesh(glass(), 2), drink = mesh(tea(), 2), nuts = mesh(scattered(), 1);

  const photo = pictureTexture(gl, pictures.room), engraving = pictureTexture(gl, pictures.engraving);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 6);

  // What stands on the tray, seen from above: its shade on the metal and its reflection
  const near = gl.createTexture();
  {
    const S = 128, data = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = ((x + 0.5) / S - 0.5) * TRAY.radius * 2, pz = ((y + 0.5) / S - 0.5) * TRAY.radius * 2, i = (y * S + x) * 4;
      let a = smooth(1.62, 1.35, Math.hypot(px, pz)), c = [0.25, 0.14, 0.06];
      for (const p of PLACES.slice(0, AROUND.length)) { const k = smooth(1.18, 0.86, Math.hypot(px - p.x, pz - p.z) / p.size); if (k > a) { a = k; c = colour.get(p.piece)!; } }
      const under = smooth(TRAY.stand + 0.2, TRAY.stand - 1.2, Math.hypot(px, pz)) * 0.75;
      if (under > a) { a = under; c = [0.25, 0.14, 0.06]; }
      for (let k = 0; k < 3; k++) data[i + k] = Math.round(255 * clamp(c[k]) * a);
      data[i + 3] = Math.round(255 * a);
    }
    gl.bindTexture(gl.TEXTURE_2D, near);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  // The window's shadows
  const shadow = gl.createTexture(), under = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, under);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  // Rows: across, up and along the light
  const [lx, ly, lz] = LIGHT, flat = Math.hypot(lx, lz), side = [lz / flat, 0, -lx / flat], rise = [ly * side[2], lz * side[0] - lx * side[2], -ly * side[0]];
  const sunward = new Float32Array([side[0], rise[0], -lx, side[1], rise[1], -ly, side[2], rise[2], -lz]);

  const airs = new Float32Array(160 * 8), airBuffer = gl.createBuffer(), airVao = gl.createVertexArray();
  gl.bindVertexArray(airVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, airBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, airs.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
  gl.bindVertexArray(null);

  let view: Layout | null = null;
  const seed = (i: number) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

  /** Centre of a place, turned with the tray: on the table, and on the page. */
  const where = (p: Place, turn: number, lift = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn), x = p.x * c + p.z * s, z = p.z * c - p.x * s, y = p.y + lift;
    return { x, y, z };
  };
  const onPage = (x: number, y: number, z: number) => {
    const { tray: at } = view!, k = (at.s * FAR) / (FAR - (y * Math.sin(VIEW) + z * Math.cos(VIEW)));
    return { x: at.x + x * k, y: at.y - (y * Math.cos(VIEW) - z * Math.sin(VIEW)) * k, k };
  };

  return {
    compiled: () => programs.every((p) => p.compiled()),
    check: () => programs.forEach((p) => p.check()),
    layout(next: Layout) {
      view = next;
      const w = Math.round(next.width * next.dpr), h = Math.round(next.height * next.dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    },
    /** Which gâteau is at this point of the page, or right beside it? */
    pick(x: number, y: number, turn: number) {
      let best = -1, least = 1.3;
      PLACES.forEach((p, i) => {
        const w = where(p, turn), at = onPage(w.x, w.y + 0.45, w.z), far = Math.hypot(x - at.x, (y - at.y) * 1.15) / (at.k * p.size);
        // Where two overlap, the one in front
        const score = far - (w.z + w.y * 1.4) * 0.05;
        if (far < 1.3 && score < least) { best = i; least = score; }
      });
      return best;
    },
    /** The point above a gâteau, for its label. */
    above(i: number, turn: number, lift: number) {
      const p = PLACES[i], w = where(p, turn, lift * 0.55);
      return onPage(w.x, w.y + 1.75, w.z);
    },
    draw({ t, turn, served, lift }: State) {
      if (!view || gl.isContextLost()) return;
      const { width, height, dpr, photo: at, tray: mid } = view, W = canvas.width, H = canvas.height;
      const c = Math.cos(turn), s = Math.sin(turn);

      // The flame: several slow breaths, and now and then a shiver
      const wobble = (f: number, o: number) => Math.sin(t * f + o) * 0.6 + Math.sin(t * f * 1.73 + o * 2.1) * 0.4;
      const shiver = smooth(0.72, 1, Math.sin(t * 0.61) * 0.5 + Math.sin(t * 0.37 + 2) * 0.5);
      const fire = (1 + wobble(5.1, 0) * 0.07 + wobble(11.3, 1) * 0.05 + wobble(19, 4) * (0.03 + 0.12 * shiver));
      const bend = wobble(1.3, 2) * 4.6 + wobble(3.7, 5) * (2.4 + 6 * shiver), tall = 74 * (1 + wobble(3.1, 1) * 0.07 + wobble(8.7, 3) * (0.04 + 0.07 * shiver));

      const fx = at.x + ROOM.flame[0] * at.s, fy = at.y + (ROOM.flame[1] - 30) * at.s;
      const candle = [(fx - mid.x) / mid.s, Math.max(2.5, (at.y + (ROOM.table + 60) * at.s - fy) / mid.s), -4.5];

      // Where everything stands now
      for (const { who, mesh: m } of kinds) place(m, who.map((i) => {
        const p = PLACES[i], come = clamp((served - ARRIVE - (i / PLACES.length) * EACH) / LAND), fall = (1 - come) ** 3, w = where(p, turn, lift[i] * 0.55 + fall * 5.5 + (come ? 0 : 90)), a = p.turn + turn - fall * 1.6;
        return [w.x, w.y, w.z, p.size * (1 + lift[i] * 0.05), Math.cos(a), Math.sin(a), 1 + lift[i] * 0.07];
      }));
      place(dish, [[0, 0, 0, 1, c, s, 1]]);
      place(foot, [[0, 0, 0, 1, c, s, 1]]);
      const cups = [0, 1].map((i) => { const g = view!.glasses[i]; return g ? [g[0], 0, g[1], 1, 1, 0, 1] : [0, -99, 0, 0, 1, 0, 1]; });
      place(cup, cups);
      place(drink, cups);
      place(nuts, [[view.nuts[0], 0, view.nuts[1], 1, 1, 0, 1]]);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);

      // 1. Shadows
      gl.bindFramebuffer(gl.FRAMEBUFFER, under);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      depth.use();
      gl.uniformMatrix3fv(depth.at('uSun'), false, sunward);
      for (const k of kinds) show(k.mesh);
      show(foot);
      show(dish);

      // 2. Everything solid
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const camera = (p: Program) => {
        p.use();
        gl.uniform2f(p.at('uSize'), width, height);
        gl.uniform3f(p.at('uTray'), mid.x, mid.y, mid.s);
        gl.uniform3f(p.at('uCandle'), candle[0], candle[1], candle[2]);
        gl.uniform1f(p.at('uFire'), fire);
        gl.uniform1i(p.at('uShade'), 0);
        gl.uniformMatrix3fv(p.at('uSun'), false, sunward);
      };
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, engraving);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, near);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadow);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, photo);
      gl.activeTexture(gl.TEXTURE0);
      camera(pastry);
      gl.uniform1i(pastry.at('uPhoto'), 3);
      gl.uniform3f(pastry.at('uAt'), at.x * dpr, at.y * dpr, at.s * dpr);
      gl.uniform1f(pastry.at('uPage'), H);
      for (const k of kinds) show(k.mesh);
      show(drink);
      show(nuts);
      camera(bronze);
      gl.uniform1i(bronze.at('uCut'), 1);
      gl.uniform1i(bronze.at('uNear'), 2);
      gl.uniform2f(bronze.at('uTurn'), c, s);
      gl.uniform1f(bronze.at('uServed'), served);
      gl.uniform1f(bronze.at('uSpan'), TRAY.stand * 1.02);
      show(foot);
      gl.uniform1f(bronze.at('uSpan'), TRAY.radius * 1.004);
      show(dish);

      // 3. The room behind
      gl.bindTexture(gl.TEXTURE_2D, photo);
      room.use();
      const swags = Math.max(2, Math.round(width / 420)), swag = [-0.012 * height, clamp(width * 0.05, 34, 74), -width * 0.04 + Math.sin(t * 0.4) * 1.5, (width * 1.08) / swags];
      gl.uniform2f(room.at('uSize'), W, H);
      gl.uniform3f(room.at('uAt'), at.x * dpr, at.y * dpr, at.s * dpr);
      gl.uniform3f(room.at('uTray'), mid.x * dpr, mid.y * dpr, mid.s * dpr);
      gl.uniform1f(room.at('uT'), t);
      gl.uniform1f(room.at('uFire'), fire);
      gl.uniform1f(room.at('uBend'), bend);
      gl.uniform1f(room.at('uTall'), tall);
      gl.uniform1f(room.at('uDpr'), dpr);
      gl.uniform4f(room.at('uSwag'), swag[0] * dpr, swag[1] * dpr, swag[2] * dpr, swag[3] * dpr);
      const things = [...view.glasses.map(([x, z]) => [x, z, 0.92]), [view.nuts[0] + 0.45, view.nuts[1] + 0.45, 0.9]];
      gl.uniform3fv(room.at('uThings'), Float32Array.from({ length: 12 }, (_, i) => things[Math.floor(i / 3)]?.[i % 3] ?? 0));
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 4. Glass, far side first
      gl.bindTexture(gl.TEXTURE_2D, shadow);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      camera(crystal);
      gl.enable(gl.CULL_FACE);
      for (const face of [gl.BACK, gl.FRONT]) { gl.cullFace(face); show(cup); }
      gl.disable(gl.CULL_FACE);

      // 5. Lights and airs
      const list: Air[] = [], bulbs = width < 640 ? 4 : 5;
      for (let i = 0; i < swags; i++) for (let j = 0; j < bulbs * 2 - 1; j++) {
        const u = (j + 1) / (bulbs * 2), n = i * 20 + j, x = swag[2] + (i + u) * swag[3], y = swag[0] + swag[1] * 4 * u * (1 - u), on = smooth(0, 0.05, served - 0.08 - (x / width) * 0.35);
        if (j % 2 === 0) list.push({ kind: 0, x, y: y + 5, size: 74, angle: 0, alpha: on * (0.72 + 0.28 * Math.sin(t * (0.9 + seed(n)) + seed(n + 5) * 6)), soft: 0 });
        else if (y > 8) { const hang = 8, a = Math.sin(t * (0.8 + 0.3 * seed(n)) + n) * 0.13; list.push({ kind: j % 4 === 1 ? 2 : 3, x: x + Math.sin(a) * hang, y: y + hang, size: 15, angle: a * 1.4 + Math.sin(t * 0.5 + n) * 0.2, alpha: 0.95, soft: 0.13 / dpr }); }
      }
      for (let i = 0; i < (width < 640 ? 10 : 18); i++) {
        // Dust in the candle's light, and a few lights out of focus on the wall
        const far = i % 3 === 0, life = (t * (0.028 + 0.03 * seed(i)) + seed(i + 40)) % 1, x = far ? seed(i + 9) * width : fx + (seed(i + 9) - 0.62) * width * 0.75, y = far ? height * (0.08 + 0.5 * seed(i + 77)) + Math.sin(t * 0.2 + i) * 8 : at.y + ROOM.table * at.s - life * height * 0.5;
        list.push({ kind: 1, x: x + Math.sin(t * 0.3 + i * 2) * 14, y, size: far ? 40 + 50 * seed(i + 3) : 3 + 3 * seed(i + 3), angle: 0, alpha: (far ? 0.04 * (0.6 + 0.4 * Math.sin(t * 0.5 + i)) : 0.5 * Math.sin(life * Math.PI) * (0.6 + 0.4 * Math.sin(t * 1.7 + i))), soft: 0 });
      }
      for (const [gx, gz] of view.glasses) for (let i = 0; i < 7; i++) {
        const life = (t * 0.13 + i / 7 + seed(gx * 3)) % 1, foot_ = onPage(gx, 2.5, gz), k = mid.s;
        list.push({ kind: 4, x: foot_.x + Math.sin(life * 5 + gx + t * 0.25) * k * 0.5 * life, y: foot_.y - life * k * 4.2, size: k * (1.1 + 2.3 * life), angle: i * 1.7, alpha: 0.30 * smooth(0, 0.18, life) * (1 - life) ** 1.4, soft: 0 });
      }
      list.slice(0, airs.length / 8).forEach((a, i) => airs.set([a.x, a.y, a.size * dpr, a.kind, a.angle, a.alpha, a.soft, 0], i * 8));
      gl.disable(gl.DEPTH_TEST);
      air.use();
      gl.uniform2f(air.at('uSize'), width, height);
      gl.uniform1f(air.at('uT'), t);
      gl.bindVertexArray(airVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, airBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, airs, 0, list.length * 8);
      gl.drawArrays(gl.POINTS, 0, list.length);
      gl.bindVertexArray(null);
      gl.depthMask(true);
    },
    /** Resolves once the last picture has really been drawn. */
    async drawn() {
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      while (done && !gl.isContextLost() && gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 16));
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
export type Scene = NonNullable<ReturnType<typeof createScene>>;
