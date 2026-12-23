// San Francisco from the Embarcadero, engraved but solid: the drawing at the
// foot of the page, with a back and sides. scripts/bake-city.mjs lays it out;
// city-worker.js unpacks it. Everything is held as one tone and printed at the
// end in the site's ink, so paper stays paper.
const WIDE = 2172, TALL = 604, LINE = 438, DIST = 3400, EYE = 16, PIVOT = [240, 0, 120];
const SUN = [-.62, .50, -.60];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
`;
const INK = `
vec3 ink(float l){
  const vec3 c0=vec3(0.425,0.365,0.321), c1=vec3(0.537,0.476,0.424), c2=vec3(0.675,0.619,0.566), c3=vec3(0.852,0.816,0.773), c4=vec3(0.946,0.926,0.900), c5=vec3(.976,.950,.912);
  l = clamp(l,0.,1.);
  return l<.35?mix(c0,c1,l/.35): l<.55?mix(c1,c2,(l-.35)/.2): l<.76?mix(c2,c3,(l-.55)/.21):
         l<.9?mix(c3,c4,(l-.76)/.14): mix(c4,c5,(l-.9)/.1);
}`;
const LIGHT = `
uniform sampler3D sky; uniform sampler2DShadow umbra; uniform mat4 sunM; uniform vec3 toSun, eye; uniform float px;
float h11(float v){ v=fract(v*.1031); v*=v+33.33; v*=v+v; return fract(v); }
float h21(vec2 v){ vec3 p=fract(vec3(v.xyx)*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float open(vec3 p,vec3 n){ p+=n*11.; vec3 q=vec3((p.x+900.)/3440.,(p.z+160.)/1280.,p.y/320.); vec3 e=max(-q,q-1.); return mix(texture(sky,q).r,1.,clamp(max(e.x,max(e.y,e.z))*30.,0.,1.)); }
float lit(vec3 p,vec3 n){ p+=n*1.6; vec4 q=sunM*vec4(p,1.); vec3 c=q.xyz*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) return 1.; vec2 t=1.15/vec2(4096.,2048.); float s=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s+=texture(umbra,vec3(c.xy+vec2(i,j)*t,c.z-.0009)); return s/9.; }
// Distance thins the ink.
float air(float w){ float d=w-3400.; return d<0.?0.:.52*(1.-exp(-d/1500.)); }
// Ruled lines, evenly spaced on the paper, whatever the form does.
float rule(float u,float w,float gap){
  float f=max(length(vec2(dFdx(u),dFdy(u))),1e-6), k=-log2(f*gap), b=floor(k), t=k-b, e=exp2(b), x=u*e, a=f*e;
  float d1=abs(fract(x)-.5), d2=.5-d1, w2=w*smoothstep(.25,.95,t), r=.62;
  float l=smoothstep(-a*r,a*r,w*.5-d1); return max(l,smoothstep(-a*r,a*r,w2*.5-d2)*step(.01,w2));
}
// The exact share of a pixel that a repeating bar covers: never a moire.
float bars(float x,float a,float b,float f){ x-=a; float L=b-a, p=x-.5*f, q=x+.5*f; return clamp((floor(q)*L+min(fract(q),L)-floor(p)*L-min(fract(p),L))/f,0.,1.); }
float slab(float x,float a,float b,float f){ return clamp((min(x+.5*f,b)-max(x-.5*f,a))/f,0.,1.); }
// A tone as a pen would lay it: ruled lines with bare paper between, crossed
// only where it is darkest. Never a wash.
float pen(float T,float u,float v){ if(T>.86) return min(1.,T+.05); float d=clamp((.88-T)/.80,0.,1.), a=rule(u,min(d*.95,.40),2.9*px), b=rule(v,clamp(d-.50,0.,.40)*.9,3.3*px); return mix(mix(.965,.88,d),mix(.46,.26,d),max(a,b*.85)); }
float side(vec3 p,vec3 n,out float sun){ float o=open(p,n), s=lit(p,n), nl=max(dot(n,toSun),0.); sun=s*smoothstep(.02,.30,nl); return .43+.27*o*(.82+.18*n.y)+sun*(.30+.12*nl); }
`;

// A box, perhaps drawn in toward its top, from fourteen numbers.
const SHAPE = `
layout(location=0) in vec4 b0; layout(location=1) in vec4 b1; layout(location=2) in vec4 b2; layout(location=3) in vec2 b3;
uniform mat4 mvp;
vec3 spin(vec3 v){ float c=cos(b1.z),s=sin(b1.z); return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c); }
vec3 corner(float x,float t,float z){ return vec3(x*b0.w*mix(1.,b1.w,t),t*b1.y,z*b1.x*mix(1.,b2.x,t)); }
vec3 face(int f){ float a=b0.w*(1.-b1.w), c=b1.x*(1.-b2.x); return f==0?normalize(vec3(0.,c,-b1.y)):f==1?normalize(vec3(b1.y,a,0.)):f==2?normalize(vec3(0.,c,b1.y)):f==3?normalize(vec3(-b1.y,a,0.)):vec3(0.,1.,0.); }
`;
const BOX_V = HEAD + SHAPE + `
uniform vec3 eye; out vec3 at; out vec3 lp; flat out vec3 nr; flat out vec4 dim; flat out vec4 k; flat out vec3 m; flat out int fc; flat out float red;
void main(){
  int f=gl_VertexID/6, i=gl_VertexID%6; float u=(i==1||i==3||i==4)?1.:-1., v=(i==2||i==4||i==5)?1.:0.;
  vec3 L=f==0?corner(u,v,-1.):f==1?corner(1.,v,u):f==2?corner(-u,v,1.):f==3?corner(-1.,v,-u):corner(u,1.,v*2.-1.);
  nr=spin(face(f)); lp=L; at=b0.xyz+spin(L); fc=f; dim=vec4(b0.w,b1.x,b1.y,b1.w); k=vec4(b2.y,b2.z,b2.w,b3.x); m=vec3(b2.x,b3.y>1.5?b3.y-1.:b3.y,b1.z); red=step(1.5,b3.y);
  gl_Position=dot(nr,eye-at)<0.?vec4(2.,2.,2.,1.):mvp*vec4(at,1.);
}`;
const BOX_F = HEAD + LIGHT + `
in vec3 at; in vec3 lp; flat in vec3 nr; flat in vec4 dim; flat in vec4 k; flat in vec3 m; flat in int fc; flat in float red; uniform vec2 hands; out vec4 o;
float ring(vec2 p,float r,float w,float f){ return smoothstep(w*.5+f*.6,w*.5-f*.6,abs(length(p)-r)); }
float hand(vec2 p,float a,float l,float w,float f){ vec2 d=vec2(sin(a),cos(a)); float t=clamp(dot(p,d),-l*.18,l); return smoothstep(w+f*.6,w-f*.6,length(p-d*t)); }
void main(){
  
  int st=int(k.x+.5); float seed=k.y, sun, T=side(at,nr,sun)*m.y, v=lp.y, H=dim.z, haze=air(1./gl_FragCoord.w);
  bool top=fc==4; bool fr=fc==0||fc==2; float hw=top?dim.x:(fr?dim.x*mix(1.,dim.w,v/H):dim.y*mix(1.,m.x,v/H));
  float u=top?lp.x:fr?(fc==0?lp.x:-lp.x):(fc==1?lp.z:-lp.z); float fu=max(fwidth(u),1e-4), fv=max(fwidth(v),1e-4), big;
  float dark=1.-sun, win=0., wt=.34, fine=0.;
  if(top){ T=pen(min(T+.04,.99),lp.x+lp.z*.6,lp.x*.6-lp.z); }
  else {
    float n=max(1.,floor((hw*2.-k.z*.36)/k.z)), bw=k.z, x=u/bw+n*.5, inn=slab(x,0.,n,fu/bw), rows=max(1.,floor(H/k.w+.2)), fh=H/(rows+.12), y=v/fh, fx=fu/bw, fy=fv/fh; vec2 id=floor(vec2(x,y)); float r=h21(id+seed*91.); big=smoothstep(3.,7.,1./max(fx,1e-3));
    float up=slab(y,.05,rows+.02,fy);
    if(st==1){ win=bars(x,.20,.80,fx)*bars(y,.24,.82,fy)*inn*up; float s=bars(x,.16,.84,fx)*bars(y,.15,.22,fy)*inn*up; fine=.18*s*big; 
      // No two fronts alike: string courses, coupled bays, quoins, an attic.
      float q=h11(seed*311.); if(q<.2){ win=bars(x,.32,.68,fx)*bars(y,.16,.86,fy)*inn*up; fine=.14*bars(x,.26,.30,fx)*inn*up+.14*bars(x,.70,.74,fx)*inn*up; } else if(q<.36){ win=bars(x,.10,.90,fx)*bars(y,.34,.78,fy)*inn*up; fine=.16*bars(y,.26,.31,fy); } else if(q<.46){ fine+=.22*bars(y/3.,.0,.05,fy/3.)*big; } else if(q<.6){ fine+=.13*bars(x*.5,-.03,.05,fx*.5)*inn+.10*bars(y,.90,.96,fy)*big; } else if(q<.8){ win=max(win*(1.-bars(x*.5+.25,.40,.60,fx*.5)),bars(x*.5+.25,.30,.70,fx*.5)*bars(y,.24,.82,fy)*inn*up*.92); }
      fine+=.16*slab(abs(u),hw-1.7,hw-1.3,fu)*big;
      wt=.20+.14*r*big+.16*big*slab(fract(y),.24,.42,fy)+.12*big*slab(fract(x),.47,.53,fx); }
    else if(st==2){ win=bars(x,.22,.82,fx)*mix(1.,bars(y,.30,.92,fy),.62)*inn*up; fine=.14*bars(x,.0,.10,fx)*inn; wt=.24+.10*r*big; }
    else if(st==3){ win=bars(y,.34,.82,fy)*slab(x,.02,n-.02,fx)*up; wt=.28+.12*r*big; fine=.12*bars(y,.24,.30,fy)*inn-.10*bars(x,.46,.54,fx)*win; }
    else if(st==4){ win=bars(x,.28,.72,fx)*bars(y,.30,.80,fy)*inn*up; fine=.22*big*bars(x,.20,.80,fx)*(bars(y,.22,.27,fy)+bars(y,.84,.89,fy))*inn*up; win=bars(x,.24,.76,fx)*bars(y,.24,.82,fy)*inn*up; wt=.20+.14*r*big+.30*big*(slab(fract(x),.475,.525,fx)+slab(fract(y),.53,.57,fy)); }
    else if(st==6){ win=bars(x,.13,.87,fx)*bars(y,.20,.86,fy)*inn*up; wt=.16+.12*r*big+.12*big*slab(fract(y),.20,.42,fy); fine=.10*bars(x,.0,.06,fx); }
    else if(st==5||st==15){ // an arcade: piers, round arches, a deep shade within
      float a=fract(x)-.5, w=.345, ys=H*.70/bw-w, yy=v/bw, d=yy>ys?length(vec2(a,yy-ys))-w:abs(a)-w, f=max(fx,fv/bw); win=smoothstep(f*.6,-f*.6,d)*inn*slab(yy,.02,99.,fv/bw); fine=.34*smoothstep(f*.7,-f*.2,abs(d-.055)-.012)*inn*step(.05,yy)+.26*slab(yy,ys-.03,ys+.03,fv/bw)*step(w,abs(a))*inn;
      wt=.26+.20*smoothstep(ys*1.4,0.,yy)+.20*big*bars(a*7.,.35,.5,fx*7.)+.22*big*slab(yy,ys-.02,ys+.05,fv/bw); fine+=.12*bars(v/2.6,0.,.12,fv/2.6)*(1.-win)*smoothstep(.5,2.,2.6/fv); }
    else if(st==10){ float a=fract(x)-.5, alt=mod(id.x,2.), w=alt>.5?.20:.30, ys=(alt>.5?.42:.40)*H/bw, yy=v/bw, d=yy>ys?length(vec2(a,yy-ys))-w:max(abs(a)-w,(alt>.5?.24*H/bw:.0)-yy), f=max(fx,fv/bw); win=smoothstep(f*.6,-f*.6,d)*inn; fine=.30*smoothstep(f*.7,-f*.2,abs(d-.05)-.01)*inn+.30*slab(v,H*.84,H*.87,fv)+.14*bars(x,.0,.06,fx); wt=.38+.20*big*bars(a*6.,.4,.55,fx*6.); }
    else if(st==11){ float e=(hw-abs(u))/hw; float m1=bars(y,.36,.80,fy)*slab(abs(u)/hw,-1.,.90,fu/hw); win=m1*slab(y,.8,999.,fy); wt=.26+.08*r; fine=.10*bars(u/2.4,.0,.2,fu/2.4)*win; }
    else if(st==13){ float d=max(abs(u)-hw*.17,abs(v-H*.46)-H*.20); float ar=v>H*.66?length(vec2(u,v-H*.66))-hw*.17:d; d=v>H*.66?ar:d; float f=max(fu,fv); win=smoothstep(f*.6,-f*.6,d); fine=.30*smoothstep(f,-f*.2,abs(d-1.1)-.2)+.10*bars(v/3.1,.0,.14,fv/3.1)*(1.-win)+.22*smoothstep(f,-f*.2,abs(abs(u)-hw*.80)-.16); wt=.32; }
    else if(st==9){ float a=fract(x)-.5, w=.30, ys=H*.74/bw-w, yy=v/bw, d=yy>ys?length(vec2(a,yy-ys))-w:abs(a)-w, f=max(fx,fv/bw); win=smoothstep(f*.6,-f*.6,d)*inn*slab(v,H*.10,H,fv); wt=.24+.2*slab(abs(a),.0,.06,fx); fine=.30*slab(v,H*.08,H*.11,fv); }
    else if(st==12){ win=bars(x,.20,.80,fx)*slab(v,-1.,H*.62,fv); wt=.16; T=min(T,.62); fine=.25*slab(v,H*.66,H*.74,fv); }
    else if(st==17){ fine=.24*bars(v/k.w,.0,.10,fv/k.w)+.20*bars(x+.5*mod(floor(v/k.w),2.),.0,.06,fx); T-=.22*smoothstep(H*.75,H*.3,v); }
    else if(st==18){ fine=.15*bars(v/k.w,.0,.08,fv/k.w)*smoothstep(.6,2.,k.w/fv)+.26*(slab(abs(u),hw*.52,hw*.60,fu)); T-=.06*slab(abs(u),0.,hw*.52,fu); }
    else if(st==19){ vec2 p=vec2(u,v-H*.5); float r0=length(p), f=max(fu,fv); if(r0>H*.5) discard; fine=.45*ring(p,H*.44,.5,f)+.40*ring(p,H*.24,.4,f)+.40*smoothstep(H*.12,H*.08,r0); }
    else if(st==8){ vec2 p=vec2(u,v-H*.52); float f=max(fu,fv), R=H*.40, r0=length(p), g=atan(p.x,p.y); T=mix(T,min(1.,T+.06),step(r0,R)); fine=.62*ring(p,R,.9,f)+.40*ring(p,R*1.13,.45,f)+.32*ring(p,R*.62,.25,f);
      fine+=.62*smoothstep(.46,.26,abs(fract(g*12./6.2832+.5)-.5)*r0*.52)*slab(r0,R*.72,R*.90,f)*smoothstep(1.,2.4,R/f*.12);
      if(hands.x<50.) fine=max(fine,.85*max(hand(p,hands.x,R*.50,.62,f),hand(p,hands.y,R*.76,.42,f))); fine+=.22*slab(abs(u),hw*.90,hw*.93,fu); }
    else if(st==7||st==24&&!fr){ T=min(T,.90)-.05; fine=.30*bars(u/k.z,.0,.14,fu/k.z)*smoothstep(.7,1.8,k.z/fu)+.16*bars(v/1.7+.5*floor(u/k.z),.0,.16,fv/1.7)*smoothstep(1.2,3.,1.7/fv); }
    else if(st==24){ float hh=v/H; vec2 p=vec2(u,v-H*.36); float f=max(fu,fv), z0=min(1.7,H*.2); win=smoothstep(f*.6,-f*.6,length(p)-z0); wt=.26; fine=.40*smoothstep(f,-f*.2,abs(length(p)-z0*1.5)-.15)+.34*slab((hw-abs(u))/max(hw,.01)*H,.0,1.1,f*H/max(dim.x,1.))+.10*bars(v/1.5,.0,.16,fv/1.5)*(1.-win)*smoothstep(1.2,3.,1.5/fv); }
    else if(st==25){ T=min(T,.86); float a=fract(x)-.5; float f=max(fx,fv/bw), yy=v/H; win=slab(abs(a),-1.,.19,fx)*slab(yy,.22,.70,fv/H)*inn; fine=.30*bars(v/1.5,.0,.18,fv/1.5)*(1.-slab(abs(a),-1.,.28,fx)*slab(yy,.12,.84,fv/H))-.10*slab(abs(a),.19,.28,fx)*slab(yy,.12,.84,fv/H)+.34*smoothstep(.05,.0,abs(yy-.84+abs(a)*.3))*slab(abs(a),-1.,.32,fx); wt=.24; }
    else if(st==26){ win=bars(x,.16,.84,fx)*bars(y,.26,.84,fy)*up*slab(abs(u),-1.,hw-.4,fu); wt=.22+.30*big*slab(fract(y),.54,.58,fy)+.12*r*big; fine=.26*bars(y,.12,.19,fy)+.14*bars(y,.90,.96,fy); }
    else if(st==22){ fine=.46*bars(v/k.w,.0,.42,fv/k.w)*slab(abs(u),-1.,hw*.90,fu)*slab(v,H*.12,H*.90,fv)*(1.-.7*bars(x/3.,.0,.06,fx/3.)); }
    else if(st==23){ fine=.46*bars(u/k.z,.0,.48,fu/k.z)*slab(v,H*.05,H*.62,fv)+.22*slab(v,H*.72,H*.84,fv); }
    else if(st==28){ fine=.40*bars(u/k.z+.5,-.09,.09,fu/k.z)+.10*bars(v/k.w,.0,.05,fv/k.w); T=min(T+.05,1.); }
    else if(st==14){ fine=.10*slab(v,0.,H*.35,fv); }
    else if(st==20){ T=max(T,.80); }
    else { fine=.07*bars(v/3.2,.0,.14,fv/3.2)*smoothstep(1.,3.,3.2/fv); }
    win=clamp(win,0.,1.); float shade=mix(1.,.80,dark); 
    // The shaded sides are ruled.
    T=pen(T,u*.5+v*.86,u*.86-v*.5);
    T=mix(T-fine*mix(1.,.8,dark),mix(max(wt*shade,.17),max(wt,.30),dark),win);
    
  }
  o=vec4(mix(T,1.,haze),red,0.,1.);
}`;
// Pen lines along the arrises, heavier where the form turns away.
const EDGE_V = HEAD + SHAPE + `
out vec3 at; uniform vec3 eye; uniform vec2 size; uniform float px; out float x; flat out vec2 kk; flat out float red;
void main(){
  red=step(1.5,b3.y); int e=gl_VertexID/6, i=gl_VertexID%6; float st=b2.y; vec3 A,B; int f,g; bool low=e>7; int q=e%4; vec2 c[4]=vec2[4](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,1)); vec2 a=c[q],b=c[(q+1)%4];
  if(e<4){ A=corner(a.x,0.,a.y); B=corner(a.x,1.,a.y); f=q; g=(q+3)%4; } else if(e<8){ A=corner(a.x,1.,a.y); B=corner(b.x,1.,b.y); f=q; g=4; } else { A=corner(a.x,0.,a.y); B=corner(b.x,0.,b.y); f=q; g=5; }
  gl_Position=vec4(2.,2.,2.,1.); x=0.; kk=vec2(0.); at=vec3(0.); if(low&&!(st==14.||st==8.||st==10.||st==20.||st==24.||st==7.)) return; if((st==12.||st==20.)&&e<4||st==19.||st==20.&&(q==0||q==2)) return;
  vec3 P=b0.xyz+spin(A), Q=b0.xyz+spin(B), n1=spin(face(f)), n2=g==5?vec3(0.,-1.,0.):spin(face(g)); bool s1=dot(n1,eye-P)>0., s2=dot(n2,eye-P)>0.; if(!s1&&!s2) return; if(distance(P,Q)<.4) return;
  vec4 p=mvp*vec4(P,1.), r=mvp*vec4(Q,1.); if(p.w<20.||r.w<20.) return; vec2 d=(r.xy/r.w-p.xy/p.w)*size; float len=length(d); d/=max(len,1e-4);
  bool rim=s1!=s2; float near=3400./p.w, w=(rim?.92:.62)*px*mix(.75,1.2,smoothstep(.75,1.4,near)); if(st==14.||st==20.||st==23.||st==22.||st==28.) w*=.66; if(b0.w<4.) w*=.75; float haze=p.w<3400.?0.:.52*(1.-exp(-(p.w-3400.)/1500.));
  vec2 u=vec2((i==1||i==3||i==4)?1.:0.,(i==2||i==4||i==5)?1.:-1.); vec4 z=u.x<.5?p:r; at=(u.x<.5?P:Q)-(s1?n1:n2); float W=w*.5+.9; x=u.y*W; kk=vec2(w*.5,mix(rim?.12:.30,1.,haze)); 
  z.xy+=(vec2(-d.y,d.x)*x+d*(u.x*2.-1.)*w*.4)*2./size*z.w; z.z-=130./z.w; gl_Position=z;
}`;
const EDGE_F = HEAD + `in vec3 at; in float x; flat in vec2 kk; flat in float red; out vec4 o; void main(){  float a=1.-smoothstep(kk.x-.5,kk.x+.5,abs(x)); if(kk.x<.5) a*=kk.x*2.; o=vec4(kk.y,red,0.,a); }`;

const DRUM_V = HEAD + SHAPE + `
out vec3 at; out vec3 nr; out vec2 uv; flat out vec4 k; flat out vec3 dim; out float cap; flat out float red;
void main(){ red=step(1.5,b3.y); const int S=18; int i=gl_VertexID; float g,t,r; cap=0.; if(i<S*6){ int s=i/6,j=i%6; g=float(s+((j==1||j==3||j==4)?1:0)); t=(j==2||j==4||j==5)?1.:0.; r=1.; } else { i-=S*6; int s=i/3,j=i%3; g=float(s+(j==1?1:0)); t=1.; r=j==2?0.:1.; cap=1.; }
  g*=6.2831853/float(S); float R=b0.w*mix(1.,b1.w,t)*r, sl=b0.w*(1.-b1.w)/max(b1.y,.01); vec3 n=vec3(cos(g),0.,sin(g)); at=b0.xyz+vec3(n.x*R,t*b1.y,n.z*R); nr=cap>.5?vec3(0.,1.,0.):normalize(n+vec3(0.,sl,0.)); uv=vec2(g,t*b1.y); k=vec4(b2.y,b2.z,b2.w,b3.x); dim=vec3(b0.w,b1.y,b1.w); gl_Position=mvp*vec4(at,1.); }`;
const DRUM_F = HEAD + LIGHT + `
in vec3 at; in vec3 nr; in vec2 uv; flat in vec4 k; flat in vec3 dim; in float cap; flat in float red; out vec4 o;
void main(){  int st=int(k.x+.5); vec3 n=normalize(nr), V=normalize(eye-at); float sun,T=side(at,n,sun), haze=air(1./gl_FragCoord.w), R=dim.x, H=dim.y;
  if(cap<.5){ float n0=floor(6.2832*R/k.z+.5), x=uv.x*n0/6.2832, fx=max(fwidth(x),1e-4), fv=max(fwidth(uv.y),1e-4), v=uv.y;
    if(fx>.5*n0) fx=.05;
    if(st==9){ float a=fract(x)-.5; float w=slab(abs(a),-1.,.27,fx)*slab(v,H*.12,H*.86,fv); T=mix(T,.28,w); }
    float flute=st==16?bars(x,-.10,.10,fx)*slab(v,H*.02,H*.98,fv):0.;
    if(st==27){ float a=fract(x)-.5, w=.30, f=max(fx,fv/k.z), yy=v/k.z, ys=H*.80/k.z-w, D=yy>ys?length(vec2(a,yy-ys))-w:abs(a)-w; float m=smoothstep(f*.6,-f*.6,D)*slab(v,H*.10,H,fv); T=mix(T-.3*smoothstep(f*.7,-f*.2,abs(D-.06)-.015),.22,m); }
    if(st==7){ T-=.12*bars(x*2.,.0,.18,fx*2.); }
    T=pen(T,v*.9+uv.x*R*.25,uv.x*R); T=mix(T,min(T,.46),flute); float rim=dot(n,V), e=R*(1.-sqrt(max(0.,1.-rim*rim)))/max(length(dFdx(at)),1e-4); T-=.10*(1.-smoothstep(.1,.5,rim)); T=mix(.14,T,smoothstep(.25*px,1.05*px,e)); T=mix(T,.2,(1.-smoothstep(.2*px,.8*px,min(v,H-v)/fv))*.6*step(1.5,H)); }
  o=vec4(mix(T,1.,haze),red,0.,1.); }`;

const BEAM_V = HEAD + `
layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec2 k; uniform mat4 mvp; uniform vec2 size; uniform float unit, px; uniform vec3 toSun; out float x; out vec3 at; flat out vec4 kk; flat out float red;
void main(){ red=step(4.5,k.y); float kind=k.y-5.*red; int i=gl_VertexID; at=(i&1)==0?a:b; vec4 p=mvp*vec4(a,1.), r=mvp*vec4(b,1.); gl_Position=vec4(2.,2.,2.,1.); x=0.; kk=vec4(0.); if(p.w<60.||r.w<60.) return; vec2 d=(r.xy/r.w-p.xy/p.w)*size; d/=max(length(d),1e-4); vec2 u=vec2(i&1,(i>>1)*2-1); vec4 z=u.x<.5?p:r;
  float w=2.*k.x*unit*3400./z.w, thin=(kind>1.5?.62:.80)*px, wide=max(w,thin), haze=p.w<3400.?0.:.52*(1.-exp(-(p.w-3400.)/1500.)); float W=wide*.5+.8; x=u.y*W*(d.x>=0.?1.:-1.); kk=vec4(wide*.5,kind,haze,w/thin); z.xy+=vec2(-d.y,d.x)*u.y*W*2./size*z.w; if(kind<2.5) z.z-=100./z.w; else z.z-=30./z.w; gl_Position=z; }`;
const BEAM_F = HEAD + `in vec3 at; in float x; flat in vec4 kk; flat in float red; uniform float px; out vec4 o;
void main(){  float h=kk.x, a=1.-smoothstep(h-.5,h+.5,abs(x)), T=kk.y>1.5&&kk.y<2.5?.50:kk.y>3.5?.34:.26; if(h>1.9*px){ float e=h-abs(x); T=mix(.14,mix(.60,.95,smoothstep(-h*.3,h*.5,x)),smoothstep(.55*px,1.05*px,e)); } else if(h>1.1*px){ T=mix(.20,.62,smoothstep(.4*px,1.*px,h-abs(x))*step(0.,x+.3*h)); } a*=min(1.,.35+.65*kk.w); if(a<.02) discard; o=vec4(mix(T,1.,kk.z),red,0.,a); }`;

const LEAF_V = HEAD + `
layout(location=0) in vec4 p; layout(location=1) in vec2 s; uniform mat4 mvp; uniform vec3 right, up, eye; out vec2 q; out vec3 at; flat out float seed; flat out float r;
void main(){ int i=gl_VertexID; q=vec2(i&1,i>>1)*2.-1.; q*=1.22; seed=s.x; r=p.w; vec3 f=normalize(eye-p.xyz); at=p.xyz+(right*q.x+up*q.y*s.y)*p.w+f*p.w*.5; gl_Position=mvp*vec4(at,1.); }`;
const LEAF_F = HEAD + LIGHT + `
in vec2 q; in vec3 at; flat in float seed; flat in float r; uniform vec3 right, up; out vec4 o;
void main(){  float l=length(q), g=atan(q.y,q.x), f=max(fwidth(q.x),.001), deep=floor(seed)/3., s0=fract(seed)*61.;
  // Sprays reach out unevenly; there is no outline to a tree, only their ends.
  vec2 w=q*3.2+s0*vec2(3.1,1.7); float n1=vn(w), n2=vn(w*2.3+7.), tuft=vn(vec2(g*3.2+s0,s0)), spike=abs(fract(g*2.6+n1*.6+s0)-.5);
  float edge=.78+.26*tuft+.14*(n2-.5)-.12*spike; if(l>edge) discard; if(n1<.18&&l>.5&&f<.10) discard;
  vec3 n=vec3(q.x,q.y,sqrt(max(0.,1.-min(1.,l*l)))); vec3 F=normalize(cross(right,up)), N=normalize(right*n.x+up*n.y+normalize(eye-at)*n.z);
  float sun=lit(at+N*r*.6,vec3(0.)), sky_=open(at,N*.6), nl=dot(N,toSun);
  float T=mix(.10,.24,deep)+.22*sky_*(.5+.5*N.y)+sun*smoothstep(.05,1.,nl)*mix(.30,.54,deep);
  // Short upturned strokes, following the growth.
  vec2 d=normalize(vec2(q.x*.8+.25,.9+q.y*.3)), c=vec2(dot(q,vec2(d.y,-d.x)),dot(q,d))*r; float gap=max(1.0,f*r*2.7); vec2 z=vec2(c.x/gap,c.y/(gap*2.6)+h11(floor(c.x/gap)+s0)*7.); float a=abs(fract(z.x)-.5)*2., len=smoothstep(.0,.3,fract(z.y))*smoothstep(1.,.65,fract(z.y)), on=h21(floor(z)+s0);
  float dk=clamp((.98-T)*1.25,0.,.86), st=(1.-smoothstep(dk*1.25-.35,dk*1.25+.15,a+on*.25))*mix(.72,1.,len); T=mix(min(T+.20,.95),mix(.32,.18,1.-deep),st);
  T-=.26*smoothstep(edge-.20,edge,l)*smoothstep(.5,-.7,q.y-q.x*.5); o=vec4(mix(clamp(T,.12,.97),1.,air(1./gl_FragCoord.w)),0.,0.,1.); }`;

const LAND_V = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat4 mvp; out vec3 at; out vec3 nr; void main(){ at=p; nr=n; gl_Position=mvp*vec4(p,1.); }`;
const LAND_F = HEAD + LIGHT + `in vec3 at; in vec3 nr; out vec4 o; void main(){ if(at.y<0.) discard; vec3 n=normalize(nr); float s,T=side(at,n,s)-.06; T=pen(T,at.y*.9+at.x*.12+vn(at.xz*.05)*5.,at.x*.7+at.z*.3); o=vec4(mix(T,1.,air(1./gl_FragCoord.w)),0.,0.,1.); }`;

const SALES_V = HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 t; uniform mat4 mvp; out vec3 at; out vec3 nr; out vec2 uv; void main(){ at=p; nr=n; uv=t; gl_Position=mvp*vec4(p,1.); }`;
const SALES_F = HEAD + LIGHT + `in vec3 at; in vec3 nr; in vec2 uv; out vec4 o;
void main(){  vec3 n=normalize(nr), V=normalize(eye-at); float s,T0=side(at,n,s), y=uv.y*62., x=uv.x*72., fy=max(fwidth(y),1e-4), fx=max(fwidth(x),1e-4), rim=dot(n,V); if(fx>9.) fx=.2;
  float glass=.62+.18*vn(vec2(uv.y*9.,2.))+.12*vn(vec2(uv.y*31.,uv.x*5.)); T0=mix(T0,.84,(1.-s)*.6); float T=T0*.60+.34*glass+.10*s; 
  float crown=smoothstep(.885,.893,uv.y); T-=mix(.30,.20,crown)*bars(y,.0,.30,fy)+mix(.20,.26,crown)*bars(x,.0,.20,fx)*(.4+.6*vn(vec2(floor(x),y*.3)));
  T-=.26*slab(uv.y,.884,.889,fwidth(uv.y)); T=mix(T,mix(T+.10,T-.24,rule(uv.y*300.+uv.x*60.,.42,2.6*px)),1.-s); T-=.55*(1.-smoothstep(.06,.34,rim)); T-=.10*smoothstep(.25,.0,uv.y);
  o=vec4(mix(T,1.,air(1./gl_FragCoord.w)),0.,0.,1.); }`;

const SEA_V = HEAD + `uniform mat4 mvp; out vec3 at; void main(){ vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1); at=vec3(mix(-9000.,9000.,u.x),0.,mix(-3330.,5200.,u.y)); gl_Position=mvp*vec4(at,1.); }`;
const SEA_F = HEAD + `out vec4 o; void main(){ o=vec4(1.,0.,0.,1.); }`;
// The bay is drawn stroke by stroke: long tapering lines, each with its own
// length, weight and tremor, close together far off and wide apart near us.
// Where the city stands above, shorter strokes crowd into its reflection.
const LAP_V = HEAD + `
uniform sampler2D mirror; uniform vec2 size; uniform float px, unit, time, horizon, eyeY, slide, shore; uniform vec2 lensz; uniform vec2 crop; out vec2 u; out vec2 sp; flat out vec4 k;
float h(float v){ v=fract(v*.1031); v*=v+33.33; v*=v+v; return fract(v); }
float wv(float x,float s){ return sin(x*.021+s*40.+time*.5)*.62+sin(x*.055+s*91.-time*.8)*.26+sin(x*.13+s*23.)*.12; }
void main(){ float id=float(gl_InstanceID); bool mir=gl_InstanceID>=2100; float a=h(id+1.7), b=h(id*1.31+9.1), c=h(id*2.17+3.3), d=h(id*.77+5.9), e=h(id*3.71+2.2);
  // Depth below the horizon, even in rank and jittered, so no rows ever form.
  float n=mir?9400.:2100., rank=mir?(id-2100.+a)/n:(id+a)/n; rank=fract(rank*(mir?89.:61.)+b*.013); float H=horizon/px, rows=floor(clamp(H*.47,30.,130.)), line=(floor(rank*rows)+.5+(a-.5)*(mir?.62:.9))/rows, q=pow(line,1.38), y=.5+q*(H-.5), t=y/H;
  float L=mir?mix(9.,50.,t)*(.5+1.5*c*c):mix(46.,190.,sqrt(t))*(.35+1.5*c*c), W=(mir?mix(.66,.86,t):mix(.46,.86,sqrt(t)))*(.6+.7*d);
  float span=1728.+500., x=mod(b*span*7.3+e*span+slide*mix(.35,2.6,t)*1728.+time*(e-.5)*mix(1.5,7.,t),span)-250.;
  float v=float(gl_VertexID>>1)/11., s=float(gl_VertexID&1)*2.-1., X=x+(v-.5)*L, Y=y+wv(X,e)*mix(.15,mir?.8:1.5,t)+(v-.5)*(d-.5)*mix(.2,mir?.7:1.5,t);
  float full=1728.*px; vec2 P=vec2(X*px-crop.x*full,horizon-Y*px); u=vec2(v,s); k=vec4(W*px*.5*smoothstep(.20,.42,t),mir?1.+h(id*5.3+1.)*.98:0.,t,e); sp=vec2(P.x,horizon-y*px+(d-.5)*px*mix(1.,10.,t)+wv(X*2.,c)*px*mix(.4,3.5,t));
  float w=eyeY*3400.*unit/max(Y*px,.01); P.y+=s*(k.x+.8); gl_Position=vec4((P/size*2.-1.)*w,lensz.x*w+lensz.y-2.*130./w,w); u.y=s*(k.x+.8); if(w<61.) gl_Position=vec4(2.,2.,2.,1.); }`;
const LAP_F = HEAD + `in vec2 u; in vec2 sp; flat in vec4 k; uniform sampler2D mirror; uniform vec2 size; uniform float px; out vec4 o;
void main(){ float taper=pow(sin(3.14159*clamp(pow(u.x,.8),0.,1.)),.7), w=k.x*taper, T;
  vec2 s0=sp/size, dn=vec2(0.,-px/size.y); float m=1.-(textureLod(mirror,s0,2.2).r*.34+textureLod(mirror,s0+dn*14.,2.6).r*.26+textureLod(mirror,s0+dn*34.,3.).r*.22+textureLod(mirror,s0+dn*60.,3.4).r*.18);
  if(k.y>.5){ float th=k.y-1.; m=smoothstep(.06,.40,m)*mix(1.55,.34,pow(k.z,.75)); float on=smoothstep(th*.92,th*.92+.22,m); if(on<.02) discard; w*=.35+.65*on; T=mix(.54,.34,min(m,1.))+.12*k.z; } else { w*=.75+.4*smoothstep(.05,.4,m); T=.62-.08*smoothstep(.05,.4,m)+.05*k.w; }
  float a=1.-smoothstep(w-.55,w+.55,abs(u.y)); a*=min(1.,w*1.5+.12); if(a<.02) discard; o=vec4(T,0.,0.,a); }`;

const FULL_V = HEAD + `void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`;
// Print: tone to ink, and white paper to nothing at all.
const PRINT_F = HEAD + INK + `
vec3 gilt(float l){ l=clamp(l,0.,1.); const vec3 a=vec3(.455,.185,.110), b=vec3(.700,.365,.245), c=vec3(.905,.715,.615), d=vec3(.976,.950,.912); return l<.42?mix(a,b,l/.42):l<.74?mix(b,c,(l-.42)/.32):mix(c,d,(l-.74)/.26); }
uniform sampler2D tone; uniform vec2 size; out vec4 o; void main(){ vec4 t=texture(tone,gl_FragCoord.xy/size); vec3 c=min(mix(ink(t.r),gilt(t.r),clamp(t.g,0.,1.))/vec3(.976,.950,.912),1.); float m=min(c.r,min(c.g,c.b)); o=vec4(c-m,1.-m); }`;
const FLAT_V = HEAD + SHAPE + `void main(){ int f=gl_VertexID/6, i=gl_VertexID%6; float u=(i==1||i==3||i==4)?1.:-1., v=(i==2||i==4||i==5)?1.:0.; vec3 L=f==0?corner(u,v,-1.):f==1?corner(1.,v,u):f==2?corner(-u,v,1.):f==3?corner(-1.,v,-u):corner(u,1.,v*2.-1.); gl_Position=mvp*vec4(b0.xyz+spin(L),1.); }`;
const VOID_F = HEAD + `void main(){}`;

export function sfTime(date = new Date()) { const [h, m] = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).format(date).split(':').map(Number); return [(h % 12 + m / 60) / 12 * 6.28319, m / 60 * 6.28319]; }

export function engrave(canvas, data) {
  const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const view = { yaw: 0, pitch: HOME, time: 0, pen: 1, crop: [0, 1], hands: sfTime() }, L = Math.hypot(...SUN), sun = SUN.map(v => v / L); let G = null, W = 0, H = 0;
  function program(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; } gl.linkProgram(p); return { p, u: null }; }
  function use(o) { if (!o.u) { if (!gl.getProgramParameter(o.p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error([gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map(t => gl.getShaderInfoLog(o.p[t])).join('\n') + gl.getProgramInfoLog(o.p)); o.u = {}; for (let i = 0, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const { name } = gl.getActiveUniform(o.p, i); o.u[name] = gl.getUniformLocation(o.p, name); } } gl.useProgram(o.p); return o.u; }
  const buffer = (a, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, a, gl.STATIC_DRAW); return b; }, vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const attr = (i, n, st, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st * 4, off * 4); if (div) gl.vertexAttribDivisor(i, div); };
  const params = (t, o) => { for (const [k, v] of o) gl.texParameteri(t, k, v); };
  function setup() {
    const g = {}; g.box = program(BOX_V, BOX_F); g.edge = program(EDGE_V, EDGE_F); g.drum = program(DRUM_V, DRUM_F); g.beam = program(BEAM_V, BEAM_F); g.leaf = program(LEAF_V, LEAF_F); g.land = program(LAND_V, LAND_F); g.sales = program(SALES_V, SALES_F); g.sea = program(SEA_V, SEA_F); g.lap = program(LAP_V, LAP_F); g.print = program(FULL_V, PRINT_F); g.flat = program(FLAT_V, VOID_F); g.flatDrum = program(DRUM_V, VOID_F); g.flatLeaf = program(LEAF_V, HEAD + 'in vec2 q; void main(){ if(dot(q,q)>1.) discard; }'); g.flatMesh = program(SALES_V, VOID_F);
    const inst = a => vao(() => { buffer(a); attr(0, 4, 14, 0, 1); attr(1, 4, 14, 4, 1); attr(2, 4, 14, 8, 1); attr(3, 2, 14, 12, 1); }); g.boxes = inst(data.boxes); g.drums = inst(data.drums); g.nb = data.boxes.length / 14; g.nd = data.drums.length / 14;
    g.beams = vao(() => { buffer(data.beams); attr(0, 3, 8, 0, 1); attr(1, 3, 8, 3, 1); attr(2, 2, 8, 6, 1); }); g.nm = data.beams.length / 8;
    g.leaves = vao(() => { buffer(data.leaves); attr(0, 4, 6, 0, 1); attr(1, 2, 6, 4, 1); }); g.nl = data.leaves.length / 6;
    g.lands = vao(() => { buffer(data.land); attr(0, 3, 6, 0); attr(1, 3, 6, 3); buffer(data.landI, gl.ELEMENT_ARRAY_BUFFER); }); g.saless = vao(() => { buffer(data.sales); attr(0, 3, 8, 0); attr(1, 3, 8, 3); attr(2, 2, 8, 6); buffer(data.salesI, gl.ELEMENT_ARRAY_BUFFER); });
    g.empty = gl.createVertexArray();
    const { W: a, D: b, H: c } = data.vol; g.sky = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, g.sky); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, a, b, c); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, a, b, c, gl.RED, gl.UNSIGNED_BYTE, data.sky); params(gl.TEXTURE_3D, [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]);
    G = g; }
  function shadows() { // cast once: the sun does not move
    const z = sun, x = (() => { const v = [z[2], 0, -z[0]], l = Math.hypot(...v); return v.map(q => q / l); })(), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], c = [420, 60, 260], sx = 1 / 1750, sy = 1 / 820, sz = -1 / 2400, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    G.sunM = new Float32Array([x[0] * sx, y[0] * sy, z[0] * sz, 0, x[1] * sx, y[1] * sy, z[1] * sz, 0, x[2] * sx, y[2] * sy, z[2] * sz, 0, -dot(x, c) * sx, -dot(y, c) * sy, -dot(z, c) * sz, 1]);
    G.cast = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.cast); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 4096, 2048); params(gl.TEXTURE_2D, [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, G.cast, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.viewport(0, 0, 4096, 2048); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    let u = use(G.flat); gl.uniformMatrix4fv(u.mvp, false, G.sunM); gl.bindVertexArray(G.boxes); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, G.nb); u = use(G.flatDrum); gl.uniformMatrix4fv(u.mvp, false, G.sunM); gl.bindVertexArray(G.drums); gl.drawArraysInstanced(gl.TRIANGLES, 0, 162, G.nd);
    u = use(G.flatMesh); gl.uniformMatrix4fv(u.mvp, false, G.sunM); gl.bindVertexArray(G.saless); gl.drawElements(gl.TRIANGLES, data.salesI.length, gl.UNSIGNED_INT, 0);
    u = use(G.flatLeaf); gl.uniformMatrix4fv(u.mvp, false, G.sunM); gl.uniform3fv(u.right, x); gl.uniform3fv(u.up, y); gl.uniform3fv(u.eye, z.map((v, i) => c[i] + v * 1e5)); gl.bindVertexArray(G.leaves); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.nl);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
  function target(o, w, h, samples) { if (o.w === w && o.h === h && o.s === samples) return o; for (const k of ['c', 'd']) if (o[k]) gl.deleteRenderbuffer(o[k]); if (o.t) gl.deleteTexture(o.t); if (o.f) gl.deleteFramebuffer(o.f); if (o.r) gl.deleteFramebuffer(o.r); Object.assign(o, { w, h, s: samples, f: gl.createFramebuffer(), r: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), t: gl.createTexture() });
    gl.bindRenderbuffer(gl.RENDERBUFFER, o.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RG8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, o.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.d);
    gl.bindTexture(gl.TEXTURE_2D, o.t); gl.texStorage2D(gl.TEXTURE_2D, samples ? 1 : 5, gl.RG8, w, h); params(gl.TEXTURE_2D, [[gl.TEXTURE_MIN_FILTER, samples ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]); gl.bindFramebuffer(gl.FRAMEBUFFER, o.r); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); return o; }
  const main = {}, mirror = {};
  function resize(w) { const h = Math.round(w * TALL / WIDE / (view.crop[1] - view.crop[0])); if (w !== W || h !== H) { canvas.width = W = w; canvas.height = H = h; } }

  function lens(flip) { // the print's own lens, carried round the city
    const { yaw, pitch } = view, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), r = [cy, 0, -sy], f = [sy * cp, -sp, cy * cp], u = [sy * sp, cp, cy * sp], o = [0 - PIVOT[0], EYE - PIVOT[1], -DIST - PIVOT[2]], e = [0, 1, 2].map(i => PIVOT[i] + r[i] * o[0] + u[i] * o[1] + f[i] * o[2]); e[1] = Math.max(9, e[1]);
    const near = 60, far = 16000, fx = 2 * DIST / WIDE, fy = 2 * DIST / TALL, sh = 1 - 2 * LINE / TALL, k = (far + near) / (far - near), t = -2 * far * near / (far - near), M = new Float32Array(16), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let i = 0; i < 3; i++) { const s = flip && i === 1 ? -1 : 1; M.set([r[i] * fx * s, (u[i] * fy + f[i] * sh) * s, f[i] * k * s, f[i] * s], i * 4); } const x = -dot(r, e), y = -dot(u, e), z = -dot(f, e); M.set([x * fx, y * fy + z * sh, z * k + t, z], 12); const [c0, c1] = view.crop, cs = 1 / (c1 - c0), cb = cs - 1 - 2 * c0 * cs; for (let i = 0; i < 4; i++) M[i * 4] = M[i * 4] * cs + M[i * 4 + 3] * cb;
    return { M, eye: flip ? [e[0], -e[1], e[2]] : e, right: r, up: flip ? [-u[0], u[1], -u[2]] : u, horizon: (1 - LINE / TALL) + Math.tan(pitch) * DIST / TALL }; }
  function scene(o, flip) {
    const c = lens(flip), w = o.w, h = o.h, full = w / (view.crop[1] - view.crop[0]), px = full / 1728 * view.pen, unit = full / WIDE; gl.bindFramebuffer(gl.FRAMEBUFFER, o.s ? o.f : o.f); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, flip ? null : mirror.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.cast); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, G.sky);
    const begin = q => { const u = use(q); gl.uniformMatrix4fv(u.mvp, false, c.M); gl.uniform3fv(u.eye, c.eye); gl.uniform3fv(u.toSun, sun); gl.uniformMatrix4fv(u.sunM, false, G.sunM); gl.uniform1i(u.sky, 0); gl.uniform1i(u.umbra, 1); gl.uniform1i(u.mirror, 2); gl.uniform1f(u.px, px); gl.uniform1f(u.unit, unit); gl.uniform2f(u.size, w, h); gl.uniform1f(u.time, view.time); gl.uniform3fv(u.right, c.right); gl.uniform3fv(u.up, c.up); gl.uniform2fv(u.hands, view.hands || [99, 99]); gl.uniform1f(u.horizon, c.horizon * h); return u; };
    {
    begin(G.box); gl.bindVertexArray(G.boxes); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, G.nb);
    begin(G.drum); gl.bindVertexArray(G.drums); gl.drawArraysInstanced(gl.TRIANGLES, 0, 162, G.nd);
    begin(G.sales); gl.bindVertexArray(G.saless); gl.drawElements(gl.TRIANGLES, data.salesI.length, gl.UNSIGNED_INT, 0);
    begin(G.leaf); gl.bindVertexArray(G.leaves); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.nl);
    begin(G.land); gl.bindVertexArray(G.lands); gl.drawElements(gl.TRIANGLES, data.landI.length, gl.UNSIGNED_INT, 0);
    }
    if (!flip) { begin(G.sea); gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (!flip) { gl.depthMask(false); { const u = begin(G.lap); gl.uniform1f(u.eyeY, c.eye[1]); gl.uniform1f(u.slide, view.yaw); gl.uniform2f(u.lensz, 16060 / 15940, -2 * 16000 * 60 / 15940); gl.uniform2fv(u.crop, view.crop); gl.bindVertexArray(G.empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 24, 11500); } begin(G.edge); gl.bindVertexArray(G.boxes); gl.drawArraysInstanced(gl.TRIANGLES, 0, 72, G.nb); gl.depthMask(true); }
    begin(G.beam); gl.bindVertexArray(G.beams); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.nm); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.r); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }
  function draw() {
    if (!G) setup(); if (!G.cast) shadows(); target(mirror, W >> 1, H >> 1, 0); target(main, W, H, 4); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
    scene(mirror, true); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mirror.t); gl.generateMipmap(gl.TEXTURE_2D); scene(main, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); const u = use(G.print); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, main.t); gl.uniform1i(u.tone, 0); gl.uniform2f(u.size, W, H); gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
  // Compiling is left to the driver's own threads; nobody waits for it.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const ready = () => { if (gl.isContextLost()) return false; if (!G) setup(); return !parallel || Object.values(G).every(o => !o?.p || gl.getProgramParameter(o.p, parallel.COMPLETION_STATUS_KHR)); };
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { G = null; for (const o of [main, mirror]) for (const k in o) delete o[k]; });
  return { gl, view, draw, resize, ready };
}

const NAME = 'The Golden Gate Bridge and San Francisco. Drag or use the arrow keys to look around it.';
const file = path => { const u = new URL(path, import.meta.url); u.search = new URL(import.meta.url).search; return u.href; };
const WEST = -.55, EAST = .16, HOME = .085, UP = .125; // further east and the near span would cross downtown

// The still city is on the page first. The live one is prepared out of sight,
// takes the very same pose, and only then stands in for it.
export function mount(strand) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement, bay = strand.parentElement, still = strand.querySelector('.city-still');
  let scene = null, canvas = null, hold = null, worker = null, dead = false, near = false, raf = 0, last = 0, shown = false, tier = 0, slow = 0, crawl = 0, frames = -30, grip = null, dragged = false, rest = 9, vy = 0, vp = 0, drawn = '';
  const LIMIT = [4096, 2600, 1900];
  const wanted = () => near && !dead && !calm.matches && !document.hidden;
  function fail(e) { if (e) console.warn('city', e); dead = true; stop(); worker?.terminate(); canvas?.remove(); hold?.remove(); strand.removeAttribute('data-live'); scene?.gl.getExtension('WEBGL_lose_context')?.loseContext(); scene = null; }
  function wake() { if (!wanted()) return stop(); if (scene) return start(); if (worker) return; if (!('DecompressionStream' in window)) return void (dead = true);
    worker = new Worker(file('./city-worker.js')); worker.onerror = () => fail('worker'); worker.onmessage = e => { worker.terminate(); if (dead) return; if (e.data.error) return fail(e.data.error);
      canvas = Object.assign(document.createElement('canvas'), { className: 'city-live' }); canvas.setAttribute('aria-hidden', 'true'); canvas.addEventListener('webglcontextlost', () => fail('graphics reset')); try { scene = engrave(canvas, e.data); } catch (x) { return fail(x); } if (!scene) return fail(); (still.closest('picture') || still).after(canvas); if (wanted()) start(); };
    worker.postMessage(file('../city/city.bin')); }
  function start() { if (raf || !scene) return; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function fit() { // only the part of the city that the window shows
    const a = strand.getBoundingClientRect(), b = bay.getBoundingClientRect(), x0 = clamp((b.left - a.left) / a.width), x1 = clamp((b.right - a.left) / a.width), dpr = devicePixelRatio || 1, wide = (x1 - x0) * a.width, k = Math.min(dpr < 1.5 ? 2 : Math.min(dpr, 2.5), LIMIT[tier] / wide);
    scene.view.crop = [x0, x1]; scene.view.pen = dpr < 1.5 ? 1.05 : 1; canvas.style.left = x0 * 100 + '%'; canvas.style.width = (x1 - x0) * 100 + '%'; scene.resize(Math.round(wide * k)); }
  // Nothing here moves by itself. The water stirs only while the view is being turned.
  function move(dt) {
    const v = scene.view; if (grip && dragged || Math.abs(vy) + Math.abs(vp) > .002) v.time += dt;
    if (grip) { rest = 0; return; } rest += dt;
    v.yaw += vy * dt; v.pitch += vp * dt; const f = Math.exp(-dt * 2.6); vy *= f; vp *= f; const edge = clamp(v.yaw, WEST, EAST); if (edge !== v.yaw) { v.yaw = mix(edge, v.yaw, Math.exp(-dt * 7)); vy *= Math.exp(-dt * 9); } v.pitch = clamp(v.pitch, 0, UP);
    // Left alone it goes back to its own view and stands there. The view itself never sways.
    if (rest > 2.4) { const pull = 1 - Math.exp(-dt * 1.1 * ease((rest - 2.4) / 1.6)); v.yaw -= v.yaw * pull; v.pitch += (HOME - v.pitch) * pull; if (Math.abs(v.yaw) < 1e-4) v.yaw = 0; if (Math.abs(HOME - v.pitch) < 1e-4) v.pitch = HOME; }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!bay.offsetWidth || !scene.ready()) return; const lag = last ? (now - last) / 1000 : 0, gap = Math.min(.25, lag || .016); last = now;
    // Several long frames running: the drawing serves this machine better.
    if (shown && lag) { crawl = lag > .07 ? crawl + (lag > .3 ? 2 : 1) : Math.max(0, crawl - 1); if (crawl >= 5) return fail('slow device'); }
    // Slow means most frames of the last two seconds, never one long pause.
    if (shown && ++frames > 0) { slow += gap > .024 ? 1 : 0; if (frames >= 110) { if (slow > 75) { if (++tier >= LIMIT.length) return fail('slow device'); frames = -20; } else frames = 0; slow = 0; } }
    if (shown) { move(Math.min(.05, gap)); }
    scene.view.hands = sfTime();
    fit(); const v = scene.view, mark = [v.yaw, v.pitch, v.time, canvas.width, ...v.crop, ...v.hands].map(q => q.toFixed(4)).join(); if (mark === drawn) { if (shown && !grip && !v.yaw && v.pitch === HOME && Math.abs(vy) + Math.abs(vp) < .002) stop(); return; } drawn = mark;
    try { scene.draw(); } catch (e) { return fail(e); }
    if (!shown) { shown = true; hands(); requestAnimationFrame(() => strand.setAttribute('data-live', '')); }
  }
  function hands() {
    hold = Object.assign(document.createElement('button'), { type: 'button', className: 'city-hold' }); hold.setAttribute('aria-label', NAME); bay.append(hold);
    hold.addEventListener('click', e => { if (dragged) { dragged = false; e.preventDefault(); } });
    hold.addEventListener('pointerdown', e => { if (e.button) return; dragged = false; start(); grip = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, at: e.timeStamp }; });
    hold.addEventListener('pointermove', e => { if (grip?.id !== e.pointerId) return; if (!dragged && Math.hypot(e.clientX - grip.x, e.pointerType === 'mouse' ? e.clientY - grip.y : 0) > 5) { dragged = true; hold.setPointerCapture(e.pointerId); hold.dataset.held = ''; grip.lx = e.clientX; grip.ly = e.clientY; } if (!dragged) return;
      const v = scene.view, dx = (e.clientX - grip.lx) * .95 / Math.min(innerWidth * 1.1, strand.offsetWidth), dy = e.pointerType === 'mouse' ? (e.clientY - grip.ly) * .00022 : 0, s = Math.max(4, e.timeStamp - grip.at) / 1000, past = v.yaw > EAST && dx > 0 || v.yaw < WEST && dx < 0 ? .22 : 1; v.yaw = clamp(v.yaw + dx * past, WEST - .06, EAST + .03); v.pitch = clamp(v.pitch + dy, 0, UP); vy = mix(vy, clamp(dx / s, -1.4, 1.4), .4); vp = mix(vp, clamp(dy / s, -.2, .2), .4); grip.lx = e.clientX; grip.ly = e.clientY; grip.at = e.timeStamp; });
    const drop = e => { if (grip?.id !== e.pointerId) return; if (e.timeStamp - grip.at > 90) vy = vp = 0; grip = null; delete hold.dataset.held; if (e.type === 'pointercancel') dragged = false; else setTimeout(() => { dragged = false; }); }; hold.addEventListener('pointerup', drop); hold.addEventListener('pointercancel', drop);
    hold.addEventListener('keydown', e => { const k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k) return; e.preventDefault(); start(); rest = 0; vy = clamp(vy + k[0] * .32, -1, 1); vp = clamp(vp + k[1] * .06, -.12, .12); });
  }
  const later = f => (window.requestIdleCallback || (g => setTimeout(g, 80)))(f, { timeout: 1200 });
  new IntersectionObserver(reports => { const e = reports.at(-1); near = e.isIntersecting; near && !scene ? later(wake) : wake(); }, { rootMargin: '300px' }).observe(bay);
  document.addEventListener('visibilitychange', wake); addEventListener('resize', wake);
  // The Ferry Building keeps time.
  setInterval(() => document.hidden || wake(), 30000);
  calm.addEventListener('change', () => { if (calm.matches && scene) { stop(); strand.removeAttribute('data-live'); if (hold) hold.hidden = true; } else { if (scene && shown) { strand.setAttribute('data-live', ''); hold.hidden = false; } wake(); } });
  return { get scene() { return scene; }, get tier() { return tier; } };
}
