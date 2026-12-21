// Seen from the Embarcadero. The little one's eyes are below the rail.
import {at,cut,oval,link,joint,ease,tau,tread} from './nib.js';
import {walk,step,strides,jacket} from './saunter.js';
const {sin,cos,PI}=Math;
const size=1.74, mark=1321, stop=10.62, leave=4.76;
const cue=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>cue(t,a,b)*cue(t,d,c);
const mix=(a,b,k)=>a+(b-a)*k;
const pt=(x,y)=>({x,y});
const between=(a,b,k)=>pt(mix(a.x,b.x,k),mix(a.y,b.y,k));
const by=(v,x,y)=>pt(v.x+x,v.y+y);
const spun=(v,a,x,y)=>by(v,x*cos(a)-y*sin(a),x*sin(a)+y*cos(a));

const ramp=.92, inPace=54.6, outPace=52.7;
function walkup(t){
  const dt=t<0?t:t>leave?t-leave:0;
  const span=Math.abs(dt);
  return (dt<0?-inPace:outPace)*(span<ramp?span*span/(2*ramp):span-ramp/2);
}
const position=t=>mark-size*walkup(t-stop);
export const left=t=>position(t)-76;

// Start with the rolled heel and toe of an ordinary through step. The
// last rear shoe lands beside the front one and stays there for the lift.
function feet(t,d,child){
  const length=child?26.3:47.2;
  const scale=child?.49:1;
  const base=.149, phase=base+d/length;
  const rear=child?-5.1:-6.72;
  const land=-Math.sqrt((base-.115)*length*2*ramp/inPace);
  const push=Math.sqrt((.5-base)*length*2*ramp/outPace);
  const pace=1-pulse(t,land,.21,leave,leave+.52);
  const pose=walk(phase,length/scale,g=>{
    const s=g.ankles[1];
    if(t>land&&t<=leave){
      const u=cue(t,land,.16);
      s.x=mix(s.x,(rear-d)/scale,u);
      s.y=mix(s.y,-3,u)-2.25*sin(PI*u);
      s.angle*=1-u;
    }else if(t>leave&&t<leave+push){
      const v=(t-leave)/push,u=ease(v);
      const a=.74*sin(PI*u)-.16*u;
      s.x=mix(rear/scale,step(0,length/scale).x+(.5-base)*length/scale,ease(v**1.38))-d/scale;
      s.y=-3*cos(a)-(a>0?6.1:-2.3)*sin(a)-2.9*sin(PI*u);
      s.angle=a;
    }
    g.hip=mix(-41.55,g.hip,pace);
  });
  for(const l of pose.legs){
    l.ankle.x*=scale;l.ankle.y*=scale;
    l.socket.x*=scale*pace;
  }
  return {phase,pace,base:pose.hip*scale,legs:pose.legs};
}

function rest(t){
  const bend=pulse(t,-.06,.93,1.02,2.12);
  const load=pulse(t,.76,.985,1.02,1.38);
  const lift=cue(t,1.01,2.18),seat=cue(t,1.60,2.39);
  return {bend,load,lift,seat};
}

function adult(t,d,{bend,load,lift,seat}){
  const {legs,phase,pace,base}=feet(t,d,false);
  const swing=cos(tau*(phase-.035))*pace;
  const settle=pulse(t,1.95,2.28,2.34,2.69);
  const hip=pt(-4.82*bend-.85*seat,base+15.9*bend+1.18*load+.82*settle+.35*seat);
  for(const l of legs){
    l.socket=by(hip,l.socket.x,0);
    l.knee=joint(l.socket,l.ankle,19.9,19.6,1);
  }
  const look=pulse(t,-1.16,-.49,.91,1.85);
  const follow=pulse(t,2.51,3.22,3.98,4.55);
  const nod=pulse(t,3.63,3.85,3.86,4.18);
  const lean=.046+.458*bend-.135*seat+.017*swing;
  const gaze=.038+.45*look+.06*bend-.19*follow+.12*nod-.082*lift+.021*swing;
  const head=spun(hip,lean,1.1,-25.3);
  const shoulders=[-1,1].map(v=>spun(hip,lean,.3+v*(.88*swing+1.2*lift),-21.15));
  return {hip,legs,swing,lean,head,gaze,shoulders,bend};
}

function little(t,d,parent,{lift,seat}){
  const {legs,phase,pace,base}=feet(Math.min(t,.21),Math.min(d,0),true);
  const swing=cos(tau*(phase-.03))*pace;
  const brace=pulse(t,.55,.88,.98,1.19);
  const point=pulse(t,2.28,2.89,3.91,4.52);
  const rise=cue(t,1.01,1.97);
  const settle=pulse(t,1.62,1.99,2,2.51);
  const hip=between(pt(22.87,base+.75+1.76*brace),
    by(parent.hip,19.86-4.19*seat,-11.36-2.03*settle),rise);
  const lean=.034-.164*cue(t,1.60,2.46)+.178*point+.031*swing+.026*parent.swing*lift;
  const head=spun(hip,lean,.69,-14.53);
  const gaze=.048-.41*pulse(t,-1.58,-.985,-.26,.48)-.27*point+.106*seat+.04*swing+.038*parent.swing*seat;
  for(const [i,l] of legs.entries()){
    const side=i?-1:1,foot=l.ankle,hang=cue(t,1.01,1.72);
    l.socket=by(hip,l.socket.x+side*seat,0);
    foot.x+=22.87;
    const kick=.82+.26*side+.4*cue(t,1.18,1.95)+.07*parent.swing+
      .33*side*pulse(t,2.19,2.43,2.46,2.87);
    const calf=.09-.17*side-.43*settle+.127*parent.swing;
    const knee=spun(l.socket,-kick,0,9.75),end=spun(knee,-calf,0,9.60);
    foot.x=mix(foot.x,end.x,hang);foot.y=mix(foot.y,end.y,hang)-2.57*sin(PI*hang);
    foot.angle=mix(foot.angle,.18+.22*side+.075*parent.swing,hang);
    l.knee=joint(l.socket,foot,9.75,9.60,1);
  }
  const shoulders=[-1,1].map(v=>spun(hip,lean,.2+v*.62*swing,-11.03));
  return {hip,head,legs,swing,lean,gaze,point,shoulders};
}

// The two wrists share a contact until the hand opens. Each hand then
// moves to a separate support, one at the ribs and one under the thighs.
function arms(t,a,k){
  const open=cue(t,-.06,.73),take=cue(t,-.016,.91);
  const grip=pt(12.63+.55*a.swing,-37.95+.3*k.swing-.25*a.swing+1.42*open);
  const hold=cue(t,1.24,2.05);
  const cradle=between(by(k.hip,-4.51,-5.21),by(k.hip,2.35,4.12),hold);
  const wrist=between(by(grip,-1.06,-1.96),cradle,take);
  wrist.x-=1.95*sin(PI*take);
  const back=by(k.hip,-4.75,-9.05);
  const [fore,far]=a.shoulders;
  const sweep=.34*a.swing-.086;
  const elbow=spun(far,-sweep,0,13.5);
  const tail=spun(elbow,-sweep-.39,0,13.4);
  const reach=cue(t,.23,.89);
  const farWrist=between(tail,back,reach);
  farWrist.y-=3.44*sin(PI*reach);
  a.arms=[{seam:fore,wrist,elbow:joint(fore,wrist,13.5,13.4,-1)},
    {seam:far,wrist:farWrist,elbow:joint(far,farWrist,13.5,13.4,-1)}];
  a.take=take;a.hold=hold;
  const [front,behind]=k.shoulders;
  front.x+=k.point;
  const reachOut=pulse(t,.53,.99,1.24,1.94);
  const warm=cue(t,1.56,2.06);
  const aim=by(front,13.5,-4.43-.67*pulse(t,2.92,3.24,3.25,3.61));
  const relax=by(front,3.52+2.51*warm,11.22-.43*a.swing);
  const free=between(by(grip,.74,1.28),relax,open);
  free.x-=1.74*sin(PI*open);
  free.y+=3.85*sin(PI*open);
  const arm=between(between(free,by(front,8.2,1.34),reachOut),aim,k.point);
  const childElbow=spun(behind,-.41*k.swing,0,7.54);
  const childWrist=spun(childElbow,-.41*k.swing-.42,0,7.2);
  const hug=between(childWrist,by(behind,-11.41,1.63),cue(t,.32,1.34));
  k.arms=[{seam:front,wrist:arm,elbow:joint(front,arm,7.55,7.2,1-2*cue(t,.18,.55))},
    {seam:behind,wrist:hug,elbow:joint(behind,hug,7.55,7.2,1)}];
}

function walkTogether(t){
  const time=t-stop,d=walkup(time),cues=rest(time);
  const a=adult(time,d,cues);
  const k=little(time,d,a,cues);
  arms(time,a,k);
  return {a,k};
}

const palettes=[
  {ink:'#e5c592',line:'#927351',shade:'#231b15',cloth:'#4c3928',heavy:'#34271c',skin:'#63482e',hair:'#1e1914',paper:'#836543',wool:'#9b784d',gleam:'#f5c67a'},
  {ink:'#523017',line:'#865836',shade:'#816142',cloth:'#d2b493',heavy:'#ad8057',skin:'#f0d4ac',hair:'#694226',paper:'#fdf2df',wool:'#f0e0c6',gleam:'#fff3da'}
];

function peaCoat(c,p,a,wind){
  at(c,a.hip.x,a.hip.y,a.lean,()=>{
    // The front panels ride up on the thighs as the knees bend.
    // The back vent falls independently of the forward-leaning chest.
    const b=a.bend,front=8.4-9.97*b,tail=9.16+3.04*b;
    c.save();
    c.beginPath();
    c.moveTo(-6.3,-22);c.quadraticCurveTo(-3,-24,2,-23);
    c.quadraticCurveTo(7,-23,8,-19);c.lineTo(8.7,-10);
    c.quadraticCurveTo(8.4,-6,9.51+2.19*b,front-3.38);
    c.lineTo(10.38+1.2*b,front);
    c.bezierCurveTo(8,front+1.23,4,7-8.4*b,.27,8.84-5.59*b);
    c.quadraticCurveTo(-3,8.81-3*b,-3.76,8.9-.5*b);
    c.quadraticCurveTo(-5,tail-.28,-8.89+2*b,tail);
    c.quadraticCurveTo(-7.95,3.3,-8.48,1);c.lineTo(-8.2,-12);
    c.bezierCurveTo(-8.7,-16,-9,-19,-6.3,-22);
    c.closePath();c.fillStyle=p.heavy;c.fill();c.lineWidth=.91;c.stroke();
    c.clip();
    cut(c,'M-8.1-16L-3-20M-8-14L-1-19M-8-12L-2-17M-8-10L-3-14M-8-8L-2-13M-8-6L-1-11M-8-4L-2-9M-8-2L-3-6M-8 0L-4-3M-8 2L-2-3M-8 4L-1-1M-8 6L-1 1M-8 8L-1 3M-6 8L-2 5M-2 8L1 6M3 8L7 5M6 8L9 6',.45,null,p.line);
    cut(c,'M-7-5L-5-1L-6.5 7M-4-3L-2-2M8-7L6-8M8-4L6-3M-7-20Q-5-17-6-13M-2-1L2-4L3-2L-1 0Z',.57);
    cut(c,'M-3-21L4-13L6-21L7-16L5-11L6 8M2-18L1-14L5-11M5-9L7-11',.72);
    for(let i=0;i<3;i++){
      oval(c,4,-8+4*i,.59,.64,.32,p.shade);
      oval(c,7.16,-8+4*i,.52,.59,.32,p.shade);
    }
    c.beginPath();
    c.moveTo(-8.9+2*b,tail-2);
    c.bezierCurveTo(-4.6,tail-2.7,-4,7.2-2.4*b,.25,7.08-5.59*b);
    c.quadraticCurveTo(4,6-9.02*b,10.32+1.2*b,front-1.8);
    c.lineWidth=.6;c.stroke();
    if(b>0){
      c.globalAlpha=b;
      cut(c,'M-7 10L-5 6M-7 7L-4 4M-7 4L-3 2M-8 1L-5 .4M-4-1L2-3M3-4L8-5',.6);
    }
    c.restore();
    at(c,-5,-23,-wind,()=>{
      cut(c,'M1-2Q-4-2-5 1L-10 3L-11 7L-8 6L-6 5Q-1 4 1 1Z',.78,p.wool);
      cut(c,'M-4 .6Q-5 3-9 4M-3 2L-7 5M-9 3L-10 6M-8 3L-9 5M-10 7L-11 8M-9 6L-10 8M-8 6L-9 7',.51);
    });
    cut(c,'M-6-25L2-26L6-24L7-22Q6-20 3-20L-5-20Q-8-22-6-25Z',.88,p.wool);
    cut(c,'M-5-24L-6-22M-3-23L-4-21M-1-23L-2-21M1-23L0-21M3-24L2-22M4-22L6-23M-3-23Q1-22 5-24',.42,null,p.line);
  });
}

function cap(c,p,a,sun){
  at(c,a.head.x,a.head.y,a.gaze,()=>{
    cut(c,'M-3 1L-4-4L-4-8Q-3-12 2-11Q6-10 5-6L5.6-5L5.3-4L6.7-2.7L5.6-2.2L5.2-.4Q5 1 2.9.7L2.2 2L-.3 2Z',.81,p.skin);
    cut(c,'M-4-2Q-6-4-5-7L-5.7-9L-2-11L3-10L3.2-7L2-5L1.2-4.5Q-1-5-1-3L-.2-.9Z',.68,p.hair);
    cut(c,'M-1.2-2Q-.6-5.7 1-4L1.4-2.8L1-1Q0-.4-1-2Z',.49,p.skin);
    cut(c,'M2.8-5.5L4.7-5.7M3.4-4.5L4.4-4.6M4.4-.9L5.4-1M1-.1L3 .5M-.2-2.5L.6-3.1',.47);
    cut(c,'M-5.9-7C-6.9-10-4-13.1-.3-13.2Q4-13.7 5.6-10.2L6.3-8.8Q7.7-8.7 8.3-8.1Q6.7-7 3-7.2L-5.4-6Z',.97,p.heavy);
    cut(c,'M-5-7Q-1-9.7 6-8.9M-4-11Q-.9-13 2-11M-3-8L-.6-11M-4.4-8.5L-2.6-11.4M0-9L1.8-11M2.8-9.6L4-10.6',.49);
    if(sun>.02){c.globalAlpha=sun;cut(c,'M-6-8Q-6-12 0-13M4-8.8L7-8',.78,null,p.gleam);}
  });
}

function duffel(c,p,k){
  at(c,k.hip.x,k.hip.y,k.lean,()=>{
    cut(c,'M-5.7-10.1Q-4-14 .3-13Q5-13 5.6-9L6.6-2L7.1 3.3Q3.9 5.3-.4 5Q-5.3 5-6.7 3.8L-5.9-4Z',.9,p.paper);
    cut(c,'M-6-6L-2-10M-5.6-4L-.3-9M-5.5-2L-.4-6.6M-6 .2L-.3-4.3M-6 2L-.3-2.6M-5 3.7L-.8 .4M-3 4L-.3 1.6M0 4L2.1 2M3 4L5 2',.46,null,p.line);
    cut(c,'M4-10L4.9 3M-6 2Q1 3.3 6.6 1.8M-.5-1L2-2M2-8L5.7-8M2.2-4.8L5.8-4.8',.54);
    cut(c,'M-4-9Q-9-10-8-15Q-6-16-3-15L2-15L5.4-13L6-10.7Q1-12-4-9Z',.93,p.cloth);
    cut(c,'M-7-14Q-7-11-2-12M-5-10L-2-13M-3-11L0-14M1-12L3-14M2-12L4-13',.48);
  });
}

function bonnet(c,p,k,sun){
  at(c,k.head.x,k.head.y,k.gaze,()=>{
    cut(c,'M-4-2L-4-5Q-4-10 .6-10Q5-10 5-5L6.1-3.6L5-3Q5-.1 2 .1L2 1L-1 1Z',.84,p.skin);
    cut(c,'M-4.5-5.5Q-5 1-1.3-.1Q-.2-.3-.1-3L1-5Z',.64,p.hair);
    cut(c,'M-1-2Q-1.9-4-.4-4.1Q.7-3.7.1-1.8M2.6-5L4.4-5.1M2.9-4.2L3.8-4.2M3.2-1.4L4.4-1.6',.52);
    at(c,-.9,-11.8,.17*k.swing+.055*k.point,()=>{
      cut(c,'M-2-.4Q-2.8-2.2-1.5-2.7Q-1-4 .2-3.1Q1.7-3.6 2-2.2Q3-1 1.1.3L-.6.8Z',.69,p.wool);
      cut(c,'M-1.4-1L.3-2.5M0-.4L1.5-1.9',.46);
    });
    cut(c,'M-5.6-4.7Q-6.8-10.7-2.4-12Q2-13 4.1-10Q5.8-8.7 5.3-6Z',.94,p.paper);
    cut(c,'M-4.6-6Q-5-10-2-11M-3-7Q-3-10-1-11M-1-7Q-1-10 .5-11M1.3-7L1.5-10.6M3.3-7.4L3.1-9.4',.49,null,p.line);
    cut(c,'M-6.1-6.4Q-1-8.5 5.6-8.1L6-6Q1-6.3-5.7-4Z',.83,p.heavy);
    cut(c,'M-4.8-6L-4.6-5M-3.2-6.7L-3-5.5M-1.4-7L-1.1-5.7M.4-7L.6-6M2-7.4L2.4-6.3M3.7-7.7L4-6.5',.51,null,p.wool);
    if(sun>.02){c.globalAlpha=sun;cut(c,'M-5.4-7Q-5.2-11-1-12M2-7.6L5.3-7.7',.73,null,p.gleam);}
  });
}

function stocking(c,p,l,near){
  const {socket,knee,ankle}=l;
  const field=near?p.heavy:p.shade;
  at(c,ankle.x,ankle.y,ankle.angle,()=>{
    cut(c,'M-1.35-2L1.1-2L1.7-.4Q3.8-.2 4.1.8L3.3 1.47H-1.4Z',.69,p.hair);
    cut(c,'M-1.15.3L3 .52M1-1.2L.1-.71',.43,null,p.wool);
  });
  link(c,knee,ankle,()=>{
    cut(c,'M-2-.7L2 .1L2.1 5L1.95 9.7L-1.86 9.7L-2.31 5Z',.74,field);
    cut(c,'M-1.5 2L.5.1M-1.5 4L1 2M-1.6 6L1 4M-1.65 7.8L1 5.6',.44,null,p.line);
    cut(c,'M-2 7.6L2 7.6V9.6H-2Z',.56,p.wool);
  });
  link(c,socket,knee,()=>{
    cut(c,'M-2.8-2L2.97-2L2.32 8Q2.6 11.9-2 10L-2.8 5Z',.81,field);
    cut(c,'M-1.8 4L1 2M-1.8 6L1.6 3.5M-1.8 8L1 6M-1.4 9.2L1 7.3',.4);
  });
}

function sleeve(c,p,arm,near,point,grasp){
  const {seam,elbow,wrist}=arm;
  const field=near?p.paper:p.cloth;
  const direction=Math.atan2(elbow.x-wrist.x,wrist.y-elbow.y);
  const mitten=mix(direction,-2.84,grasp);
  at(c,wrist.x,wrist.y,mix(mitten,-1.93,point),()=>{
    cut(c,'M-.99-.3Q-1.7.9-1.3 2.3Q-.5 3.6.9 2.86L1.41 1.4L1-.19Z',.76,p.heavy);
    cut(c,'M-1 1.6Q-2.4 1.6-1.6.5M-.61.2L1.1.5',.48);
    if(point>.3)at(c,-.47,2.28,(1-point)*1.83,()=>cut(c,'M0 0L-.05 2.48',1.12));
  });
  link(c,elbow,wrist,()=>{
    c.scale(1,Math.hypot(wrist.x-elbow.x,wrist.y-elbow.y)/7.2);
    cut(c,'M-2-.5Q-2.4 2-1.5 7.2H1.56L2.1 1.1L1.7-1Z',.83,field);
    cut(c,'M-1.5 1.7L1.2.7M-1.6 3L1 2.1M-1.4 4.6L.83 3.7M-1.51 5.8L1.65 5.8',.48);
  });
  link(c,seam,elbow,()=>{
    c.scale(1,Math.hypot(seam.x-elbow.x,seam.y-elbow.y)/7.55);
    cut(c,'M-2-.7Q-1.5-2.6.4-2.2Q2.6-2.1 2.47 2L2.1 6.8Q2 9.5-1.8 8L-2.44 2Z',.86,field);
    cut(c,'M-1.83.6L.08-.82M-1.8 2L.62.4M-1.51 4L1 2.04M-1.24 6L.47 4.6M-.55 7.21L1 6.5',.43,null,p.line);
  });
}

function glove(c,p,a,index){
  const {wrist,elbow}=a.arms[index];
  const dir=index?Math.atan2(elbow.x-wrist.x,wrist.y-elbow.y):mix(-.48,-1.55,a.take)-.71*a.hold;
  at(c,wrist.x,wrist.y,dir,()=>{
    cut(c,'M-1.42-.5L1.44-.5Q1.97 1.12 1.8 3.1L.65 4.47Q-.8 4.8-1.2 3.75L-1.77 2.4Z',.77,p.skin);
    cut(c,'M-1.24 1.3L-.4 2.82M.25 3.01L.74 3.87M1.2 2.7L1.63 2.28',.43);
  });
}

function shade(c,day,{ankle},s){
  const a=ankle.angle,pivot=a>0?6.1:-2.3;
  const clearance=-ankle.y/s-pivot*sin(a)-3*cos(a);
  tread(c,day,ankle.x+s*(2+2*sin(a)),.03,4.8*s,2*s,ease(1-clearance/2.65));
}

export function lookout(c,t,day,lantern){
  const x=position(t),light=lantern(x,day);
  const {a,k}=walkTogether(t),p=palettes[+day];
  c.save();
  c.translate(x,673);
  c.scale(-size,size);
  c.lineCap=c.lineJoin='round';c.strokeStyle=p.ink;
  for(const leg of a.legs)shade(c,day,leg,1);
  for(const leg of k.legs)shade(c,day,leg,.49);
  strides(c,p,a.legs[1],false);
  glove(c,p,a,1);jacket(c,p,a.arms[1],p.heavy,false);
  strides(c,p,a.legs[0],true);
  cap(c,p,a,light);
  peaCoat(c,p,a,-.18-.062*sin(5*t)-.05*sin(8.5*t-.7)+.27*a.bend);
  sleeve(c,p,k.arms[1],false,0,0);
  stocking(c,p,k.legs[1],false);
  stocking(c,p,k.legs[0],true);
  duffel(c,p,k);
  bonnet(c,p,k,light);
  glove(c,p,a,0);jacket(c,p,a.arms[0],p.heavy,true);
  sleeve(c,p,k.arms[0],true,k.point,1-cue(t-stop,-.03,.26));
  c.restore();
}
