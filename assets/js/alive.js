// The engraving beside a post moves while it is pointed at, and for a few
// seconds above the article. Everything is worked from the one still drawing:
// wheels turn, smoke drifts, beads slide. x runs 0 to 1.5 and y 0 to 1, down.
const HEAD = `#version 300 es
precision highp float;
uniform sampler2D art; uniform vec2 size; uniform float t, ratio, grain; out vec4 o;
#define TAU 6.2831853
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y)-.5; }
vec4 pic(vec2 p){ vec2 q=vec2(p.x/ratio,p.y); return q.x<0.||q.x>1.||q.y<0.||q.y>1.?vec4(0.):textureLod(art,q,max(0.,log2(grain/size.x)-.35)); }
vec2 rot(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
float inside(float d){ return smoothstep(.003,-.003,d); }
float bar(vec2 p,vec2 a,vec2 b,float w){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.))-w; }
vec4 over(vec4 a,vec4 b){ return a+b*(1.-a.a); }
// Turn what lies between two radii. Positive is clockwise.
vec4 wheel(vec4 c,vec2 p,vec2 at,float r0,float r1,float a,float hidden){ vec2 v=p-at; float l=length(v); return mix(c,pic(at+rot(v,-a)),inside(l-r1)*inside(r0-l)*(1.-hidden)); }
// Spokes: every one is printed from a single clean spoke, so nothing standing
// in front of the wheel is carried round with it. The hub (a) and the rim (b)
// may have different centres and radii, as they do on a wheel seen at an angle.
vec4 spokes(vec4 c,vec2 p,vec3 a,vec3 b,vec3 a2,vec3 b2,float count,float from,float span,float turn,vec2 ratio,float lean,float hidden){
  float u=.5; for(int i=0;i<7;i++) u=(length((p-mix(a.xy,b.xy,u))/ratio)-a.z)/(b.z-a.z);
  if(u<-.05||u>1.05) return c; vec2 v=(p-mix(a.xy,b.xy,u))/ratio; float g=TAU/count, k=mod(atan(v.y,v.x)-turn,g)-g*.5, s=from+k*span/g, z=u*(1.+lean*k/g);
  vec2 q=mix(a2.xy,b2.xy,z)+mix(a2.z,b2.z,z)*vec2(cos(s),sin(s))*ratio; float e=(b.z-a.z); return mix(c,pic(q),inside((u-1.)*e)*inside(-u*e)*(1.-hidden)); }
`;
const SCENES = {
  'waterloo-intern-head-of-infra': `vec4 live(vec2 p){
    float u=max(0.,.275-p.x)*smoothstep(.55,.5,p.y)*smoothstep(.24,.28,p.y);
    vec2 q=p+vec2(0.,.0014*sin(t*46.)*step(.3,p.x)); q.y+=u*.16*sin(u*26.-t*9.); q.x+=u*.05*cos(u*26.-t*9.);
    float hair=exp(-dot(p-vec2(.40,.40),p-vec2(.40,.40))/.0035); q.x+=hair*.010*n(p*30.+vec2(t*9.,0.));
    vec4 c=pic(q); c=wheel(c,p,vec2(.249,.786),0.,.176,t*5.,0.); return wheel(c,p,vec2(1.291,.786),0.,.176,t*5.,0.); }`,
  'matrix-multiplication-on-blackwell-part-4': `vec4 live(vec2 p){
    float s=smoothstep(.27,.22,p.y)*smoothstep(.30,.75,p.x); vec2 q=p-vec2(.030,.0)*s*n(p*vec2(5.,7.)-vec2(t*1.1,0.))*2.; q.y+=s*.045*n(p*vec2(4.,6.)-vec2(t*1.3,3.));
    vec4 c=pic(q); float hide=max(inside(bar(p,vec2(.46,.815),vec2(1.02,.815),.021)),max(inside(bar(p,vec2(.42,.706),vec2(.60,.706),.022)),inside(bar(p,vec2(.54,.70),vec2(.70,.765),.028))));
    hide=max(hide,inside(bar(p,vec2(.694,.748),vec2(.678,.815),.030)));
    const vec3 A=vec3(1.0145,.812,.050),B=vec3(1.0145,.811,.1195); const vec2 one=vec2(1.); vec3 A1=vec3(.678,.812,.050),B1=vec3(.678,.811,.1195);
    c=spokes(c,p,A1,B1,A,B,14.,4.590,.375,-t*2.2,one,0.,hide); return spokes(c,p,A,B,A,B,14.,4.590,.375,-t*2.2+.2,one,0.,hide); }`,
  'matrix-multiplication-on-blackwell-part-3': `vec4 live(vec2 p){
    vec4 c=pic(p); float hide=max(inside(bar(p,vec2(1.05,.575),vec2(.735,.885),.088)),inside(max(.60-p.y,abs(p.x-1.05)-.03-(p.y-.6)*.35)));
    hide=max(hide,inside(.795-p.y)); { const vec3 A=vec3(1.05,.573,.060),B=vec3(1.0135,.562,.2065); c=spokes(c,p,A,B,A,B,6.,-.01,1.239,t*1.5,vec2(1.),.045,hide); }
    float g=p.x-.762, k=cos(t*3.4), ak=max(.10,abs(k)); if(p.y>.10&&p.y<.342&&abs(g)<.158){ bool low=p.y>.284, mine=!low||abs(g)<.088||length(vec2(abs(g)-.103,p.y-.255))<.056; float pole=low?.031:.020; vec4 post=mine?(abs(g)<pole?pic(p):vec4(0.)):c; float x=g/ak*sign(k); float ball=length(vec2(abs(x)-.103,p.y-.255)); vec4 arm=abs(x)<.158&&abs(x)>pole&&(!low||ball<.055||abs(x)<.088)?pic(vec2(.762+x,p.y)):vec4(0.); c=over(arm,post); }
    vec2 d=vec2(1.2105,.200); return wheel(c,p,d,0.,.058,.10*sin(t*7.)+.12*sin(t*2.3),0.); }`,
  // the ring turns towards its own tail; its shadow stays on the ground
  'inside-glm-5-4-largest-looping-model': `vec4 live(vec2 p){ vec2 at=vec2(.7475,.5), v=p-at; float l=length(v); vec2 q=at+rot(v,t*.62); vec4 paper=pic(at);
    float shade=smoothstep(.470,.476,l)*smoothstep(.935,.95,p.y), from=smoothstep(.472,.477,l)*smoothstep(.90,.93,q.y);
    vec4 ring=mix(pic(q),paper,from); ring=mix(ring,paper,smoothstep(.4965,.4985,l)); return mix(ring,min(ring,pic(p)),shade); }`,
  'four-bits': `float slide(float bit){ float now=floor(t/.9), f=smoothstep(0.,.35,fract(t/.9)); float a=mod(floor(now/exp2(bit)),2.), b=mod(floor((now-1.)/exp2(bit)),2.); float s=mix(b,a,f)*.086-.036; return s*smoothstep(0.,.35,t); }
    vec4 live(vec2 p){ const float L=.346,R=.846,A=.388,B=.798; for(int i=0;i<4;i++){ float y=.7625-float(i)*.1254; if(abs(p.y-y)<.0615&&p.x>L&&p.x<R){ float s=slide(float(i)); s=max(s,-.036); float a=A+s,b=B+s,x=p.x; x=x<a?L+(x-L)*(A-L)/(a-L):x>b?R-(R-x)*(R-B)/(R-b):x-s; return pic(vec2(x,p.y)); } } return pic(p); }`,
  'fastest-video-kernel-in-the-world': `vec4 live(vec2 p){
    vec2 v=p-vec2(1.29,.585); float m=smoothstep(.40,.14,length(v*vec2(1.,1.15))); float b=sin(t*7.); vec2 q=p-m*vec2(.006*cos(t*7.),.016*b); q=mix(q,vec2(1.29,.585)+rot(q-vec2(1.29,.585),-.055*cos(t*7.)),m);
    vec4 c=pic(q); vec2 e=(p-vec2(.2925,.575))/vec2(.2475,.368); float l=length(e), x=p.x/1.5, edge=.752-max(0.,p.x-.31)*.38-max(0.,p.x-.44)*.45; float hide=max(step(edge-.006,p.y),max(inside(bar(p,vec2(.150,.622),vec2(.117,.690),.014)),inside(bar(p,vec2(.117,.690),vec2(.165,.745),.018))));
    const vec3 A=vec3(.2925,.575,.16),B=vec3(.2925,.575,.945); return spokes(c,p,A,B,A,B,6.,4.813,1.161,-t*1.1,vec2(.2475,.368),0.,hide); }`,
  'nibbling-report': `vec4 live(vec2 p){
    float go=smoothstep(-.2,.3,sin(t*1.7)); vec2 a=p-vec2(.70,.375); float jaw=exp(-dot(a,a)/.0055); vec2 q=p; q.y+=jaw*.011*sin(t*26.)*go; vec2 z=p-vec2(.70,.47); q.y-=exp(-dot(z,z)/.006)*.006*sin(t*26.)*go;
    float w=max(0.,.70-p.x)*smoothstep(.45,.38,p.y); q.y+=w*.045*sin(t*19.)*go; vec2 e=p-vec2(1.01,.115); float ear=smoothstep(.13,.05,length(e))*smoothstep(.55,1.,sin(t*1.1+1.)); q=mix(q,vec2(1.0,.21)+rot(p-vec2(1.0,.21),.07*sin(t*17.)),ear); return pic(q); }`,
  // The camera focuses: its front comes forward on the rails, the bellows give,
  // and the window mirrored in the lens slips across the glass.
  'optimizing-flux-2-on-b200': `vec4 live(vec2 p){
    float k=t*.85, f=.5-.5*cos(k); f=f*f*(3.-2.*f); vec2 rail=vec2(.754,.815), eye=vec2(.754,.512), v=p-eye;
    float w=smoothstep(.335,.500,p.x)*smoothstep(1.173,1.008,p.x)*smoothstep(.150,.235,p.y)*smoothstep(.835,.775,p.y);
    vec2 q=rail+(p-rail)*(1.-.040*f*w); float l=length(v)/.106; q-=vec2(.0085,.0060)*(f-.5)*2.*pow(max(0.,1.-l*l),1.5)*step(l,1.); return pic(q); }`,
  'quantization-aware-distillation-for-qwen-2512': `vec4 live(vec2 p){
    vec2 f=p-vec2(.4975,.70); float fl=smoothstep(.0,-.085,f.y)*smoothstep(-.105,-.085,f.y)*smoothstep(.045,.02,abs(f.x)); vec2 q=p; q.x+=fl*.016*sin(t*11.+p.y*60.); q.y+=fl*.010*sin(t*8.);
    vec4 c=pic(q); const vec3 K=vec3(.52,.464,.412); vec2 b=p-vec2(.4975,.465); if(length(b)<.135&&p.y>.462) for(int i=0;i<11;i++){ float s=float(i)+1., r=h(vec2(s,3.)), life=fract(t*(.35+.35*r)+r*7.), rr=(.0035+.0055*h(vec2(s,9.)))*(.6+.4*life); vec2 at=vec2(.4975+(r-.5)*.17+.006*sin(t*5.+s),.578-life*.112); float d=length(p-at); float ring=smoothstep(.0022,.0008,abs(d-rr)); float face=inside(d-rr); c=mix(c,vec4(.97,.93,.87,1.),face*.8); c=mix(c,vec4(K,1.),ring); }
    vec2 d=p-vec2(.9615,.692); if(abs(d.x)<.013&&abs(d.y)<.017) c=vec4(0.); float fall=fract(t/1.5), y=fall<.35?0.:pow((fall-.35)/.65,2.)*.118; vec2 s=p-vec2(0.,y); if(abs(s.x-.9615)<.013&&abs(s.y-.692)<.017) c=over(pic(s)*smoothstep(0.,.16,fall)*smoothstep(1.,.94,fall),c); return c; }`,
  'turboquant': `vec4 live(vec2 p){
    vec4 c=pic(p); float a=t*1.15; vec2 at=vec2(.7515+.322*cos(a),.402+.052*sin(a)); float r=.022+.004*sin(a), d=length(p-at); vec2 v=(p-at)/r; float lit=clamp(.80-.55*dot(v,vec2(.55,.62))-.22*dot(v,v),0.,1.); lit=mix(lit,step(fract((v.x*.75+v.y+.35*v.x*v.x)*6.),.25+lit*.75),.55*smoothstep(1.,.45,lit)); lit*=1.-.85*smoothstep(.80,.98,length(v));
    vec4 ball=vec4(lit<.5?mix(vec3(.467,.408,.361),vec3(.674,.618,.563),lit*2.):mix(vec3(.674,.618,.563),vec3(.98,.95,.90),lit*2.-1.),1.)*inside(d-r);
    return sin(a)>0.?over(ball,c):over(c,ball); }`,
  'matrix-multiplication-on-blackwell-part-1': `vec4 live(vec2 p){ float w=smoothstep(.60,.30,p.y)*smoothstep(.80,.93,p.x); vec2 v=vec2(.765,.60); float a=.045*sin(t*1.9)*w; vec2 q=v+rot(p-v,a); q.y+=w*.006*sin(t*3.8); float loop=w*smoothstep(1.08,1.26,p.x); q.x+=loop*.020*sin(t*1.9-1.1); return pic(q); }`,
  'matrix-multiplication-on-blackwell-part-2': `vec4 live(vec2 p){
    vec4 c=pic(p); float k=cos(t*2.6); if(p.x>1.1885&&p.x<1.40&&p.y>.42&&p.y<.80){ float ax=.585; if(p.x<1.232){ c=vec4(0.); float y=(p.y-ax)/(abs(k)<.12?.12*sign(k+1e-4):k); c=vec4(0.); if(y>-.025&&y<.135) c=pic(vec2(p.x,ax+y)); } else { float y=p.y-(k-1.)*.092; c=y>.60&&y<.75?pic(vec2(p.x,y)):vec4(0.); } }
    return c; }`,
  // The three essays, on sheets twice as wide as they are high.
  'on-purpose': `vec4 gull(vec4 c,vec2 p,vec2 at,vec2 w,float k){ float a=t*.9+k*2.1, go=min(1.,t*.6); vec2 to=at+go*vec2(.075*sin(a*.7),.030*sin(a*1.3)-.012-.014*k); float beat=1.-go*.42*max(0.,sin(t*(7.+k)))*smoothstep(-.3,.4,sin(a*.9)); vec2 v=(p-to)/vec2(1.,beat); if(abs(v.x)<w.x&&abs(v.y)<w.y) c=over(pic(at+v),c); return c; }
    vec4 live(vec2 p){ float l=smoothstep(.70,.55,p.y)*smoothstep(.10,.03,abs(p.y-.53)-.05)*step(p.x,.93), r=smoothstep(.66,.60,p.y)*smoothstep(.53,.56,p.y)*step(1.2,p.x); vec2 q=p; float w=max(l,r); q.x+=w*(.006*sin(t*1.7+p.y*4.)+.016*n(p*9.-vec2(t*1.5,0.))); q.y+=w*.014*n(p*10.+vec2(3.-t*1.6,0.)); float g=smoothstep(.70,.80,p.y); q.x+=g*.010*n(vec2(p.x*7.-t*1.6,p.y*16.));
    vec4 c=pic(q); const vec2 A=vec2(1.332,.408),B=vec2(1.204,.472),C=vec2(1.444,.513),a=vec2(.086,.052),b=vec2(.045,.028),d=vec2(.044,.022);
    if(all(lessThan(abs(p-A),a))||all(lessThan(abs(p-B),b))||all(lessThan(abs(p-C),d))) c=vec4(0.); c=gull(c,p,C,d,2.); c=gull(c,p,B,b,1.); return gull(c,p,A,a,0.); }`,
  'elements-a-reflection': `vec4 live(vec2 p){ float d=max(0.,p.y-.532), w=smoothstep(0.,.03,d); vec2 q=p; q.x+=w*(.020+.10*d)*n(vec2(p.x*2.4-t*.35,p.y*46.+t*.8))*2.; q.y+=w*min(.05,.3*d)*n(vec2(p.x*3.4-t*.5,p.y*13.-t*.55)); if(q.y<.532&&p.y>.532) q.y=.532; float glint=w*exp(-pow((p.x-.985)/.05,2.))*smoothstep(.12,.32,n(vec2(p.x*22.,p.y*70.-t*2.2))); return pic(q)*(1.-.75*glint*smoothstep(.2,.02,d)); }`,
  'how-to-find-your-purpose': `vec4 live(vec2 p){ float sea=smoothstep(.785,.835,p.y), go=min(1.,t*.8); vec2 o0=vec2(1.02,.82); vec2 b=o0+rot(p-o0,.045*sin(t*1.5)*go)-vec2(0.,.012*sin(t*1.5+1.2)*go); vec2 s=p+vec2(.030*n(vec2(p.x*4.+t*1.1,p.y*18.)),.016*n(vec2(p.x*5.+t*1.4,2.))*2.*go); vec2 q=mix(b,s,sea);
    float u=max(0.,1.068-q.x)*smoothstep(.186,.170,q.y)*step(.72,q.x); q.y+=u*.085*(sin(u*24.-t*8.)-sin(u*24.)*(1.-go)); return pic(q); }`,
};
const TAIL = `void main(){ vec2 p=vec2(gl_FragCoord.x/size.x*ratio,1.-gl_FragCoord.y/size.y); vec4 c=vec4(0.); for(int i=0;i<4;i++){ vec2 j=(vec2(float(i&1),float(i>>1))-.5)*.5/size; c+=live(p+j*vec2(ratio,1.)); } o=c*.25; }`;

const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
const quiet = () => calm.matches || root.hasAttribute('data-still') || document.hidden;
const plain = slug => slug === 'turboquant-x' ? 'turboquant' : slug === '22580-x' ? '22580-from-gpt2-to-kimi3-explained' : slug;
let canvas, gl, programs = new Map(), prints = new Map(), act = null, raf = 0, crawl = 0;

function studio() {
  if ('plain' in root.dataset) return false;
  if (gl) return !gl.isContextLost();
  canvas = Object.assign(document.createElement('canvas'), { className: 'alive' }); canvas.setAttribute('aria-hidden', 'true');
  gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!gl) { gl = { isContextLost: () => true }; return false; }
  canvas.addEventListener('webglcontextlost', () => rest(true));
  gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  return true;
}
function program(slug) {
  if (programs.has(slug)) return programs.get(slug);
  const p = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, HEAD + SCENES[slug] + TAIL]]) {
    const s = gl.createShader(kind); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(slug, gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  const made = gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, ...Object.fromEntries(['size', 't', 'ratio', 'grain'].map(n => [n, gl.getUniformLocation(p, n)])) } : null;
  programs.set(slug, made); return made;
}
function print(slug, src) {
  if (!prints.has(src)) prints.set(src, (async () => {
    const image = new Image(); image.src = src; await image.decode();
    const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { texture, ratio: image.naturalWidth / image.naturalHeight, grain: image.naturalWidth };
  })().catch(() => (prints.delete(src), null)));
  return prints.get(src);
}
function draw() {
  const { made, sheet, time } = act;
  gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(made.p); gl.bindTexture(gl.TEXTURE_2D, sheet.texture); gl.uniform1f(made.ratio, sheet.ratio); gl.uniform1f(made.grain, sheet.grain);
  gl.uniform2f(made.size, canvas.width, canvas.height); gl.uniform1f(made.t, time); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function place(img) {
  const host = img.closest('picture') || img, dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(img.offsetWidth * dpr); canvas.height = Math.round(img.offsetHeight * dpr);
  host.after(canvas);
  // The still may be shifted by a transform, so measure where it really is.
  Object.assign(canvas.style, { left: 0, top: 0, width: img.offsetWidth + 'px', height: img.offsetHeight + 'px' });
  const a = img.getBoundingClientRect(), b = canvas.getBoundingClientRect(); canvas.style.left = a.left - b.left + 'px'; canvas.style.top = a.top - b.top + 'px';
}
export function rest(now = false) {
  if (!act) return;
  const { img } = act;
  if (now) { cancelAnimationFrame(raf); raf = 0; act = null; img.style.opacity = ''; canvas.remove(); return; }
  act.leaving ??= 0;
}
function frame(at) {
  if (!act) return;
  raf = requestAnimationFrame(frame);
  const lag = at - act.last, gap = Math.min(.05, lag / 1000); act.last = at;
  crawl = lag > 90 ? crawl + (lag > 300 ? 2 : 1) : Math.max(0, crawl - 1); if (crawl >= 5) { gl = { isContextLost: () => true }; return rest(true); }
  if (quiet() || !act.img.isConnected || !act.img.offsetWidth) return rest(true);
  if (act.seconds && act.time > act.seconds) act.leaving ??= 0;
  // It gathers way and slows down again, then the still takes its place back.
  act.pace = act.leaving == null ? Math.min(1, act.pace + gap / .12) : Math.max(0, act.pace - gap / .7);
  act.time += gap * act.pace * act.pace * (3 - 2 * act.pace);
  draw();
  if (act.leaving != null && act.pace === 0) { act.leaving += gap / .3; act.img.style.opacity = ''; canvas.style.opacity = 1 - Math.min(1, act.leaving); if (act.leaving >= 1) rest(true); }
}
export async function wake(img, slug, src, seconds = 0) {
  slug = plain(slug);
  if (!SCENES[slug] || quiet() || !studio()) return;
  if (act?.img === img) { act.leaving = null; act.seconds = seconds && act.time + seconds; img.style.opacity = 0; canvas.style.opacity = 1; return; }
  const ticket = wake.ticket = {};
  const sheet = await print(slug, src), made = sheet && program(slug);
  if (!made || wake.ticket !== ticket || quiet() || !img.isConnected || !img.offsetWidth) return;
  rest(true); place(img); canvas.style.opacity = 1;
  act = { img, sheet, made, seconds, time: 0, pace: 0, leaving: null, last: performance.now() };
  draw(); img.style.opacity = 0; raf = requestAnimationFrame(frame);
}
export const cancel = () => { wake.ticket = null; };
// Give the still back before anything that measures, copies or prints it.
const hand = () => { cancel(); rest(true); };
addEventListener('resize', hand); addEventListener('beforeprint', hand); document.addEventListener('site:carry', hand);

// Timeline: while the pointer or the keyboard is on a post.
const slugIn = src => src.split('/').pop().replace(/-\d+\.\w+(\?.*)?$/, '');
const slugOf = path => path.replace(/\/$/, '').split(/[\/#]/).pop();
const drawn = '.onward img', places = '.onward a';
// The small sheet is enough for a small drawing.
const start = (img, seconds) => { const link = img?.closest('a[href]'); if (link && img.offsetWidth) wake(img, slugOf(link.getAttribute('href')), img.offsetWidth * Math.min(3, devicePixelRatio || 1) > 300 ? img.src.replace('-300.', '-820.') : img.src, seconds); };
const rowOf = e => e.target.closest?.(places), art = row => row?.querySelector(drawn);
let on = null, soon;
const leave = () => { if (!on) return; on = null; cancel(); rest(); };
document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const row = rowOf(e); if (row === on) return; leave(); clearTimeout(soon); if (row) { on = row; start(art(row)); } });
document.documentElement.addEventListener('pointerleave', leave);
document.addEventListener('focusin', e => { const row = rowOf(e); if (row && e.target.matches(':focus-visible')) start(art(row)); });
document.addEventListener('focusout', e => { if (rowOf(e)) { cancel(); rest(); } });
document.addEventListener('click', e => { if (rowOf(e)) { on = null; cancel(); rest(true); } }, true);
// Under a finger there is no hover. The drawing nearest the middle of the
// screen moves for a while once the page has come to rest.
if (matchMedia('(hover: none)').matches && !navigator.connection?.saveData) {
  let pause; const shown = new WeakSet();
  const settle = () => {
    let best = null, gap = innerHeight * .3;
    for (const img of document.querySelectorAll(drawn)) { const q = img.getBoundingClientRect(), d = Math.abs(q.top + q.height / 2 - innerHeight * .48); if (q.width && d < gap) { gap = d; best = img; } }
    if (best && !shown.has(best)) { shown.add(best); start(best, 5); }
  };
  const later = () => { clearTimeout(pause); pause = setTimeout(settle, 1200); };
  addEventListener('scroll', later, { passive: true }); document.addEventListener('site:sectionchange', later);
}
// Article: a few seconds as it opens, and again under the pointer.
const seen = new IntersectionObserver(entries => {
  for (const { target, isIntersecting, intersectionRatio } of entries) {
    const slug = slugIn(target.src);
    if (isIntersecting && intersectionRatio > .6 && !target.dataset.played) { target.dataset.played = ''; setTimeout(() => target.isConnected && wake(target, slug, target.src, 14), 60); }
    else if (!isIntersecting && act?.img === target) rest(true);
  }
}, { threshold: [0, .6, 1] });
function meet() {
  for (const img of document.querySelectorAll('.frontispiece:not([data-met])')) {
    img.dataset.met = ''; seen.observe(img);
    const again = e => { if (e.type === 'pointerenter' && !e.movementX && !e.movementY || img.getBoundingClientRect().bottom < 60) return; wake(img, slugIn(img.src), img.src, 9); };
    img.addEventListener('pointerenter', again); img.addEventListener('click', again);
  }
}
meet();
const reader = document.querySelector('#mind-reader');
if (reader) new MutationObserver(meet).observe(reader, { childList: true, subtree: true });
new MutationObserver(() => quiet() && rest(true)).observe(root, { attributes: true, attributeFilter: ['data-still'] });
