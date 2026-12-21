import {at,cut,oval,joint,frame,light,pavement,ease,tau} from './nib.js';
import {walk,step,strides,jacket} from './saunter.js';

const speed=52.6, stride=50.6, mark=481, ramp=.94, wait=7.8;
const arrival=(mark+39)/speed+ramp/2;
const departure=arrival+wait;
const base=.166;
const liftOff=Math.sqrt((base-.115)*stride*2*ramp/speed);
const pushOff=Math.sqrt((.5-base)*stride*2*ramp/speed);
const blend=(a,b,t)=>a+(b-a)*t;

// One heel stays planted all the way from the last short stride through
// the exposure and on to the first full stride. The other foot steps in.
function settle({ankles},s,time){
  if(time<=0){
    const u=ease(1+time/liftOff);
    const foot=ankles[1];
    foot.x=blend(foot.x,-4.65-s,u);
    foot.angle*=1-u;
    foot.y=blend(foot.y,-3,u)-2.85*Math.sin(Math.PI*u);
  }else{
    const v=Math.max(0,(time-wait)/pushOff),u=ease(v);
    const b=step(0,stride);
    const angle=.62*Math.sin(Math.PI*u)+b.angle*u;
    ankles[1]={
      x:blend(-4.65,b.x+(.5-base)*stride,ease(v**1.39))-s,
      y:-3*Math.cos(angle)-(angle>0?6.1:-2.3)*Math.sin(angle)-2.75*Math.sin(Math.PI*u),
      angle
    };
  }
}
function offset(t){
  if(t<arrival-ramp)return speed*(t-arrival+ramp/2);
  if(t<arrival)return -speed*(arrival-t)**2/(2*ramp);
  if(t<departure)return 0;
  if(t<departure+ramp)return speed*(t-departure)**2/(2*ramp);
  return speed*(t-departure-ramp/2);
}
function rest(t){
  const delta=t-arrival;
  for(const [a,b] of [[.55,1.27],[2.9,3.74],[4.18,5.46],[6.97,wait]]){
    if(delta>=a&&delta<b)return b-delta;
  }
  return 0;
}
function cameraPoint(camera,dx,dy){
  const {x,y,angle}=camera;
  return {x:x+dx*Math.cos(angle)-dy*Math.sin(angle),y:y+dx*Math.sin(angle)+dy*Math.cos(angle)};
}
export function picture(t){
  const time=t-arrival,s=offset(t);
  const phase=base+s/stride;
  const pose=walk(phase,stride,obj=>{
    if(time>-liftOff&&time<wait+pushOff)settle(obj,s,time);
    const u=ease(1+time/.5)*ease(1+(wait-time)/.6);
    obj.hip=blend(obj.hip,-41.8,u);
    obj.yaw*=1-u;
  });
  const {hip}=pose;
  const study=ease((time+.18)/.73)*ease((6.97-time)/1.17);
  const raised=ease((time-1.27)/1.63)*ease((6.97-time)/1.51);
  const steady=ease((time-1.27)/.86)*ease((6.97-time)/.8);
  const shutter=ease((time-3.74)/.14)*ease((4.18-time)/.22);
  const strideWave=Math.sin(tau*phase);
  const look=-.23*study+.09*raised;
  const camera={
    x:blend(9.4+.62*strideWave,7,raised)+3.5*Math.sin(raised*Math.PI),
    y:hip+blend(-6.5+.38*Math.cos(tau*2*phase),-32.9,raised),
    angle:blend(.27+.061*strideWave,-.14,raised)
  };
  const near={x:1.1+.51*strideWave,y:hip-20.8};
  const far={x:2-.66*strideWave,y:hip-21.3};
  const wrist=cameraPoint(camera,-.6,4.2);
  const lens=cameraPoint(camera,8.8,6.7);
  const free={x:5.3+6.2*Math.cos(tau*phase),y:hip+3.1};
  const palm={x:blend(free.x,lens.x,steady),y:blend(free.y,lens.y,steady)};
  const arms=[[near,wrist],[far,palm]].map(([seam,wrist])=>({
    seam,wrist,elbow:joint(seam,wrist,13.55,13.2,-1)
  }));
  return {x:mark+s,pose,phase,camera,arms,look,steady,shutter,raised};
}
export const photographer={name:'photographer',place:'clock',top:1387,height:98,
  duration:departure+(926-mark)/speed+ramp/2,draw,rest};

function face(c,p,a,sun){
  at(c,1,-25,a,()=>{
    cut(c,'M-2 1L-1.3-5C-5-11 1-15 5.2-11L6-9L5.9-7.7L7.2-6.2L6.1-5.6Q6.5-3.2 5.2-3L3-3.3L2.8 1Z',.65,p.skin);
    cut(c,'M4.2-8L5.5-8M4.8-7.4H5.4M4.6-4.7L6-4.6M2.2-4L3-3.3M2.3-2.7L1.4-1.8M3.6-5.4L4.2-6',.4);
    cut(c,'M-2-3Q-4-2-4-4Q-6-5-4-6Q-5-8-4-9L4-10L4-8Q2-8 3-6Q2-5 1-6Q-.2-8-.6-6Q-1-5 0-5L-.1-3.4Z',.62,p.shade);
    cut(c,'M-3.6-5Q-3-6.5-2-6M-2-4L-.5-5M-2-7L-1-8M.5-6L.6-5',.43);
    cut(c,'M-5-6.7Q-8-11-4-14Q0-17 4-14Q6.3-13 6-10L3-9L-3-7.5Z',.78,p.cloth);
    cut(c,'M-5-10Q-6-12-3-14M-3.4-10Q-3.4-13-1-14.5M-1.6-10Q-1.6-13 .4-14.8M.2-10Q.1-12 1.4-14.1M2-10.5Q2-12 3-13.2M3.4-11L4-12.4',.44);
    cut(c,'M-6-8.2Q0-10 6-11.6L6.5-9.2Q.4-8.8-5-5.7Z',.62,p.paper);
    cut(c,'M-4.5-7.8L-4.1-6.7M-3-8.5L-2.5-7.4M-1.6-9L-1.1-8M0-9.3L.5-8.4M1.5-9.8L1.8-8.9M3-10.3L3.4-9.6M4.6-10.8L5-10',.38);
    if(sun>.02){c.globalAlpha=sun;cut(c,'M-5-12Q-3-16 2-15',1.05,null,p.sun);}
  });
}

function jacketAndBag(c,p,pose,phase,look,sun){
  at(c,0,pose.hip,0,()=>{
    cut(c,'M-3-25Q-7-22-6-12L-7-3L-6-2L-7 2Q-.4 5 7 2L6-1L7-5L6.5-14Q8-22 3-24Z',.78,p.paper);
    cut(c,'M-5-18L-.4-22M-5-16L.4-20M-5-14L0-18M-5-12L0-16M-5-10L0-14M-5-8L.1-12M-5-6L.5-10M-5.6-4L.5-9M-5-2L0-6M-6 .6L.6-4M-5 2L0-2M-2 2L1 0M3-4L5-6M4-9L5-12',.39,null,p.line);
    cut(c,'M-6 .4Q-.1 2.7 6 .2M4-21L5-14L4-8L5 0M-5-4L-2-6M-1-8L2-9',.48);
    face(c,p,look,sun);
    cut(c,'M-4-27L4-25L6-22Q0-23-4-24Z',.65,p.cloth);
    cut(c,'M-3-25.4L4-23.9M-2-26L-1-24',.4);
    // Cross-body strap and folded leather gusset.
    cut(c,'M2-23L4-22L-6-4L-8-4Z',.56,p.shade);
    cut(c,'M-4-11L-2-10M-5-10L-3-9M-6-8L-4-7',.4);
    at(c,-6.3,-3.8,.14+.06*Math.sin(tau*phase),()=>{
      cut(c,'M-5-2L4-1.8L6-.5L5 8Q1 9-5 7Z',.72,p.cloth);
      cut(c,'M-5-2Q0-3 3-1L3 3L-.7 4L-5 2Z',.57,p.paper);
      cut(c,'M3-1L3 8M4.5 1L4 6M-4 6L.4 6.6M-3.7 1L-2-.4M-2.1 1L-.3-.5M-4 5L-2.5 4',.44);
      cut(c,'M-2 2L0 2V5H-2Z',.46,p.trim);
    });
  });
}

function strap(c,p,hip,camera){
  const eye=cameraPoint(camera,.6,1.8);
  // Solve the drop of the loose strap by matching a fixed length of braid.
  const a={x:-1.9,y:hip-24.8};
  let lo=0,hi=32;
  for(let i=0;i<9;i++){
    const mid=(lo+hi)/2;
    const len=Math.hypot(8-a.x,mid)+Math.hypot(eye.x-8,a.y+mid-eye.y);
    if(len<29)lo=mid;else hi=mid;
  }
  c.beginPath();c.moveTo(a.x,a.y);
  c.bezierCurveTo(2,a.y+2,6,a.y+4,6.7,a.y+lo-3);
  c.quadraticCurveTo(7.7,a.y+lo+2,9,a.y+lo-2);
  c.lineTo(eye.x,eye.y);
  c.lineWidth=1.51;c.stroke();
  c.lineWidth=.65;c.strokeStyle=p.shade;c.stroke();
  c.strokeStyle=p.ink;
}

function rangefinder(c,p,{camera,shutter}){
  at(c,camera.x,camera.y,camera.angle,()=>{
    // Prism, leatherette cover, advance dial and ribbed focus ring.
    cut(c,'M0-1L2-1L2-2.2H4L4.4-.9H6.6V5.4H0Z',.73,p.shade);
    cut(c,'M.3.6H6.4M.3 4.3H6.5M1.2 1.7L2 1M.7 3L2.8 1.4M1 4L3.8 1.5M3.2 3.8L5 2',.38);
    cut(c,'M6.5.3H10L11.4-.2H13V5L7 4.5Z',.68,p.cloth);
    cut(c,'M7.8.6V4.1M9.4.6V4.4M10.5.3V4.4M11.5.2V4.7M6.9 2L7.6 2M12.5 1L12.5 3',.43);
    cut(c,'M-1-.7L.3-.7V.9H-1Z',.46,p.paper);
    at(c,5,-1.1+.49*shutter,0,()=>{
      cut(c,'M-.6-.7H.6V.3H-.6Z',.45,p.trim);
    });
  });
}

function support(c,p,data){
  const {steady,arms}=data;
  const {wrist}=arms[1];
  at(c,wrist.x,wrist.y,-.18-1.2*steady,()=>{
    cut(c,'M-1.5-1.4Q-2.4.7-1.6 2L-.6 3.1Q-.2 4.6 .5 4.5L1 4Q1.8 4.3 1.9 3.3L2.6 2.8Q2.4 1.1 2.8.6L1.6-.7Z',.6,p.skin);
    cut(c,'M-.9 2L.2 3.4M.3 1L1.1 2.2M1.4 1.2L1.7 2.3',.39);
  });
}
function trigger(c,p,{camera,shutter}){
  at(c,camera.x,camera.y,camera.angle,()=>{
    cut(c,'M-2.8 3Q-2.3 1-.4.9Q.7-.5 2.8.2L4 .8L4 2L3.3 2.5L3.8 3.3Q3 5 1 5L.7 6L-1 6Z',.64,p.skin);
    at(c,1,.7,.16*shutter,()=>{
      cut(c,'M-.5-.6L1.7-1.8Q4.4-3.4 4.6-2Q4.9-1.4 4-1L2.6-.9L1.7.5',.55,p.skin);
    });
    cut(c,'M.2 1.6L3.7 1.8M.6 2.9L3.5 3M.8 4.1L2.1 4.2M2.8 1L3.5 1.3',.4);
  });
}

function draw(c,t,day){
  const p=frame(c,photographer,day);
  const data=picture(t);
  const {x,pose,camera,arms,phase,look}=data;
  pavement(c,x);
  const sun=day?0:light(x);
  cut(c,'M-15 .6Q.2-.7 15 .4M-9 1.3L11 1.6',.55,null,'#422c20');
  support(c,p,data);
  strides(c,p,pose.legs[1],false);
  jacket(c,p,arms[1],p.paper,false);
  strides(c,p,pose.legs[0],true);
  jacketAndBag(c,p,pose,phase,look,sun);
  strap(c,p,pose.hip,camera);
  rangefinder(c,p,data);
  trigger(c,p,data);
  jacket(c,p,arms[0],p.cloth,true);
  c.restore();
}
