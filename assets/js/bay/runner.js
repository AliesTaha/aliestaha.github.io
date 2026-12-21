import {tread,at,cut,oval,tau,ease,frame} from './nib.js';
import {course,view,move,turn,knee,end,border} from './quay.js';

const pace=2.56, stride=1.84, contact=.305;
const sides=[-1,1];
const frac=t=>t-Math.floor(t);
const step=t=>t*t*(3-2*t);
const width=.077;

// Each ankle rolls over the planted heel, then the ball of the foot.
// Successive rows of the recovery describe phase, lead, height and pitch.
function stance(s,side,p){
  const at=course(s+.209-p*stride);
  const anchor=move(at,at,side*width);
  const angle=1.08*ease((p-.135)/.17)-.09*ease(1-p/.048);
  const d=p<.1?-.064:.173;
  const ankle=move(anchor,at,0,d*(1-Math.cos(angle))+.077*Math.sin(angle),d*Math.sin(angle)+.077*Math.cos(angle));
  return {ankle,angle,axis:at,anchor,d};
}
const keys=[
  [contact],[.402,-.37,.355,1.39],[.51,-.32,.48,1.45],
  [.632,-.109,.375,1.22],[.775,.19,.221,.64],
  [.9,.313,.137,.023],[1]
];
function recovery(s,side,p){
  const i=keys.findIndex(k=>k[0]>=p);
  const field=k=>{
    const [q,x,y,a]=keys[k];
    const dist=s+(q-p)*stride;
    if(k===0||k===keys.length-1)return stance(dist,side,k===0?q:0);
    const axis=course(dist);
    return {axis,ankle:move(axis,axis,side*width,x,y),angle:a};
  };
  const a=field(i-1),b=field(i);
  const u=keys[i-1][0],v=keys[i][0],q=(p-u)/(v-u);
  const prev=i>1?field(i-2):a,next=i<keys.length-1?field(i+1):b;
  const p0=i>1?(v-u)/(v-keys[i-2][0]):0,p1=i<keys.length-1?(v-u)/(keys[i+1][0]-u):0;
  function curve(A,B,P,N){
    return A+(B-A)*step(q)+(1-q)*q*((1-q)*p0*(B-P)-q*p1*(N-A));
  }
  const ankle={};
  for(const k of ['x','y','z'])ankle[k]=curve(a.ankle[k],b.ankle[k],prev.ankle[k],next.ankle[k]);
  const yaw=ease((p-contact)/(1-contact));
  return {ankle,axis:course(s+(.209-contact*stride)+(stride*contact)*yaw),angle:curve(a.angle,b.angle,prev.angle,next.angle)};
}

export function running(distance){
  const phase=distance/stride+.218, beat=Math.cos(tau*(phase-.022));
  const axis=course(distance);
  const pelvis=turn(axis,.095*beat),chest=turn(axis,-.165*beat);
  const hip=move(axis,axis,.021*Math.sin(tau*(phase+.04)),0,.878+.052*Math.cos(2*tau*(phase+.1)));
  const shoulders=move(hip,axis,0,.063,.495);
  const legs=[],arms=[];
  for(const side of sides){
    const p=frac(phase+(side>0?.5:0));
    const foot=p<=contact?stance(distance,side,p):recovery(distance,side,p);
    const socket=move(hip,pelvis,.085*side,0,.009*beat*side);
    legs.push({...foot,socket,side,knee:knee(socket,foot.ankle,axis,.432,.431),p});
    const shoulder=move(shoulders,chest,.173*side,0,-.016*beat*side);
    const a=-.122+.52*side*Math.cos(tau*(phase+.019));
    const b=a+1.86+.14*Math.cos(tau*(phase+.063))*side;
    const elbow=move(shoulder,axis,side*.057,.29*Math.sin(a),-.29*Math.cos(a));
    const wrist=move(elbow,axis,-side*.068,.235*Math.sin(b),-.235*Math.cos(b));
    const hand=move(wrist,axis,-side*.026,.089*Math.sin(b),-.089*Math.cos(b));
    arms.push({shoulder,elbow,wrist,hand,side});
  }
  return {axis,hip,legs,arms,shoulders,chest,phase};
}

export const runner={name:'runner',place:'pier',top:1160,height:340,duration:end/pace,draw};


// All joint positions are projected first. Shapes below wrap the projected
// centre lines. Radius, unlike length, does not collapse in foreshortening.
function draw(c,t,day){
  const p=frame(c,runner,day);
  const distance=t*pace;
  const {axis,hip,legs,arms,shoulders,chest,phase}=running(distance);
  const base=view(hip),scale=base.scale/46;
  // Beyond the last lamps the path lowers to the landing, out of view.
  const descent=Math.max(0,distance-45.6);
  border(c,base.x);
  c.translate(base.x,base.y+Math.min(28,descent*descent*.72));
  c.scale(scale,scale);
  const line=Math.min(1.95,Math.max(.75,.6+.44/scale));
  const pen=(d,w=.54,fill,stroke)=>cut(c,d,w*line,fill,stroke);
  const dot=(x,y,w,h,fill)=>oval(c,x,y,w,h,.54*line,fill);
  function project(P){
    const v=view(P);
    return {x:(v.x-base.x)/scale,y:(v.y-base.y)/scale};
  }
  function link(A,B,L,fn){
    const a=project(A),b=project(B);
    const length=Math.hypot(a.x-b.x,a.y-b.y),k=Math.max(.22,length/L);
    at(c,a.x,a.y,Math.atan2(a.x-b.x,b.y-a.y),()=>{
      c.scale((hip.z/A.z+hip.z/B.z)*.5,k);
      fn();
    });
  }
  // Project the two points where the shoe rolls over the deck.
  if(distance<18){
    const depth=ease((18-distance)/8);
    for(const {ankle,axis:a,angle} of legs){
      const co=Math.cos(angle),si=Math.sin(angle);
      for(const d of [-.064,.173]){
        const sole=move(ankle,a,0,d*co-.077*si,-d*si-.077*co);
        const press=depth*ease(1-sole.y/.135);
        const f=project({...sole,y:0});
        tread(c,day,f.x,f.y,3.52*hip.z/ankle.z,2.03,press);
      }
    }
  }
  function shoe({ankle,angle,axis:a,side}){
    const co=Math.cos(angle),si=Math.sin(angle);
    const heel=move(ankle,a,0,-.064*co-.049*si,.064*si-.049*co);
    const toe=move(ankle,a,0,.173*co-.05*si,-.173*si-.05*co);
    const h=project(heel),tip=project(toe);
    const dx=tip.x-h.x,dy=tip.y-h.y;
    at(c,h.x,h.y,Math.atan2(dx,-dy),()=>{
      c.scale(hip.z/ankle.z,Math.max(.4,Math.hypot(dx,dy)/11));
      pen('M-1.8 .5Q-3.2-2.7-2.6-7.5Q-2-12.3 .9-11Q3-10.3 2.9-7Q2.1-3 2 .4Q0 2-1.8 .5Z',.72,p.paper);
      if(angle>.38){
        pen('M-1.8 .2Q-1.7-3-2.2-6Q-2.5-11 .4-11Q3-10.5 2-6L1.5-.4Q.2 1-1.8 .2Z',.52,p.cloth);
        pen('M-1-1L1-1.6M-1-2.2L1-2.9M-1-3.8L1-4.4M-1.5-6L0-5L1.7-6.4M-1.5-7.5L0-6.7L1.4-7.6M-1.4-9L0-8.3L1.5-9',.42);
      }else{
        pen('M-2-8Q0-7.5 2-8M-2-7L2-6M-2-5L2-4M-2-3L2-2',.44);
      }
    });
    if(angle<.8){
      at(c,h.x,h.y,.08*side,()=>{
        c.globalAlpha=ease((.8-angle)/.42);
        pen('M-2.1-2.8Q0-1.6 2-2.8L2.2.2Q2.4 2 .2 2Q-2 2-2.2.8Z',.56,p.cloth);
        pen('M-2 .5Q0 1.5 2 .5M-.8-1L.8-1.4M-1.3-1.8L-1.2 .5M1-1.3L1.2 .3',.4);
      });
    }
  }
  function leg(L){
    const {socket,knee,ankle}=L;
    link(knee,ankle,20,()=>{
      pen('M-2.38-.6Q-2.7 1-2.5 2Q-3.4 5-2.8 9Q-1.7 14-1.4 20Q0 21 1.7 20L2.4 12Q4 4 2.4 1Q2.7-.8 1-2L-1-2Z',.65,p.cloth);
      pen('M-1.5 1L1.5 2M-2 3L.1 2M-2.5 5L.7 3M-2.6 7L.2 5M-2.4 9L0 7M-2 11L.1 9M-1.6 13L0 11M1 11L2 6M1.6 3L2.1 4',.36,null,p.line);
      pen('M-2 15Q0 16 2 15L1.8 20Q0 21-1.9 20Z',.58,p.paper);
      pen('M-2 16.2Q0 17.2 2 16.2M-1 17L-1 19M0 17.5V19',.4);
    });
    link(socket,knee,20,()=>{
      pen('M-4.4 0Q-5 5-3.9 11Q-3.5 14-2.3 19L-2.4 20.5Q0 21.6 2.4 20.5L2.3 19Q5.4 7 4.1 1Z',.63,p.cloth);
      pen('M-3.5 8L0 6M-3.4 10L.4 7.4M-3 12L0 9.8M-2.6 14L.4 11.8M-2.2 16L.2 14.2M-2 18L.4 16M1.9 15L2.6 10M-.6 19L1 18',.35,null,p.line);
      pen('M-4.6-1Q-5.4 4-5.2 6L-4.6 9Q.3 10.3 4.6 9L5.1 4L4.4-.8Z',.73,p.shade);
      pen('M-4 7.9Q0 9 4.3 7.9M-3 6L-.2 3M-3.6 5L-.7 2M2 5L3 1M-2 7L-.2 5M.6 7L2 6M-4 7L-4.1 4',.46);
    });
    shoe(L);
  }
  function forearm({elbow,wrist,hand,side}){
    link(wrist,hand,4,()=>{
      pen('M-1.3-1Q-2 1-1.9 4L-1 5.3Q1.6 6 2.3 3L1.3-.7Z',.6,p.skin);
      pen('M1 2L-.3 1L-.6 3M-1 4L1 3.8',.4);
    });
    link(elbow,wrist,11.5,()=>{
      pen('M-2.1-1Q-2.8 1-2.4 4L-1.6 11Q0 12 1.8 11L2.5 4Q3 .4 2-1Z',.6,p.cloth);
      pen('M-1.9 1L.5 3M-1.9 2.5L.6 4.5M-1.7 4L.7 6M-1.2 6L.4 7M-1.7 9.5L1.7 9.5',.38);
      if(side<0){
        pen('M-1.7 8H1.9V10.3H-1.8Z',.52,p.shade);
        dot(0,9.1,1.15,1.1,p.paper);
      }
    });
  }
  function sleeve({shoulder,elbow,side}){
    link(shoulder,elbow,13.7,()=>{
      pen('M-2.8-.3C-2.7-2.4 .8-3.4 2.1-1.6Q3.9 1.3 2.8 6.7L2.2 10L2.45 11Q2.6 14.5 .2 14.6Q-2.2 14.6-2.2 13L-2.6 9Q-3.7 5-2.8-.3Z',.68,p.cloth);
      pen('M-2.4 .8Q-1 .1 .1-1M-2.5 2.3L1-.3M-2.5 3.5L.9 1M-2.6 7L-1.2 6.1M-2 9L-.2 7.7M-2 11L-.2 10M-1 13.8L.8 13M1.6 7L2.1 3M.7 2L1.1 3M-1.6 12L.1 11',.38,null,p.line);
      pen('M-3 4Q-.2 5.1 2.8 4M-3 5.4Q0 6.8 2.7 5.4M-1.5 12L.4 12.7M.5 9L1.5 8.2',.65);
    });
  }
  const head=move(shoulders,axis,0,.037,.158);
  function vest(){
    const top=project(shoulders),sway=(project(arms[0].shoulder).y-project(arms[1].shoulder).y)/2;
    at(c,0,0,Math.atan2(top.x,-top.y),()=>{
      c.scale(Math.max(.68,Math.hypot(project(arms[0].shoulder).x-project(arms[1].shoulder).x,2*sway)/15.5),Math.hypot(top.x,top.y)/23);
      pen('M-7.7-5Q-9.6-.7-8.6 2.8Q-6 3.5-3.5 3.4Q.8 2 4 3.4L8.6 3Q9-1 7-5Z',.71,p.shade);
      pen('M-7 1L-4-1M-6 2.5L-2-.4M-4 2.7L-1 1M4.6 2.7L6.2 1M-.5.1Q3 .5 5-.5M6 2L7 .6',.36);
      pen('M-4-25C-7-25-9-23-9-21L-8-15Q-5-9-7-6L-7.4-5L-8-3L-7-.9Q-.4.7 7-.9L7.9-3L7-4Q6-8 7-13L9-20Q9-24 3-25Z',.78,p.paper);
      pen('M-8-22Q-6-21-6-17L-4-12L-5-6M7-22Q5-19 5-14L4-9M-6-5Q0-4 7-6M-7-3Q0-2 7-4M-2-10Q0-9 3-10',.47);
      pen('M-7-21L-3-24M-7-19L-2-23M-7-17L0-22M-6.5-15L.2-20M-6-13L-.2-17M-5-12L0-15.6M-5-10L-1-13M-5-8L-1-11M-5-6L-1-9M-3-6L0-8M2-6L4-8M4-13L6-17M5-18L7-21M-4-3L-2-4M4-2L6-3',.36,null,p.line);
      pen('M-6-19Q0-17 6-19M-4-17Q0-16 4-17M.6-8H5M.6-7H4M4-7L3.7-6M-.6-20L0-20.8L.6-20M-4-12L-3-8M.4-12L2-13M-3.5-5Q0-4 3.2-5',.42);
      pen('M-5-24Q0-27 5-24L5-22Q3-20 .2-20Q-4-20-5-23Z',.62,p.cloth);
      pen('M-4-23Q-.1-21 4-23M-2-22L0-21',.37);
    });
  }
  function hair(){
    const a=project(head),direction=Math.atan2(axis.f,axis.r)-Math.atan2(head.x,head.z);
    at(c,a.x,a.y,.045*Math.sin(tau*phase),()=>{
      const yaw=Math.max(0,Math.sin(direction));
      const face=3.05*yaw;
      pen('M-2.1-1Q-1.6 4-2.6 6.4Q0 8.2 2.7 6.4Q2.1 4 2.2-1Z',.6,p.skin);
      at(c,face,0,0,()=>{
        pen('M-2 4Q1 5 2.8 4L3.6 1.8L4.2 1.1L3.5.1Q4-4 .7-4.7Q-4-5-3.7-1Z',.59,p.skin);
        pen('M2-.6L3-.6M2 2.8H3',.37);
      });
      at(c,-yaw*.6,-.7,0,()=>{
        pen('M-4.6 0Q-5.6-5 .5-6Q5-6 5-1L4.2 1Q3.6 3.8 1 4.7Q-2.6 5.4-3.8 2Q-4.5 1.7-4.6 0Z',.73,p.shade);
        pen('M-4-.3Q-3-4-.5-5M-2-.5Q-1-4 1-5M0 .4Q2-3 2-4M2 1Q3-1 3-3M-2 4L1 2M.7 4L2.7 2M-2.7 2L.5 1M1.6 3L.8 2.2M-.3 3.6L.1 3M1-4L2-4.6',.39);
        pen('M-4.8-1Q0-2 5.1-1.4L5 .2Q0-.5-4.7.8Z',.55,p.paper);
      });
      if(yaw>.18)at(c,4.45-yaw*.6,.6,0,()=>{
        c.globalAlpha=ease((yaw-.18)/.18);
        pen('M.2 1.2Q-1.9-1.1-.6-1.7Q.8-2 .8-.6L.6 1Z',.44,p.skin);
        pen('M-.5-.7L.1-.3M-1 1L-2 2',.3);
      });
      // The ponytail follows the head with a delay over each footfall.
      at(c,-1.4-2*yaw,-1,.18+.22*yaw+.21*Math.cos(tau*(phase-.1))+.1*Math.sin(2*tau*(phase-.2)),()=>{
        pen('M-2.1-1.6Q.3-4 1.8-1C4 2 1.5 5.3 1.1 8.2Q1 11 2.6 11.4Q.2 12-.7 10.2Q-.7 11 .2 11.7Q-3.4 10-2.4 5Q-3.8 5-3 1Q-3.2-.8-2.1-1.6Z',.74,p.shade);
        pen('M-1.6 1C-1 4-2 7-.9 9M-.3.3Q.9 3 .2 6M1.1 2Q2 5 .9 7M.1 7Q-.5 8.6 .2 10M-2-1Q-.1-2 2-.7M-2.1 1L-2.3 3',.38);
        pen('M-2-1Q0 .3 2-.6L2 .7Q0 1.8-2 .4Z',.48,p.cloth);
      });
    });
  }
  legs.sort((a,b)=>b.ankle.z-a.ankle.z).forEach(leg);
  arms.forEach(forearm);
  for(const a of arms)if(a.elbow.z>shoulders.z-.055)sleeve(a);
  vest();
  for(const a of arms){
    const alpha=ease(.5+(shoulders.z-a.elbow.z)/.11);
    if(alpha>0){c.globalAlpha=alpha;sleeve(a);c.globalAlpha=1;}
  }
  hair();
  c.restore();
}
