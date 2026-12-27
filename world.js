// The valley: one small 3D world, drawn at low resolution and reduced to a few
// inks with an ordered dither. The page's sections decide where the camera is.
// No libraries. See README.md for how the pieces fit together.

/* ---------- maths ---------- */
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
function fbm(x, y, octaves) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < octaves; i++) { sum += amp * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; amp /= 2; }
  return sum;
}

/* ---------- the land ---------- */
const VOLCANO = { x: 95, z: -430, radius: 235, height: 168, crater: 24 };
const VILLAGE = { x: 36, z: 8, r: 25 };
const LOOKOUT = { x: -72, z: -205, top: 97, r: 58 };
const SCREENS = [
  { x: -26, z: -48, yaw: 0.1, image: "/alysis-code.webp", w: 19.2, h: 11.36 },
  { x: 24, z: -108, yaw: -0.08, image: "/alysis-work.webp", w: 19.2, h: 10.8 },
  { x: -16, z: -168, yaw: 0.06, image: "/alysis-owls.webp", w: 19.2, h: 12.04 },
];
const LAND = { x0: -380, z0: -640, w: 840, d: 840, step: 2.4 };

function wild(x, z) {
  const axis = 14 * Math.sin(z / 70);
  const side = smooth(16, 150, Math.abs(x - axis));
  const dv = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  const near = 1 - smooth(120, 260, dv);
  let h = 7 * fbm(x / 34, z / 34, 4) + side * (14 + 74 * fbm(x / 130 + 5, z / 130, 5)) * (1 - 0.75 * near);
  h += smooth(60, 190, z) * 44;
  const angle = Math.atan2(z - VOLCANO.z, x - VOLCANO.x);
  const gully = (noise(angle * 9 + 40, dv / 70) - 0.5) * 15 + (noise(angle * 26 + 90, dv / 30) - 0.5) * 6;
  const slope = (r) => VOLCANO.height * Math.pow(clamp(1 - r / VOLCANO.radius), 1.75);
  let cone = slope(dv) + gully * smooth(VOLCANO.crater, 70, dv) * near;
  const rim = slope(VOLCANO.crater) + (noise(angle * 3 + 7, 2) - 0.5) * 9;
  if (dv < VOLCANO.crater) cone = rim - (VOLCANO.crater - dv) * 1.15;
  h += cone;
  const dl = Math.hypot(x - LOOKOUT.x, (z - LOOKOUT.z) * 0.8);
  if (dl < LOOKOUT.r) {
    const crag = LOOKOUT.top * Math.pow(1 - smooth(5, LOOKOUT.r, dl), 0.8) + (fbm(x / 9, z / 9, 3) - 0.45) * 14 * smooth(4, 16, dl);
    h = Math.max(h, crag);
  }
  return h;
}
const clearings = [
  { ...VILLAGE, y: wild(VILLAGE.x, VILLAGE.z) + 1 },
  ...SCREENS.map((s) => ({ x: s.x, z: s.z + 8, r: 24, y: wild(s.x, s.z + 8) })),
];
function height(x, z) {
  let h = wild(x, z);
  for (const c of clearings) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.r * 1.6) h = mix(c.y + (h - c.y) * 0.12, h, smooth(c.r * 0.6, c.r * 1.6, d));
  }
  return h;
}
SCREENS.forEach((s) => {
  s.y = height(s.x, s.z) + 3.4 + s.h / 2;
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  s.normal = [n, 0, c];
  s.right = [c, 0, -n];
  s.corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) =>
    [s.x + s.right[0] * a * s.w / 2, s.y + b * s.h / 2, s.z + s.right[2] * a * s.w / 2]);
});
const CRATER = [VOLCANO.x, 0, VOLCANO.z];
CRATER[1] = wild(VOLCANO.x + VOLCANO.crater, VOLCANO.z) - 4;

/* ---------- where the camera stands ----------
   shift moves the subject on the page: [right, up] in half-screens.
   hold is the half-width that must stay in view, so narrow screens step back. */
const facing = (i, side) => {
  const s = SCREENS[i];
  return {
    at: [s.x + s.normal[0] * 27, s.y - 1.4, s.z + s.normal[2] * 27], to: [s.x, s.y, s.z],
    fov: 44, hold: 0.40, wide: 0.64, shift: [0.42 * side, 0.02], tall: [0, 0.44],
  };
};
const SHOTS = {
  dusk: { at: [-6, 82, 132], to: [44, 62, -430], fov: 40, hold: 0.27, shift: [0.16, 0.12], tall: [0.12, 0.24], hour: 0 },
  village: { at: [8, 37, 72], to: [VILLAGE.x + 2, 15, VILLAGE.z], fov: 42, hold: 0.36, shift: [0.4, -0.12], tall: [0, 0.42], hour: 0.24 },
  valley: { at: [4, 60, 34], to: [14, 20, -116], fov: 48, hold: 0.42, shift: [0.42, 0.05], tall: [0, 0.4], hour: 0.44 },
  code: { ...facing(0, 1), hour: 0.52 },
  work: { ...facing(1, -1), hour: 0.56 },
  owls: { ...facing(2, 1), hour: 0.6 },
  sky: { at: [6, 34, -196], to: [84, 172, -430], fov: 58, hold: 0.42, shift: [0.36, -0.3], tall: [0.1, 0.36], hour: 0.66 },
  cloud: { at: [-34, 128, -120], to: [52, 104, -430], fov: 44, hold: 0.36, shift: [0.3, 0.25], tall: [0.05, 0.45], hour: 0.86 },
  dawn: { at: [-82, 104.5, -176], to: [-26, 105, -330], fov: 40, hold: 0.3, shift: [0.34, -0.08], tall: [0.1, 0.12], hour: 1 },
};

/* ---------- inks: five for the land, five for the sky, dark to light ---------- */
const inks = (s) => s.split(" ").flatMap((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
const HOURS = [
  { at: 0, land: inks("0d0f0f 181d1c 2d3836 5d6b65 b9bcb0"), sky: inks("1b1a1e 43292a 8d4a35 e08c5c ffd2a8"),
    sun: [-0.45, 0.16, -0.6], light: 0.8, ambient: 0.17, fog: 0.72, stars: 0.35, glow: 0.85, base: 0.12 },
  { at: 0.3, land: inks("0b0e12 141c21 24373b 51696a a9b9ae"), sky: inks("10111b 262237 57384a a85c56 f0b08c"),
    sun: [-0.5, 0.2, -0.5], light: 0.5, ambient: 0.17, fog: 0.62, stars: 0.7, glow: 0.62, base: 0.06 },
  { at: 0.5, land: inks("070b0e 0e191d 1a3034 456664 b5cfbf"), sky: inks("070a10 0d1622 182c3e 3a5a6b a8c6c4"),
    sun: [-0.5, 0.62, 0.45], light: 0.52, ambient: 0.11, fog: 0.5, stars: 1, glow: 0.4, base: 0 },
  { at: 0.7, land: inks("070a10 0d1720 192b38 435e6b b4cdc9"), sky: inks("06080f 0b1320 162739 3a566c b9d0d0"),
    sun: [-0.5, 0.62, 0.45], light: 0.52, ambient: 0.1, fog: 0.46, stars: 1, glow: 0.34, base: 0 },
  { at: 0.86, land: inks("10131c 272c3d 545470 a88b9b f2ccb8"), sky: inks("14182b 3c3856 86597a dc8c84 fcd3ae"),
    sun: [-0.75, 0.14, -0.6], light: 0.72, ambient: 0.16, fog: 0.5, stars: 0.35, glow: 0.85, base: 0.12 },
  { at: 1, land: inks("2a2c3c 6d6a82 bb9ea4 f3cfb6 fff5e2"), sky: inks("d98f78 eeb08f f8cda8 fce3c6 fff6e6"),
    sun: [-0.02, 0.085, -0.95], light: 0.9, ambient: 0.22, fog: 0.62, stars: 0, glow: 0.62, base: 0.16 },
];
function hourAt(t) {
  let i = 0;
  while (i < HOURS.length - 2 && t > HOURS[i + 1].at) i++;
  const a = HOURS[i], b = HOURS[i + 1], k = clamp((t - a.at) / (b.at - a.at)), out = {};
  for (const key in a) out[key] = Array.isArray(a[key]) ? mix3(a[key], b[key], k) : mix(a[key], b[key], k);
  out.sun = norm(out.sun);
  return out;
}

/* ---------- shaders ---------- */
const HEAD = `#version 300 es
precision highp float;
uniform mat4 view; uniform vec3 eye, sun; uniform float time, light, ambient, fog, boom;
uniform vec3 lamp[3], lampDir[3]; uniform float lampOn; uniform vec3 crater, village;
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(17,9); a*=.5; } return s; }
// light thrown forward by the three screens
float lamps(vec3 p, vec3 n){ float s=0.; for(int i=0;i<3;i++){ vec3 d=lamp[i]-p; float r=length(d); d/=r;
  s+=max(dot(n,d)*.7+.3,0.)*smoothstep(-.1,.7,dot(-d,lampDir[i]))*240./(r*r+90.); } return s*lampOn; }
float lava(vec3 p, vec3 n){ vec3 d=crater+vec3(0,14,0)-p; float r=length(d); return max(dot(n,d/r)*.6+.4,0.)*(boom*2600.)/(r*r+1500.); }
float hearth(vec3 p, vec3 n){ vec3 d=village+vec3(0,5,0)-p; float r=length(d); return (.45+.55*max(dot(n,d/r),0.))*smoothstep(34.,6.,r)*smoothstep(.85,.6,light)*.3; }
// drifting ground mist, then plain distance
float misty(float lum, vec3 p){ float d=distance(p,eye);
  float m=fbm(p.xz*.016+vec2(-time*.012,time*.004))*1.25+.35*noise(p.xz*.06-vec2(time*.03,0));
  float low=exp(-max(p.y-9.,0.)/19.);
  float k=clamp(smoothstep(.45,1.05,m)*low*1.35,0.,1.)*(1.-exp(-d/70.));
  lum=mix(lum,fog*(.75+.5*m),k);
  return mix(lum,fog*.62,1.-exp(-max(d-90.,0.)/760.)); }
`;
const FRAG = HEAD + "out vec4 ink;\n";
const LAND_VS = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; out vec3 P,N;
void main(){ P=p; N=n; gl_Position=view*vec4(p,1); }`;
const LAND_FS = FRAG + `in vec3 P,N;
void main(){ vec3 n=normalize(N); float dv=distance(P.xz,crater.xz);
  float grain=fbm(P.xz*.45)-.47;
  n=normalize(n+vec3(grain,0,noise(P.zx*.5)-.5)*.5);
  float rock=smoothstep(46.,78.,P.y);
  float l=ambient*(.75+.5*n.y)+light*max(dot(n,sun),0.)*mix(.5,1.,rock)+grain*.09;
  float snow=smoothstep(.56,.68,noise(P.xz*.055+3.)+.0022*(P.y-80.))*smoothstep(92.,124.,P.y)*smoothstep(.45,.8,normalize(N).y);
  l+=snow*(.16+.3*light);
  l+=lamps(P,n)*.5;
  float e=lava(P,n)*.8+hearth(P,n);
  float hole=smoothstep(23.,8.,dv);
  e+=hole*(.75+.3*sin(time*1.3+P.x*.3)+boom);
  ink=vec4(misty(l,P),0.,e*(1.-.35*fog),1.); }`;

const TREE_VS = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 at; layout(location=2) in vec4 kind; // width, cell, shade, phase
out vec2 uv; out vec3 P; out float shade; flat out float cell;
void main(){ vec3 f=at.xyz-eye; vec2 r=normalize(vec2(-f.z,f.x));
  float sway=sin(time*.9+kind.w)*.012*q.y*q.y*at.w*step(kind.y,3.5);
  P=at.xyz+vec3(r.x,0,r.y)*(q.x*kind.x+sway)+vec3(0,q.y*at.w,0);
  uv=vec2(q.x+.5,1.-q.y); cell=kind.y; shade=kind.z; gl_Position=view*vec4(P,1); }`;
const TREE_FS = FRAG + `in vec2 uv; in vec3 P; in float shade; flat in float cell; uniform sampler2D atlas;
void main(){ vec2 px=fwidth(uv)*vec2(128,256); float lod=max(log2(max(px.x,px.y)),0.);
  vec4 t=texture(atlas,vec2((cell+clamp(uv.x,.01,.99))/5.,uv.y));
  if(t.a*(1.+lod*.35)<.45) discard;
  float s=t.r/max(t.a,.01);
  vec2 r=normalize(vec2(-(P-eye).z,(P-eye).x)); float side=dot(r,normalize(sun.xz+1e-4))*(uv.x-.5)*2.;
  vec3 n=normalize(vec3(r.x*(uv.x-.5)*2.,.35,r.y*(uv.x-.5)*2.)+normalize(eye-P)*.6);
  float l=ambient*.35+s*(ambient*.55+light*(.16+.42*max(side,0.)))*shade+lamps(P,n)*(.12+.65*s)*step(cell,3.5);
  float e=lava(P,n)*s*.7;
  if(cell>3.5){ ink=vec4(l*.5,0,0,1); return; }
  ink=vec4(misty(l,P),0.,e,1.); }`;

const PROP_VS = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec4 n; out vec3 P; out vec4 N;
void main(){ P=p; N=n; gl_Position=view*vec4(p,1); }`;
const PROP_FS = FRAG + `in vec3 P; in vec4 N;
void main(){ float l=ambient*(.8+.4*N.y)+light*max(dot(N.xyz,sun),0.)*.8+.1*step(N.w,.5)*(1.-N.y)+lamps(P,N.xyz)*.45;
  float w=step(.5,N.w); float flick=.86+.14*sin(time*2.+P.x*9.+P.z*5.);
  l+=step(.4,N.y)*.16*(1.-w); ink=vec4(misty(l,P)*(1.-w),0.,w*N.w*flick*smoothstep(1.,.85,light)+(1.-w)*hearth(P,N.xyz)*1.15,1.); }`;

const SCREEN_VS = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec2 u; out vec2 uv; out vec3 P; void main(){ uv=u; P=p; gl_Position=view*vec4(p,1); }`;
const SCREEN_FS = FRAG + `in vec2 uv; in vec3 P; uniform sampler2D shot; uniform float ready;
void main(){ float l=dot(texture(shot,uv).rgb,vec3(.3,.59,.11)); l=mix(.9,pow(l,1.7),ready); ink=vec4(misty(mix(.2,l*.97,lampOn),P)*(1.-lampOn)+l*.97*lampOn,0,0,1); }`;

const SKY_VS = HEAD + `layout(location=0) in vec2 q; out vec2 s; void main(){ s=q; gl_Position=vec4(q,.99999,1); }`;
const SKY_FS = FRAG + `in vec2 s; uniform mat4 unview; uniform float glow, base, stars; uniform vec3 moon; uniform float cloudy;
void main(){ vec4 h=unview*vec4(s,1,1); vec3 d=normalize(h.xyz/h.w-eye);
  float up=max(d.y,0.);
  float near=pow(max(dot(normalize(d.xz),normalize(sun.xz)),0.),2.);
  float l=base+glow*exp(-up*mix(7.5,3.6,near))*(.55+.45*near);
  vec2 c=d.xz/(d.y+.16); float w=fbm(c*vec2(.8,2.1)+vec2(time*.004,0));
  l+=(smoothstep(.5,.85,w)*.34*glow)*smoothstep(0.,.12,d.y)*(1.-smoothstep(.35,.8,d.y));
  // the Milky Way, only once it is dark enough
  float band=dot(d,normalize(vec3(.74,-.3,.2))); float mw=exp(-band*band*26.)*smoothstep(.25,.75,fbm(d.xy*6.+d.z*3.));
  l+=mw*.62*smoothstep(.6,1.,stars)*smoothstep(.1,.4,d.y);
  float m=dot(d,moon); float disc=smoothstep(.99865,.9989,m);
  float on=smoothstep(.75,1.,stars);
  l+=on*(.2*pow(max(m,0.),260.)); l=mix(l,.98-.42*smoothstep(.42,.62,fbm(d.xy*46.)),disc*on);
  float rise=dot(d,sun); l+=(1.-smoothstep(0.,.3,stars))*(.5*pow(max(rise,0.),90.)+smoothstep(.9976,.9982,rise));
  ink=vec4(l,1,0,1); }`;

const STAR_VS = HEAD + `layout(location=0) in vec4 d; uniform float stars; out float a,red;
void main(){ gl_Position=view*vec4(eye+d.xyz*900.,1); gl_Position.z=gl_Position.w*.9999;
  float tw=.5+.5*sin(time*(.6+d.w*2.)+d.w*91.); red=step(1.5,d.w);
  a=smoothstep(1.-stars,1.15-stars,fract(d.w))*step(.12,tw); gl_PointSize=red>.5?4.:(fract(d.w*7.)>.9?2.:1.); if(red>.5) a=smoothstep(.85,1.,stars); }`;
const STAR_FS = FRAG + `in float a,red; void main(){ if(a<.5) discard; ink=vec4(.96,1,red*.5,1); }`;

const PUFF_VS = HEAD + `layout(location=0) in vec2 q; layout(location=1) in vec4 s; uniform vec3 rightv; out vec2 u; out float age; out float seed;
void main(){ age=fract(s.x+time*.021); seed=s.y; float a=pow(age,.8);
  vec3 c=crater+vec3(a*120.+6.*sin(age*9.+s.y*6.),6.+a*105.*(.85+.3*s.z)+boom*18.*(1.-age),(s.w-.5)*16.);
  float r=(5.+a*31.)*(1.+boom*.5); u=q*2.; vec3 upv=vec3(0,1,0);
  vec3 p=c+(rightv*q.x*2.+upv*q.y*2.)*r; gl_Position=view*vec4(p,1); }`;
const PUFF_FS = FRAG + `in vec2 u; in float age,seed; uniform float plume,glow;
void main(){ float r=length(u); float n=fbm(u*1.6+seed*31.+vec2(0,-time*.05)); float a=smoothstep(1.,.25,r+.75*(n-.45));
  a*=plume*(1.-age)*smoothstep(0.,.05,age); if(a<.02) discard;
  float under=clamp(.5-u.y*.6,0.,1.);
  ink=vec4(.2+.42*glow*(.6+.6*n)-.12*u.y,1.,(boom*1.1+.32)*under*exp(-age*9.),a*.75); }`;

const SPARK_VS = HEAD + `layout(location=0) in vec4 s; out float hot; void main(){ hot=s.w; gl_Position=view*vec4(s.xyz,1); gl_PointSize=s.w>.6?2.:1.; }`;
const SPARK_FS = FRAG + `in float hot; void main(){ if(hot<=0.) discard; ink=vec4(1,1,.35+.65*hot,1); }`;

const EYES_VS = HEAD + `layout(location=0) in vec4 s; uniform float awake; out float a; void main(){
  vec4 c=view*vec4(s.xyz,1); gl_Position=c; float t=fract(time*.11+s.w); a=step(fract(s.w*7.3),awake)*step(.035,t)*step(.02,abs(t-.09));
  gl_PointSize=max(1.,floor(62./c.w+.5)); }`;
const EYES_FS = FRAG + `in float a; void main(){ if(a<.5) discard; ink=vec4(1,0,.86,1); }`;

// a sea of cloud that fills the valley before sunrise
const CLOUD_VS = HEAD + `layout(location=0) in vec2 g; out vec3 P,N; uniform float cloudy;
float puff(vec2 p){ p.x-=time*.35; vec2 q=p*.017; float s=0.,a=.56; for(int i=0;i<4;i++){ float n=abs(noise(q)*2.-1.); s+=a*sqrt(n+.02); q=q*2.15+vec2(3.1,time*.006); a*=.47; } return s; }
void main(){ vec2 p=eye.xz+g; vec3 c=vec3(0); float e=2.5;
  float h=puff(p),hx=puff(p+vec2(e,0)),hz=puff(p+vec2(0,e)); float H=30.;
  P=vec3(p.x,mix(20.,70.,cloudy)+h*H,p.y); N=normalize(vec3((h-hx)*H/e,1.,(h-hz)*H/e)); gl_Position=view*vec4(P,1); }`;
const CLOUD_FS = FRAG + `in vec3 P,N; uniform float cloudy;
void main(){ if(hash(floor(gl_FragCoord.xy))>cloudy*1.02) discard; vec3 n=normalize(N); float d=distance(P,eye);
  float l=.16+.2*n.y+light*(.95*max(dot(n,sun),0.)+.14*pow(max(n.y,0.),3.)); float hgt=(P.y-70.)/30.; l+=.3*(hgt-.45);
  l=mix(l,.6+.22*light,1.-exp(-max(d-40.,0.)/520.)); ink=vec4(l,0,lava(P,n)*.5,1); }`;

const POST_VS = `#version 300 es
layout(location=0) in vec2 q; void main(){ gl_Position=vec4(q,0,1); }`;
const POST_FS = `#version 300 es
precision highp float; uniform sampler2D scene; uniform vec3 land[5], sky[5]; uniform vec2 size; uniform float cell;
uniform vec4 calm[6]; uniform float tone[6]; uniform vec3 pale; out vec4 ink;
const vec3 fire[5]=vec3[5](vec3(.23,.08,.05),vec3(.54,.2,.1),vec3(.88,.44,.22),vec3(1.,.73,.41),vec3(1.,.93,.79));
float bayer(ivec2 p){ int v=0; int x=p.x^p.y,y=p.y; for(int i=0;i<3;i++){ v|=((x>>i)&1)<<(5-2*i); v|=((y>>i)&1)<<(4-2*i); } return (float(v)+.5)/64.; }
float dots(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); }
float wisp(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dots(i),dots(i+vec2(1,0)),f.x),mix(dots(i+vec2(0,1)),dots(i+vec2(1,1)),f.x),f.y); }
int pick(float v,float b){ v=clamp(v,0.,1.)*4.; float f=floor(v); return min(int(f)+(fract(v)>b?1:0),4); }
void main(){ ivec2 at=ivec2(gl_FragCoord.xy); vec4 s=texelFetch(scene,at,0); float b=bayer(at);
  int i=pick(s.r,b); vec3 c=s.g>.5?sky[i]:land[i];
  if(s.b>b*.8+.06) c=fire[pick(s.b,b)];
  // still pools for the text to sit in, dissolving outwards
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)*cell;
  for(int k=0;k<6;k++){ if(calm[k].z<=0.) continue; vec2 d=abs(p-calm[k].xy)-calm[k].zw; bool bar=tone[k]>1.5;
    float r=bar?max(d.y,0.)/84.:length(max(d,0.))/170.+(wisp(p*.011)-.5)*.62;
    float a=1.-smoothstep(0.,1.,r); if(!bar&&max(d.x,d.y)<6.) a=1.; if(fract(tone[k])<.25) a*=1.-fract(tone[k])*5.; if(a>b) c=fract(tone[k])>.25?pale:land[0]; }
  ink=vec4(c,1); }`;

/* ---------- drawings used as sprites ---------- */
function drawAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 640; canvas.height = 256;
  const c = canvas.getContext("2d"), rnd = random(5);
  c.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    const cx = k * 128 + 64, spread = [50, 40, 56, 34][k], gap = [6.2, 5.4, 7.4, 5.8][k];
    c.strokeStyle = "rgb(40,0,0)"; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(cx, 256); c.lineTo(cx, 8); c.stroke();
    for (let y = 8; y < 236; y += gap * (0.8 + rnd() * 0.4)) {
      const t = (y - 8) / 228;
      for (const side of [-1, 1]) {
        if (rnd() < 0.07) continue;
        const len = (3 + spread * Math.pow(t, 0.82)) * (0.62 + rnd() * 0.42), drop = len * (0.16 + 0.26 * t);
        const steps = Math.max(3, len / 3 | 0);
        for (let i = 0; i < steps; i++) {
          const u = i / steps, x = cx + side * len * u, yy = y + drop * u * u + 2 * u, hang = (3 + 8 * t) * (1 - u * 0.65);
          c.strokeStyle = `rgb(${70 + 60 * u + 40 * rnd() | 0},0,0)`; c.lineWidth = 2.3;
          c.beginPath(); c.moveTo(x, yy); c.lineTo(x + side * 3.4, yy + hang * (0.5 + rnd() * 0.7)); c.stroke();
          c.strokeStyle = `rgb(${150 + 95 * u | 0},0,0)`; c.lineWidth = 1.8;
          c.beginPath(); c.moveTo(x, yy); c.lineTo(x + side * 4, yy + drop * 0.1 - 0.4); c.stroke();
        }
      }
    }
  }
  // someone on a bench, seen from behind
  c.save(); c.translate(512, 0); c.fillStyle = c.strokeStyle = "rgb(30,0,0)";
  c.fillRect(14, 196, 100, 7); c.fillRect(14, 178, 100, 6); c.fillRect(14, 164, 100, 6);
  c.fillRect(20, 160, 6, 96); c.fillRect(102, 160, 6, 96);
  c.beginPath(); c.moveTo(50, 200); c.bezierCurveTo(46, 150, 47, 134, 60, 130); c.lineTo(76, 130); c.bezierCurveTo(90, 134, 90, 150, 86, 200); c.fill();
  c.fillRect(63, 120, 10, 14);
  c.beginPath(); c.ellipse(68, 111, 10.5, 13, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(68, 103, 11.5, 8, 0, 0, 7); c.fill();
  c.lineWidth = 9; c.beginPath(); c.moveTo(53, 142); c.lineTo(34, 164); c.stroke();
  c.fillRect(52, 200, 12, 50); c.fillRect(72, 200, 12, 50);
  c.restore();
  return canvas;
}

function plantTrees(path) {
  const rnd = random(21), out = [];
  const onPath = (x, z) => path.some((p) => Math.hypot(x - p[0], z - p[2]) < p[3]);
  const clear = (x, z) => clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.r * 0.86) || onPath(x, z);
  for (let tries = 0; out.length < 9500 * 8 && tries < 60000; tries++) {
    const x = mix(-300, 330, rnd()), z = mix(-420, 150, Math.pow(rnd(), 0.8));
    const y = height(x, z);
    if (y > 74 + 14 * rnd() || clear(x, z)) continue;
    if (Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < 24) continue;
    if (fbm(x / 26 + 60, z / 26, 3) < 0.34 + 0.12 * rnd()) continue;
    const tall = 6 + 8 * rnd() + 4 * rnd() * rnd();
    out.push(x, y - 0.4, z, tall, tall * (0.42 + rnd() * 0.12), rnd() * 4 | 0, 0.75 + rnd() * 0.5, rnd() * 6.3);
  }
  // the dark edge of the wood right behind each screen
  SCREENS.forEach((s) => {
    for (let i = 0; i < 46; i++) {
      const u = (rnd() * 2 - 1) * 34, back = 5 + rnd() * 16, tall = 13 + rnd() * 9;
      const x = s.x + s.right[0] * u - s.normal[0] * back, z = s.z + s.right[2] * u - s.normal[2] * back;
      if ((Math.abs(u) > 12 || back > 6) && !onPath(x, z)) out.push(x, height(x, z) - 0.4, z, tall, tall * 0.46, rnd() * 4 | 0, 0.8 + rnd() * 0.4, rnd() * 6);
    }
    for (const u of [-21, -16.5, 17, 22]) {
      const z = s.z + 4 + rnd() * 6, x = s.x + u + rnd() * 2, tall = 11 + rnd() * 6;
      if (!onPath(x, z)) out.push(x, height(x, z) - 0.4, z, tall, tall * 0.5, rnd() * 4 | 0, 1, rnd() * 6);
    }
  });
  const by = height(LOOKOUT.x, LOOKOUT.z);
  out.push(LOOKOUT.x, by - 0.2, LOOKOUT.z, 4.6, 2.3, 4, 1, 0);
  return out;
}

function buildProps() {
  const v = [];
  const quad = (a, b, c, d, lit = 0) => {
    const n = norm(cross(sub(b, a), sub(c, a)));
    for (const p of [a, b, c, a, c, d]) v.push(...p, ...n, lit);
  };
  const box = (x, y, z, w, h, d, yaw = 0, roof = 0, lit = 0) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (a, b, e) => [x + (a * c + e * s) * 0.5, y + b, z + (-a * s + e * c) * 0.5];
    const q = (l, t = lit) => quad(...l, t);
    q([at(-w, 0, d), at(w, 0, d), at(w, h, d), at(-w, h, d)]); q([at(w, 0, -d), at(-w, 0, -d), at(-w, h, -d), at(w, h, -d)]);
    q([at(w, 0, d), at(w, 0, -d), at(w, h, -d), at(w, h, d)]); q([at(-w, 0, -d), at(-w, 0, d), at(-w, h, d), at(-w, h, -d)]);
    if (!roof) return q([at(-w, h, d), at(w, h, d), at(w, h, -d), at(-w, h, -d)]);
    const o = 1.14, r = h + roof;
    q([at(-w * o, h - 0.15, d * o), at(w * o, h - 0.15, d * o), at(w * o, r, 0), at(-w * o, r, 0)]);
    q([at(w * o, h - 0.15, -d * o), at(-w * o, h - 0.15, -d * o), at(-w * o, r, 0), at(w * o, r, 0)]);
    q([at(w, h, d), at(w, h, -d), at(w, r, 0), at(w, r, 0)]); q([at(-w, h, -d), at(-w, h, d), at(-w, r, 0), at(-w, r, 0)]);
    return at;
  };
  const rnd = random(12), placed = [];
  const house = (x, z, w, h, d, yaw, roof) => {
    const y = height(x, z) - 0.4, at = box(x, y, z, w, h, d, yaw, roof);
    const pane = (a0, a1, b0, b1, e) => quad(at(a0, b0, e), at(a1, b0, e), at(a1, b1, e), at(a0, b1, e), 0.75 + rnd() * 0.25);
    const bays = Math.max(2, Math.round(w / 1.7));
    for (let i = 0; i < bays; i++) for (let floor = 0; floor < (h > 4 ? 2 : 1); floor++) {
      if (rnd() < 0.3) continue;
      const a = mix(-w, w, (i + 0.5) / bays);
      pane(a - 0.62, a + 0.62, 1.1 + floor * 2.2, 2.2 + floor * 2.2, d * 1.02);
    }
    const g = d * 0.32;
    quad(at(-w * 1.02, 1.2, -g), at(-w * 1.02, 1.2, g), at(-w * 1.02, 2.4, g), at(-w * 1.02, 2.4, -g), 0.8);
  };
  for (let tries = 0; placed.length < 17 && tries < 500; tries++) {
    const a = rnd() * 6.283, r = 5 + rnd() * 17, x = VILLAGE.x + Math.cos(a) * r, z = VILLAGE.z + Math.sin(a) * r * 0.8;
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6.4)) continue;
    placed.push([x, z]);
    house(x, z, 4 + rnd() * 2.2, 3 + (rnd() < 0.45 ? 2.2 : 0), 3.4 + rnd(), (rnd() - 0.5) * 0.9, 1.3 + rnd() * 0.6);
  }
  // the church and its bell tower in the middle
  house(VILLAGE.x, VILLAGE.z, 4.4, 4.4, 6.4, 0.2, 2);
  box(VILLAGE.x + 4.2, height(VILLAGE.x + 4, VILLAGE.z) - 0.4, VILLAGE.z + 1.5, 2, 9, 2, 0.2, 1.9);
  box(VILLAGE.x + 4.2, height(VILLAGE.x + 4, VILLAGE.z) + 6.6, VILLAGE.z + 1.5, 2.2, 1.2, 2.2, 0.2, 0, 0.9);
  // frames and legs for the screens
  SCREENS.forEach((s) => {
    const put = (u, y, w, h, back) => box(s.x + s.right[0] * u - s.normal[0] * back, y, s.z + s.right[2] * u - s.normal[2] * back, w, h, 0.5, s.yaw);
    put(0, s.y - s.h / 2 - 0.45, s.w + 0.9, s.h + 0.9, 0.5);
    for (const u of [-6.5, 6.5]) put(u, s.y - s.h / 2 - 5, 0.7, 5, 0.6);
    for (const u of [-6.5, 0, 6.5]) put(u, s.y - s.h / 2 - 5, 0.35, s.h + 5, 1.2);
  });
  return v;
}

/* ---------- the world ---------- */
export function createWorld(canvas, options = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: !!options.keep });
  if (!gl) return null;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      p.log = () => gl.getShaderInfoLog(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const why = gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n");
      throw new Error(why || gl.getProgramInfoLog(p));
    }
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }
  // layout: [buffer data or buffer, stride in floats, [[location, size, offset, divisor]]]
  function geometry(...parts) {
    const vao = gl.createVertexArray(), buffers = [];
    gl.bindVertexArray(vao);
    for (const [data, stride, slots, usage] of parts) {
      const buffer = gl.createBuffer(); buffers.push(buffer);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
      for (const [loc, size, offset, divisor] of slots) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
        if (divisor) gl.vertexAttribDivisor(loc, divisor);
      }
    }
    return { vao, buffers };
  }
  function indices(nx, nz) {
    const a = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let k = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = j * nx + i; a.set([o, o + nx, o + 1, o + 1, o + nx, o + nx + 1], k); k += 6;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW);
    return a.length;
  }
  const F = (a) => new Float32Array(a);

  const nx = Math.floor(LAND.w / LAND.step), nz = Math.floor(LAND.d / LAND.step), hs = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) hs[j * nx + i] = height(LAND.x0 + i * LAND.step, LAND.z0 + j * LAND.step);
  const ground = new Float32Array(nx * nz * 6);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const o = j * nx + i, h = hs[o];
    const n = norm([hs[i ? o - 1 : o] - hs[i < nx - 1 ? o + 1 : o], LAND.step * 2, hs[j ? o - nx : o] - hs[j < nz - 1 ? o + nx : o]]);
    ground.set([LAND.x0 + i * LAND.step, h, LAND.z0 + j * LAND.step, ...n], o * 6);
  }
  const land = geometry([ground, 6, [[0, 3, 0], [1, 3, 3]]]);
  land.count = indices(nx, nz);

  // keep the camera's route free of trees
  const names = ["village", "valley", "code", "work", "owls", "sky"], route = [];
  for (let i = 0; i < names.length - 1; i++) for (let k = 0; k <= 12; k++) route.push([...mix3(SHOTS[names[i]].at, SHOTS[names[i + 1]].at, k / 12), 8]);
  route.push([SHOTS.dusk.at[0], 0, SHOTS.dusk.at[2], 26], [0, 0, 104, 18]);
  const quad = F([-0.5, 0, 0.5, 0, -0.5, 1, 0.5, 1]), trees = plantTrees(route), scenery = trees.length / 8, FRAMING = 5;
  for (let i = 0; i < FRAMING * 8; i++) trees.push(0);
  const wood = geometry([quad, 2, [[0, 2, 0]]], [F(trees), 8, [[1, 4, 0, 1], [2, 4, 4, 1]], gl.DYNAMIC_DRAW]);

  const propData = F(buildProps()), props = geometry([propData, 7, [[0, 3, 0], [1, 4, 3]]]);
  const panels = SCREENS.map((s) => {
    const [a, b, c, d] = s.corners;
    return geometry([F([...a, 0, 0, ...d, 0, 1, ...b, 1, 0, ...c, 1, 1]), 5, [[0, 3, 0], [1, 2, 3]]]);
  });
  const full = geometry([F([-1, -1, 1, -1, -1, 1, 1, 1]), 2, [[0, 2, 0]]]);

  const rnd = random(77), sky = [];
  for (let i = 0; i < 2300; i++) {
    const a = rnd() * 6.283, y = Math.pow(rnd(), 0.8), r = Math.sqrt(1 - y * y);
    sky.push(Math.cos(a) * r, y, Math.sin(a) * r, 0.02 + rnd() * 0.97);
  }
  const ODD = norm([0.17, 0.83, -0.92]); // one star is not like the others: see the research section
  sky.push(...ODD, 1.6);
  const starField = geometry([F(sky), 4, [[0, 4, 0]]]);
  const puffs = [];
  for (let i = 0; i < 44; i++) puffs.push(i / 44, rnd(), rnd(), rnd());
  const smoke = geometry([F([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), 2, [[0, 2, 0]]], [F(puffs), 4, [[1, 4, 0, 1]]]);

  const SPARKS = 260, sparkData = new Float32Array(SPARKS * 4), sparkV = new Float32Array(SPARKS * 3);
  const sparks = geometry([sparkData, 4, [[0, 4, 0]], gl.DYNAMIC_DRAW]);

  const eyes = [];
  { const s = SCREENS[2], r2 = random(8);
    for (let i = 0; i < 34; i++) {
      const u = (i % 3 ? -1 : 1) * (11.5 + r2() * 17), back = 1 + r2() * 5, y = s.y - 4 + r2() * 12, ph = r2();
      for (const e of [-0.3, 0.3]) eyes.push(s.x + s.right[0] * (u + e) + s.normal[0] * back, y, s.z + s.normal[2] * back + 2, ph);
    } }
  const eyePairs = geometry([F(eyes), 4, [[0, 4, 0]]]);

  const CN = 230, cg = new Float32Array(CN * CN * 2);
  const spread = (i) => { const u = (i / (CN - 1)) * 2 - 1; return Math.sign(u) * (Math.abs(u) * 150 + Math.pow(Math.abs(u), 3) * 700); };
  for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) cg.set([spread(i), spread(j)], (j * CN + i) * 2);
  const cloud = geometry([cg, 2, [[0, 2, 0]]]);
  cloud.count = indices(CN, CN);
  gl.bindVertexArray(null);

  const P = {
    land: program(LAND_VS, LAND_FS), tree: program(TREE_VS, TREE_FS), prop: program(PROP_VS, PROP_FS),
    screen: program(SCREEN_VS, SCREEN_FS), sky: program(SKY_VS, SKY_FS), star: program(STAR_VS, STAR_FS),
    puff: program(PUFF_VS, PUFF_FS), spark: program(SPARK_VS, SPARK_FS), eyes: program(EYES_VS, EYES_FS),
    cloud: program(CLOUD_VS, CLOUD_FS), post: program(POST_VS, POST_FS),
  };

  function texture(source, mips) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([230, 240, 235, 255]));
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const atlas = texture(drawAtlas(), true);
  SCREENS.forEach((s) => {
    s.texture = texture(null);
    s.ready = 0;
    if (options.screens === false) return;
    const img = new Image();
    img.onload = () => { gl.deleteTexture(s.texture); s.texture = texture(img, true); s.ready = 1; options.onload?.(); };
    img.src = s.image;
  });

  const target = gl.createFramebuffer(), colour = gl.createTexture(), depth = gl.createRenderbuffer();
  let W = 0, H = 0, cell = 3;
  function resize(cssW, cssH, cellSize) {
    cell = cellSize;
    const w = Math.ceil(cssW / cell), h = Math.ceil(cssH / cell);
    if (w === W && h === H) return;
    W = canvas.width = w; H = canvas.height = h;
    canvas.style.width = `${W * cell}px`; canvas.style.height = `${H * cell}px`;
    gl.bindTexture(gl.TEXTURE_2D, colour);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    frameTheView();
  }

  function camera(shot, look = [0, 0]) {
    const aspect = W / H, tall = aspect <= 1 ? 1 : 0;
    const f0 = norm(sub(shot.to, shot.at)), r0 = norm(cross(f0, [0, 1, 0]));
    const eye = [shot.at[0] + r0[0] * look[0], shot.at[1] - look[1], shot.at[2] + r0[2] * look[0]];
    const f = norm(sub(shot.to, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    const tv = Math.max(Math.tan(shot.fov * Math.PI / 360), (tall ? shot.hold : Math.max(shot.hold, shot.wide || 0)) / aspect), th = tv * aspect;
    const sx = mix(shot.shift[0], shot.tall[0], tall), sy = mix(shot.shift[1], shot.tall[1], tall);
    const n = 0.6, far = 1900, a = -(far + n) / (far - n), b = -2 * far * n / (far - n);
    const row = (v) => [...v, -dot(v, eye)];
    const R = row(r), U = row(u), B = row(f); // B is distance along the view
    const m = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
      m[i * 4] = R[i] / th + sx * B[i]; m[i * 4 + 1] = U[i] / tv + sy * B[i];
      m[i * 4 + 2] = -a * B[i] + (i === 3 ? b : 0); m[i * 4 + 3] = B[i];
    }
    return { eye, f, r, u, tv, th, sx, sy, m };
  }
  const invert = (c) => { // clip (x, y, 1, 1) back to a point ahead of the eye
    const m = new Float32Array(16);
    for (let i = 0; i < 3; i++) { m[i] = c.r[i] * c.th; m[4 + i] = c.u[i] * c.tv; m[8 + i] = 0; m[12 + i] = c.eye[i] + c.f[i] - c.r[i] * c.th * c.sx - c.u[i] * c.tv * c.sy; }
    m[15] = 1; return m;
  };
  function project(c, p) {
    const at = (k) => c.m[k] * p[0] + c.m[4 + k] * p[1] + c.m[8 + k] * p[2] + c.m[12 + k], w = at(3);
    return [(at(0) / w * 0.5 + 0.5) * W * cell, (0.5 - at(1) / w * 0.5) * H * cell, w];
  }
  // a few big trees at the edges of the opening view, whatever the window's shape
  function frameTheView() {
    const c = camera(SHOTS.dusk), out = [];
    const put = (x, top, dist, tall, kind) => {
      const px = (x - c.sx) * c.th * dist, py = (top - c.sy) * c.tv * dist;
      const at = [0, 1, 2].map((i) => c.eye[i] + c.f[i] * dist + c.r[i] * px + c.u[i] * py);
      out.push(at[0], at[1] - tall, at[2], tall, tall * 0.5, kind, 0.75, kind * 2.1);
    };
    const narrow = W / H < 0.9;
    put(narrow ? -1.02 : -0.98, 0.98, 20, 24, 2); put(narrow ? -0.62 : -0.74, narrow ? -0.35 : -0.12, 27, 22, 0);
    put(narrow ? 1.0 : 0.93, 0.2, 24, 24, 1); put(narrow ? 0.6 : 0.7, narrow ? -0.5 : -0.32, 30, 20, 3); put(1.1, -0.05, 18, 20, 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, wood.buffers[1]);
    gl.bufferSubData(gl.ARRAY_BUFFER, scenery * 32, F(out));
  }

  /* eruptions */
  let boom = 0, lastTime = 0, next = 0;
  function erupt() {
    boom = 1;
    for (let k = 0; k < 130; k++) {
      const i = next = (next + 1) % SPARKS, a = Math.random() * 6.283, s = Math.pow(Math.random(), 1.6) * 17;
      sparkData.set([CRATER[0] + Math.cos(a) * 6, CRATER[1] + 4, CRATER[2] + Math.sin(a) * 6, 0.7 + Math.random() * 0.5], i * 4);
      sparkV.set([Math.cos(a) * s + 3, 18 + Math.random() * 30, Math.sin(a) * s], i * 3);
    }
  }
  function burn(dt) {
    boom *= Math.exp(-dt * 0.75);
    if (boom < 0.002) boom = 0;
    let alive = false;
    for (let i = 0; i < SPARKS; i++) {
      const o = i * 4; if (sparkData[o + 3] <= 0) continue;
      alive = true; sparkV[i * 3 + 1] -= 19 * dt;
      for (let k = 0; k < 3; k++) sparkData[o + k] += sparkV[i * 3 + k] * dt;
      sparkData[o + 3] -= dt * 0.24;
      if (sparkV[i * 3 + 1] < 0 && sparkData[o + 1] < wild(sparkData[o], sparkData[o + 2])) sparkData[o + 3] = Math.min(sparkData[o + 3], 0.2), sparkV.fill(0, i * 3, i * 3 + 3), sparkV[i * 3 + 1] = 19 * dt;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, sparks.buffers[0]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkData);
    return alive;
  }

  const moon = norm([-0.34, 0.5, -0.8]);
  const lamp = F(SCREENS.flatMap((s) => [s.x, s.y, s.z])), lampDir = F(SCREENS.flatMap((s) => norm([s.normal[0], -0.25, s.normal[2]])));
  const calm = new Float32Array(24), tone = new Float32Array(6);

  // state: { shot, hour, time, look, pools:[{x,y,w,h,tone}] } in page pixels
  function draw(state) {
    const t = state.time, dt = clamp(t - lastTime, 0, 0.05); lastTime = t;
    const alive = burn(dt);
    const hour = hourAt(state.hour), c = camera(state.shot, state.look);
    const lampOn = smooth(0.2, 0.4, state.hour) * (1 - smooth(0.68, 0.84, state.hour));
    const cloudy = smooth(0.7, 0.82, state.hour);
    const u = {
      view: c.m, unview: invert(c), eye: c.eye, sun: hour.sun, time: t, light: hour.light, ambient: hour.ambient, fog: hour.fog,
      boom, lamp, lampDir, lampOn, crater: CRATER, village: [clearings[0].x, clearings[0].y, clearings[0].z], glow: hour.glow, base: hour.base, stars: hour.stars, moon, cloudy,
      rightv: c.r, plume: 1, awake: smooth(0.57, 0.6, state.hour) * (1 - smooth(0.63, 0.68, state.hour)), atlas: 0, shot: 0, ready: 1,
      scene: 0, land: hour.land, sky: hour.sky, size: [W, H], cell, pale: [1, 0.953, 0.875], calm, tone,
    };
    const use = (prog, geo, extra) => {
      gl.useProgram(prog.p); gl.bindVertexArray(geo.vao);
      for (const name in prog.at) {
        const v = extra && name in extra ? extra[name] : u[name], loc = prog.at[name];
        if (name === "view" || name === "unview") gl.uniformMatrix4fv(loc, false, v);
        else if (name === "atlas" || name === "shot" || name === "scene") gl.uniform1i(loc, 0);
        else if (name === "tone") gl.uniform1fv(loc, v);
        else if (name === "calm") gl.uniform4fv(loc, v);
        else if (typeof v === "number") gl.uniform1f(loc, v);
        else if (v.length === 2) gl.uniform2fv(loc, v);
        else gl.uniform3fv(loc, v);
      }
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    use(P.land, land); gl.drawElements(gl.TRIANGLES, land.count, gl.UNSIGNED_INT, 0);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    use(P.tree, wood); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, scenery + (state.hour < 0.3 ? FRAMING : 0));
    use(P.prop, props); gl.drawArrays(gl.TRIANGLES, 0, propData.length / 7);
    SCREENS.forEach((s, i) => { gl.bindTexture(gl.TEXTURE_2D, s.texture); use(P.screen, panels[i], { ready: s.ready }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    if (cloudy > 0) { use(P.cloud, cloud); gl.drawElements(gl.TRIANGLES, cloud.count, gl.UNSIGNED_INT, 0); }
    if (u.awake > 0) { use(P.eyes, eyePairs); gl.drawArrays(gl.POINTS, 0, eyes.length / 4); }
    gl.depthMask(false);
    use(P.sky, full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (hour.stars > 0.01) { use(P.star, starField); gl.drawArrays(gl.POINTS, 0, sky.length / 4); }
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
    use(P.puff, smoke); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, puffs.length / 4);
    gl.disable(gl.BLEND);
    if (alive) { use(P.spark, sparks); gl.drawArrays(gl.POINTS, 0, SPARKS); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    calm.fill(0); tone.fill(0);
    (state.pools || []).slice(0, 6).forEach((p, i) => { calm.set([p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2], i * 4); tone[i] = p.tone; });
    gl.bindTexture(gl.TEXTURE_2D, colour);
    use(P.post, full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return { camera: c, project: (p) => project(c, p), busy: alive || boom > 0 };
  }
  return { resize, draw, erupt, CRATER, ODD, SCREENS };
}

/* ---------- moving between shots ---------- */
export function blend(from, to, t) {
  const a = SHOTS[from], b = SHOTS[to], shot = {};
  for (const key in a) shot[key] = Array.isArray(a[key]) ? mix3(a[key], b[key], t) : mix(a[key], b[key] ?? a[key], t);
  if (a.wide && b.wide && from !== to) shot.at[1] += 20 * Math.sin(Math.PI * t) ** 2; // over the treetops between screens
  if (from !== to) { // never through a hill
    const floor = height(shot.at[0], shot.at[2]) + 5;
    shot.at[1] = Math.max(shot.at[1], mix(shot.at[1], floor, smooth(0, 0.12, t) * smooth(1, 0.88, t)));
  }
  return shot;
}
export { SHOTS, smooth, clamp };
