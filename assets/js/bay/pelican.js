// Bay print, 2,172 by 724. A local perspective camera follows the
// bird along the waterfront. World distances are in centimetres.
const {sin,cos,PI,hypot}=Math;
const tau=2*PI;
const mix=(a,b,u)=>a+(b-a)*u;
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const at=(t,a,b)=>ease((t-a)/(b-a));
const pass=(t,a,b,c,d)=>at(t,a,b)*at(t,d,c);
const horizon=448,eye=133,lens=998;
const strike=5.39;
const xAt=t=>2286-171*t-5.4*Math.max(0,t-6)**2;
export const left=t=>Math.floor(xAt(t))-136;
const colors=[
  {ink:'#dabb88',dark:'#211a15',shadow:'#493427',feather:'#886747',bar:'#ae895a',fine:'#65462e',paper:'#cfaf7e',brass:'#cd8a46',white:'#ffe9c9'},
  {ink:'#43291b',dark:'#3b271e',shadow:'#553622',feather:'#a57f5e',bar:'#debe8e',fine:'#865636',paper:'#f8e8c9',brass:'#c77934',white:'#fff9ea'}
];

function bone(A,length,sweep,rise){
  const span=length*cos(rise);
  return {f:A.f+span*sin(sweep),u:A.u+length*sin(rise),s:A.s+span*cos(sweep)};
}
function wingBones(side,q,beat,bank){
  const a={f:10,u:6,s:10};
  const b=bone(a,27,-.45+.13*q*cos(beat),.17+q*.72*sin(beat)-side*bank);
  const c=bone(b,32,.35-.18*q*cos(beat-.54),-.07+q*.89*sin(beat-.62)-side*bank);
  const d=bone(c,53,-.37-.22*q*cos(beat-1.17),.045+q*1.06*sin(beat-1.18)-side*bank);
  return [a,b,c,d];
}
function project(a,side,p){
  const f=p.f*cos(a.pitch)-p.u*sin(a.pitch);
  const u=p.f*sin(a.pitch)+p.u*cos(a.pitch);
  const lateral=side*p.s;
  const z=a.depth-f*sin(a.bearing)-lateral*cos(a.bearing);
  const k=lens/z;
  return [a.x+k*(-f*cos(a.bearing)+lateral*sin(a.bearing)),horizon+k*(eye-a.altitude-u),k,a.altitude+u];
}

export function skim(t){
  const x=xAt(t);
  const scale=1.21*(.593+.112*at(t,1.62,5.31)+.361*at(t,6.83,12.05));
  const depth=lens/scale;
  const stroke=pass(t,.34,.97,1.64,2.27)+pass(t,6.91,7.62,9.43,10.14);
  const beat=tau*(1.48*t+.06*sin(2.29*t));
  const touch=pass(t,3.41,strike,strike,6.72);
  const drift=pass(t,2.29,4.1,5.68,6.93);
  const lift=pass(t,7,8.21,10.35,11.62);
  const bank=.16+.35*touch-.34*lift+.17*pass(t,9.67,10.13,10.82,11.52)+.08*sin(1.96*t)*stroke-.39*pass(t,10.67,11.19,11.32,11.91);
  const pitch=.027+.184*lift-.044*drift+.031*stroke*cos(beat-.38);
  const bearing=.21+.14*drift+.25*lift-.09*at(t,10.34,12.31);
  const wings=[wingBones(-1,stroke,beat,bank),wingBones(1,stroke,beat,bank)];
  const a={x,scale,depth,pitch,bearing,bank,wings,beat,drift,stroke,touch,lift};
  const tip=wings[1][3];
  const brush=-(tip.f*sin(pitch)+tip.u*cos(pitch));
  const climb=mix(47+33*at(t,2.4,.61),brush+2.3*(1-touch),touch)
    +25*pass(t,.41,.78,1.51,2.48)+124*at(t,6.55,8.86)+94*at(t,8.38,10.59)+95*at(t,10.36,12.11)
    +2.15*stroke*sin(beat-.31);
  const altitude=mix(climb,eye-(164-climb)/1.21,at(t,7.72,8.97));
  a.y=horizon+scale*(eye-altitude);
  a.altitude=altitude;
  a.joints=wings.map((bones,i)=>bones.map(b=>project(a,i?1:-1,b)));
  return a;
}

const paths=new Map();
function stroke(c,d,fill,ink,w=1){
  let p=paths.get(d);
  if(!p)paths.set(d,p=new Path2D(d));
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(ink){c.strokeStyle=ink;c.lineWidth=w;c.stroke(p);}
}
function finish(c,fill,ink,w=1){
  if(fill){c.fillStyle=fill;c.fill();}
  if(ink){c.lineWidth=w;c.strokeStyle=ink;c.stroke();}
}
function eyelet(c,x,y,w,h,fill){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}

// Project the forearm and hand separately. A little chord remains
// visible when the feathers roll edge-on during the recovery.
function wing(c,p,a,near){
  const [root,elbow,wrist,end]=a.joints[+near].map(([x,y])=>[(x-a.x)/a.scale,(y-a.y)/a.scale]);
  const point=(A,B,u)=>[mix(A[0],B[0],u),mix(A[1],B[1],u)];
  const offset=(P,x,y)=>[P[0]+x,P[1]+y];
  const curve=(A,B,C,t)=>point(point(A,B,t),point(B,C,t),t);
  const thickness=8.2+3.8*a.stroke*cos(a.beat-.1);
  const back=offset(elbow,19,thickness);
  const joint=offset(wrist,26.7,thickness+1.5);
  const fan=offset(point(wrist,end,.74),21.6,thickness*.84);
  const inner=u=>curve(root,elbow,wrist,u);
  const outer=u=>curve(offset(root,23.5,16.8),back,joint,u);
  const tips=u=>curve(end,fan,joint,u);
  const silver=near?p.feather:p.shadow;
  // A narrow web underlies the separated outer fingers.
  c.beginPath();c.moveTo(...root);
  c.quadraticCurveTo(...elbow,...wrist);
  c.lineTo(...point(wrist,end,.67));c.lineTo(...point(wrist,tips(.52),.82));
  c.lineTo(...joint);c.quadraticCurveTo(...back,...outer(0));c.closePath();
  finish(c,p.dark,p.ink,1.32);
  function feather(A,B,w,fill,tip){
    const d=hypot(A[0]-B[0],A[1]-B[1])||1;
    const f=(t,q)=>[mix(A[0],B[0],t)+w*q*(B[1]-A[1])/d,mix(A[1],B[1],t)-w*q*(B[0]-A[0])/d];
    c.beginPath();c.moveTo(...A);
    c.bezierCurveTo(...f(.27,1),...f(.79,1.28),...f(.98,.37));
    c.quadraticCurveTo(...f(1.07,.04),...B);
    c.bezierCurveTo(...f(.86,-.73),...f(.29,-.98),...A);
    finish(c,fill,p.ink,.76);
    c.beginPath();c.moveTo(...f(.28,.08));c.quadraticCurveTo(...f(.58,.29),...f(.91,.12));
    finish(c,null,tip?p.feather:p.dark,.63);
  }
  for(let i=0;i<9;i++){
    const u=i/8;
    const base=point(wrist,end,.26*(1-u));
    feather(base,tips(u),3.68-.71*cos(u*PI),p.dark,true);
  }
  for(let i=11;i>=0;i--){
    const u=i/11;
    feather(inner(u),outer(u),3.63,p.shadow,false);
  }
  // Scalloped coverts lie across the darker flight feathers.
  c.beginPath();c.moveTo(...offset(root,0,5));
  c.quadraticCurveTo(...offset(elbow,-1,-2.43),...offset(wrist,-1,-1.78));
  c.quadraticCurveTo(...offset(point(wrist,end,.27),-.32,-.53),...point(wrist,end,.41));
  c.quadraticCurveTo(...offset(wrist,8,3),...point(wrist,joint,.66));
  for(let i=9;i>=0;i--){
    const u=i/10;
    c.quadraticCurveTo(...point(inner(u+.052),outer(u+.052),.89),...point(inner(u),outer(u),.66));
  }
  c.closePath();finish(c,silver,p.ink,1.09);
  c.beginPath();
  for(let i=0;i<17;i++){
    const u=i/18,v=point(inner(u),outer(u),.59+.06*sin(i*4.58));
    c.moveTo(...inner(u));c.quadraticCurveTo(...point(inner(u+.07),v,.55),...v);
  }
  finish(c,null,near?p.bar:p.feather,.88);
  c.beginPath();c.moveTo(...offset(root,-1,3.17));
  c.quadraticCurveTo(...offset(elbow,-2,-2),...offset(wrist,-1,-1.78));
  c.quadraticCurveTo(...offset(elbow,1.6,4.32),...offset(root,3.26,7.6));
  finish(c,near?p.paper:p.feather,p.ink,.87);
}

function body(c,p,a){
  c.save();c.rotate(a.pitch);c.scale(cos(a.bearing),1);
  // Short fan tail, tucked feet and a broad, dark belly.
  stroke(c,'M21-5Q41-6 55-4L51-1L56 1L52 3.5L55 5L46 7.4L44 8L25 7Z',p.shadow,p.ink,1.64);
  stroke(c,'M28-2L51-2M29 .61L49 1.57M31 2L47 5',null,p.feather,1.26);
  stroke(c,'M12 11Q23 10 33 8L42 10L36 11L39 13L31 12L19 15',p.dark,p.ink,1.21);
  stroke(c,'M-37-9C-27-16-19-15-9-14Q8-14 19-9Q31-5 42-2Q35 6 23 12C8 19-12 21-26 17Q-37 14-37-9Z',p.shadow,p.ink,1.89);
  stroke(c,'M-23 2Q-3 16 33 4C19 16-4 21-23 16Q-32 14-35 6Z',p.dark,null);
  c.beginPath();
  for(let i=0;i<24;i++){
    const x=i*2.07-27,y=10+2.33*sin(i*13.7);
    c.moveTo(x,3+.73*cos(i*4));c.quadraticCurveTo(x+3.45,10,x+8.33,y);
  }
  finish(c,null,p.feather,.84);
  // Folded neck with the nape resting on the shoulders.
  stroke(c,'M-23-13Q-34-20-36-11C-40-7-45 3-39 10Q-35 16-27 16Q-30 8-26 3Q-15-4-10-11Q-13-22-24-25Z',p.dark,p.ink,1.1);
  stroke(c,'M-44-1C-45 4-41 11-35 13Q-37 10-34 7Q-29 6-18-4Q-14-8-10-10Q-19-19-22-20Z',p.paper,p.ink,1.3);
  stroke(c,'M-39 4Q-41 9-36 11M-32 2L-39 5M-29 2L-36 6M-27 3L-35 7M-26 6L-29 13M-20 4L-27 11M-18 4L-25 13',null,p.fine,.97);
  c.save();c.translate(-35.1,-14.2);
  c.rotate(-.11-.063*a.drift-.067*a.stroke*cos(a.beat));
  stroke(c,'M-9-6Q-4-15 7-13Q13-12 19-5L23 2L20 1L22 6L18 4L20 7Q11 3 4 4Q-6 7-11 3Z',p.paper,p.ink,1.53);
  stroke(c,'M-8-8Q-.51-16 8-11Q14-8 16-3Q8-7 3-6Q-3-4-8-8Z',p.brass,null);
  stroke(c,'M2-10L11-8M9-5L13-3M6-4L15 .6M9-1L17 3M10 .6L17 4M3-.41L11 1.71',null,p.feather,.84);
  // Gular pouch, upper mandible and the hook at the tip.
  stroke(c,'M-10-2C-14 .2-35 4-56 12Q-52 15-42 15C-24 15-14 14-7 9Q-.51 6 3 1Z',p.brass,p.ink,1.68);
  stroke(c,'M-51 12Q-24 13-5 3Q-15 9-36 13Z',p.fine,null);
  stroke(c,'M-9-5Q-27-.7-51 7Q-59 9-58 13Q-56 15-55 12Q-25 6-4 .04Z',p.paper,p.ink,1.23);
  stroke(c,'M-48 8Q-20 1-11-3M-4 4L-12 8M-4 6L-11 10',null,p.fine,.88);
  stroke(c,'M4-2.41Q9-2.05 14 3M3 1Q7 1 11 3M6 2.79L10 4.91M-2 3L-3.47 5.63M-1.2 4L-2.11 6.03M-4 1.21L-7 3.03',null,p.fine,.7);
  stroke(c,'M-9-6Q-5-9 1-5Q-3 2-9-1Z',p.dark,p.dark,.84);
  eyelet(c,-4.51,-3.43,2.03,2.08,p.brass);
  eyelet(c,-4.53,-3.45,1.32,1.51,p.dark);
  eyelet(c,-5.1,-4.11,.61,.6,p.white);
  c.restore();c.restore();
}

function glints(c,p,a,t){
  // Project the inverted shape analytically. Only the lowest parts
  // reach the short visible band of water in front of the railing.
  c.save();
  function ripple(x,y,r,ink,alpha){
    if(y>584||y<457||r<=0)return;
    c.fillStyle=ink;c.globalAlpha=alpha;
    c.beginPath();c.moveTo(x-r,y);c.lineTo(x-.23*r,y-1.15);
    c.lineTo(x+r,y+.05);c.lineTo(x+.37*r,y+1.17);c.fill();
  }
  const body=horizon+a.scale*(eye+a.altitude);
  for(let i=0;i<8;i++){
    const y=body+i*3.75-11.82;
    ripple(a.x+13.6*sin(i*4.22+t*1.6),y,(31-1.84*i)*(.88+.16*cos(i*13.46-t)),i%3?p.ink:p.feather,.52);
  }
  for(const wing of a.joints){
    for(let i=0;i<20;i++){
      const u=i/20*2.95,j=Math.floor(u),A=wing[j],B=wing[j+1];
      const x=mix(A[0],B[0],u-j),h=mix(A[3],B[3],u-j);
      const y=horizon+(eye+h)*mix(A[2],B[2],u-j);
      ripple(x+4.72*sin(i*7.2+t*4),y+2*cos(x*.074-t*3.8),4.2+3.12*sin(i*15.43),p.ink,.39);
    }
  }
  c.restore();
}
const contact=skim(strike).joints[1][3];
function splash(c,p,t){
  const elapsed=t-strike;
  if(elapsed<0||elapsed>1.02)return;
  c.save();
  c.translate(contact[0],contact[1]);
  for(let i=0;i<3;i++){
    const a=(elapsed-.069*i)/.87;
    if(a<0||a>=1)continue;
    c.globalAlpha=1-a;
    const w=3.8+54.8*a,h=1.3+6.03*a;
    c.beginPath();
    c.ellipse(0,0,w,h,0,.08*PI,.82*PI);
    c.moveTo(w*cos(1.21*PI),h*sin(1.21*PI));
    c.ellipse(0,0,w,h,0,1.21*PI,1.8*PI);
    finish(c,null,i===1?p.paper:p.ink,1.44-.7*a);
  }
  for(let i=0;i<4;i++){
    const u=elapsed-i*.034;
    const h=u*(79+31*cos(i*3.39)-311*u);
    if(h<0)continue;
    c.globalAlpha=1;
    eyelet(c,-u*(54+12*i),-h,1.55,2.02,i%2?p.paper:p.ink);
  }
  c.restore();
}

// Extend the existing lamp cutouts into the sky without re-tracing
// either print. One small travelling canvas carries bird and ripple.
const apertures=new WeakMap();
export function pelican(c,t,day,opening){
  let gap=apertures.get(opening);
  if(!gap){
    gap=new Path2D(opening);
    gap.rect(0,0,2172,434);
    apertures.set(opening,gap);
  }
  c.save();
  c.clip(gap,'evenodd');
  c.lineJoin=c.lineCap='round';
  const a=skim(t),p=colors[+day];
  glints(c,p,a,t);splash(c,p,t);
  c.translate(a.x,a.y);c.scale(a.scale,a.scale);
  wing(c,p,a,false);body(c,p,a);wing(c,p,a,true);
  c.restore();
}
