import {at,cut,oval,frame,light,pavement,ease,joint,tau} from './nib.js';
import {walk,strides,jacket} from './saunter.js';

const speed=43.5;
const peak=(t,start,hold)=>ease((t-start)/.72)*ease((start+hold+.72-t)/.72);

export function stroll(t){
  const nod=peak(t,6.52,1.86),point=peak(t,8.45,2.81);
  const distance=speed*t;
  const swing=Math.sin(tau*distance/46.2);
  const clasp={x:1.25+1.26*swing,y:-38.73+.62*Math.cos(tau*2*distance/46.2)-1.25*nod};
  const figures=[true,false].map(far=>{
    const scale=far?.917:1.016;
    const x=far?12.05:-12.05,y=far?-2.6:1.9;
    const stride=(far?43.9:48.45)/scale;
    const phase=distance/(scale*stride)+(far?.27:.61);
    const turn=Math.cos(tau*(phase-.035));
    const posture=walk(phase,stride);
    const {hip}=posture;
    const seam={x:1+(far?-1:1)*turn,y:hip-20.8};
    const wrist={x:(clasp.x-x)/scale+(far?1:-1.9),y:(clasp.y-y)/scale-1.4};
    const elbow=joint(seam,wrist,13.5,13.4,-1);
    const a=.29*turn*(far?1-.91*point:-1)-.01+(far?1.32:0)*point;
    const b=a+.37+(far?.45:0)*point;
    const outside={x:2+(far?1:-1)*turn,y:hip-21.2};
    const crook={x:outside.x+13.6*Math.sin(a),y:outside.y+13.6*Math.cos(a)};
    const cuff={x:crook.x+12.2*Math.sin(b),y:crook.y+12.2*Math.cos(b)};
    const angles={tip:far?-.16*point-.07*nod:.11*nod-.23*peak(t,9.2,2.57)};
    return {posture,phase,angles,scale,x,y,far,inside:{seam,elbow,wrist},outer:{seam:outside,elbow:crook,wrist:cuff,angle:b}};
  });
  return {nod,point,figures,clasp};
}

function loose(c,p,{wrist,angle},point){
  at(c,wrist.x,wrist.y,-angle,()=>{
    cut(c,'M-1.65-.6L-1.55 2.1Q-1.4 4.2.2 4.6L1.5 4Q2 3.5 1.7 2.9Q2.9 2.3 2.3 1.3L1.6-.4Z',.61,p.skin);
    cut(c,'M-.3 3L.4 3.7M.3 2L1.5 3M.6 1Q2 1.2 1.6 2.3',.39);
    if(point>.03)at(c,1.19,2.2,.14*point,()=>{
      c.scale(1,point);
      cut(c,'M-.8-1L-.8 4Q-.2 5 .4 4L.6.3',.52,p.skin);
    });
  });
}

function cloche(c,p,tip,t,sun){
  at(c,1,-25,tip+.018*Math.sin(t*4),()=>{
    cut(c,'M-2 .5L-2-6C-4-12 4-15 6-10L6.2-7.6L7.4-6L6.5-5.6L6.6-4L5.4-3.1L3-3.5L2 .6Z',.62,p.skin);
    cut(c,'M4.5-7.4L5.6-7.7M5-4.8Q5.4-4.3 6.1-4.7M2.2-4L3-3.7',.38);
    cut(c,'M3-9Q4-7.4 2.2-6Q4-3 1-1.6Q-.2-2-2-1Q-6-1-6-3.4Q-4.7-3.8-5.3-7L-4-10Q-.4-14 3-9Z',.65,p.shade);
    cut(c,'M-4-3Q-2-4-2.3-7M-2.2-2.3Q-.3-3-.7-6M-.3-2L1-4M1-7L2-8M-4-5L-3.4-7',.44);
    oval(c,2,-5,.72,.85,.41,p.paper);
    cut(c,'M-5-6Q-8-8-5-11Q-4-14 .3-13C3-15 7-14 7-10Q5-9 4-8Q-1-8-5-6Z',.74,p.cloth);
    cut(c,'M-5-7.4Q0-9 5-9M-5-9L-1-12.5M-3-9L.4-12M0-10L2.7-12.3M3-10L5-12M-2-11L-3-12',.43);
    cut(c,'M-3-1Q0 .5 4-1L5 1Q1 3-5 1Z',.68,p.paper);
    cut(c,'M-3 .3Q-.2 1.5 3 .3',.42);
    if(sun>.01){c.globalAlpha=sun;cut(c,'M-4-12Q1-14 5-13',1.08,null,p.sun);}
  });
}

function cap(c,p,tip,t,sun){
  at(c,1,-25,tip+.021*Math.sin(t*3.7),()=>{
    cut(c,'M-2.4 1L-2-6Q-3-12 1-12Q6-13 6.5-9L6.4-7L7.9-5.9L6.7-5.3L6.6-3.7Q6.2-2.3 3-3.4L2.4.5Z',.69,p.skin);
    cut(c,'M-2.8-3Q-5-6-4-10L5-11L4-9Q3-9 3-6.1Q.9-8 1-5.5L1.5-3.6L-.8-3Z',.63,p.shade);
    cut(c,'M-2.8-7L-.6-9M-2.4-5L-.4-7M-.7-4L1-6.4M2-6L2-5M4-4.5L6-4M3.1-9L5-9M3-7.5L4.4-7.1M6.2-7.4L7-7.2',.39);
    oval(c,5.7,-7.4,1.32,1.1,.49);
    cut(c,'M5.6-7.5H6',.41);
    cut(c,'M-5-9Q-6-12-2-13Q2-15 7-11L9-10.3Q6-9 3-9Q0-8.5-5-9Z',.75,p.shade);
    cut(c,'M-5-10.4Q.5-10 7-11M-3-11L0-13M-.6-11.3L1.6-13M2-11L3.6-12M0-10L1-9',.39);
    cut(c,'M-3-3L3-1L5 1L-3 1.5Z',.62,p.paper);
    if(sun>.01){c.globalAlpha=sun;cut(c,'M-3-12Q1-15 5-12',1.04,null,p.sun);}
  });
}

function coat(c,p,far,phase,sun){
  const tail=Math.sin(tau*phase*2);
  if(far){
    at(c,-3,-3,.046*tail,()=>{
      cut(c,'M-1-1L6-1Q8 9 11 16Q6 19-6 17Q-5 9-1-1Z',.68,p.paper);
      cut(c,'M-3 16L-.7 6M-.7 17L1 7M2 16L2 11M7 16L5 9M-4 13L-1 11M-5 15L-2 13M-.2 15L2 13M3 16L6 14M-5 16Q3 17.5 10 15',.43);
    });
    cut(c,'M-3-25Q-7-22-6-15L-5-11L-8 4Q-1 7 7 4L6-8Q8-16 5-21L3-25Z',.78,p.cloth);
    cut(c,'M-6-19L-2-22M-6-17L-1-21M-5-15L0-19M-5-13L.7-18M-5-11L.1-15M-5-9L.5-14M-6-6L0-11M-6-4L-.3-9M-5-2L-.5-6M-6 1L-.8-4M-5 2.6L-2 0M3 2L5 0',.38,null,p.line);
    cut(c,'M-5-11Q0-10 6-11M-5-9Q0-8 6-9M3-8L4 2M-5 3Q0 4 5 3M-6-3L-2-5',.53);
    at(c,-3,-25,-.29+.065*tail,()=>{
      cut(c,'M0 0Q-7 2-12 5L-10 8Q-6 3 1 1Z',.59,p.paper);
      cut(c,'M-12 6L-13.4 7M-11 7L-12 8.2M-10 7.7L-11 9M-4 2L-3 2.8M-6 2L-5 3.5',.43);
    });
  }else{
    cut(c,'M-3-25Q-7-23-6-15Q-6-6-8 3L-8.5 9Q-1 11 6 9Q8 7 6-1L7-13Q8-21 4-24Z',.83,p.paper);
    cut(c,'M-5-19L-.6-22M-5-17L.7-21M-5-14L.6-19M-5-12L0-16M-5-10L.5-14M-5-8L0-12M-6-5L-.3-10M-6-3L-.4-8M-6-1L-1-5M-7 2L-1-3M-7 4L-1-1M-7 6L-1 1M-6 7L0 2M-4 8L1 4M-1 8L2 5',.38,null,p.line);
    cut(c,'M-6-8Q-.3-6.7 4-8M-6-6Q0-5 4-7M3-22L6-17L4-14Q5-4 4 4L6 8M-5-2L-2-4L-1-2L-5 0ZM-6 8L-5 3M-2 8Q1 9 4 8',.51);
    cut(c,'M-4-26L2-24L5-21L3-18L.4-22L-4-23Z',.62,p.cloth);
    cut(c,'M-2-24L2-22M3-21L3-20',.45);
  }
  if(sun>.03){
    c.globalAlpha=sun;
    cut(c,'M-3-24Q-6-23-6-18M6-19L7-16',.96,null,p.sun);
  }
}

function draw(c,t,day){
  const p=frame(c,couple,day);
  const x=925-speed*t;
  pavement(c,x);
  c.scale(-1,1);
  const {point,figures,clasp}=stroll(t);
  for(const {posture,phase,scale,angles,x:dx,y,far,inside,outer} of figures){
    const {hip,legs}=posture;
    const sun=day?0:light(x-dx);
    at(c,dx,y,0,()=>{
      c.scale(scale,scale);
      cut(c,'M-16 .5Q0-.4 17 .6M-10 1.6L12 1.5',.59,null,'#553522');
      for(const {ankle} of legs){
        const pivot=ankle.angle>0?6.1:-2.3;
        const clearance=-ankle.y-pivot*Math.sin(ankle.angle)-3*Math.cos(ankle.angle);
        c.globalAlpha=ease(1-clearance/3);
        oval(c,ankle.x+2,0,4,.69,0,'#4b3324');
      }
      c.globalAlpha=1;
      strides(c,p,legs[1],false,far);
      if(far)loose(c,p,outer,point);
      jacket(c,p,far?outer:inside,far?p.cloth:p.paper,false);
      strides(c,p,legs[0],true,far);
      at(c,0,hip,0,()=>{
        at(c,0,0,0,()=>coat(c,p,far,phase,sun));
        (far?cloche:cap)(c,p,angles.tip,t,sun);
      });
      if(!far)loose(c,p,outer,0);
      jacket(c,p,far?inside:outer,far?p.cloth:p.paper,true);
    });
  }
  at(c,clasp.x,clasp.y,0,()=>{
    cut(c,'M-3-1.6L-1.9-2Q-1-1.9-.4-1.5L1.2-2.3L2.7-1.9L3-.2Q2.3.7 1.9 1.4L.1 2.1L-2.7.5Z',.67,p.skin);
    cut(c,'M-1.3-.6L.8.6M-.9.7L-.1 1.3M.5-1L1.8-.1M.4 1.4L1 .8M-1.3.6L-1.8.3',.42);
  });
  c.restore();
}

export const couple={name:'couple',place:'clock',top:1382,height:105,duration:963/speed,draw};
