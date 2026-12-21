import {at,cut,link,joint,ease,tau} from './nib.js';

const frac=t=>t-Math.floor(t);
const contact=.615;

// The shoe is ten units long. Roll about the heel and the ball, then
// swing through with the same ground velocity at takeoff and contact.
export function step(p,stride){
  if(p<=contact){
    const angle=-.16*ease(1-p/.075)+.97*ease((p-.406)/.209);
    const pivot=p<.2?-2.3:6.1;
    return {
      x:(.246-p)*stride+pivot*(1-Math.cos(angle))+3*Math.sin(angle),
      y:-pivot*Math.sin(angle)-3*Math.cos(angle),
      angle
    };
  }
  const u=(p-contact)/(1-contact);
  const a=step(contact,stride),b=step(0,stride);
  const w=ease(u);
  return {
    x:a.x+(b.x-a.x)*w-(1-contact)*stride*u*(1-u)*(1-2*u),
    y:a.y+(b.y-a.y)*w-5.6*Math.sin(Math.PI*u)*(1-u),
    angle:a.angle+(b.angle-a.angle)*ease((u-.12)/.76)
  };
}

export function walk(phase,stride,adjust){
  const p=frac(phase);
  const pose={hip:-41.17+.78*Math.cos(2*tau*(p-.009)),
    ankles:[step(p,stride),step(frac(p+.5),stride)],yaw:1.06*Math.cos(tau*p)};
  if(adjust)adjust(pose);
  const legs=pose.ankles.map((ankle,i)=>{
    const socket={x:i?-pose.yaw:pose.yaw,y:pose.hip};
    return {ankle,socket,knee:joint(socket,ankle,19.9,19.6,1)};
  });
  return {hip:pose.hip,legs};
}

// Engrave a pair of creased trousers or a narrower pair with ankle boots.
export function strides(c,p,{socket,knee,ankle},near,boot=false){
  const field=near?p.cloth:p.shade;
  at(c,ankle.x,ankle.y,ankle.angle,()=>{
    if(boot){
      cut(c,'M-2.2-5Q0-4 2.1-5L2.3-1Q3 .2 6 .4Q7.5.7 7.1 1.5L6.1 3H4L1 2.4V3H-2.3L-2.8 1Z',.63,p.shade);
      cut(c,'M-2.4 1.5Q2.5 1.7 6.7 1.8M1-2L1-.5M-2-3H2M-.9-1L-.2-2',.38);
    }else{
      cut(c,'M-2.3-1.4L2-1.7Q3.4-.5 6 .1Q7.7.3 7.05 1.5L6.1 3H3L.8 2.5L-2.3 3Q-3 .8-2.3-1.4Z',.66,p.shade);
      cut(c,'M-2 1.4Q3 2 6.6 1.9M1.5-.5L1 .3M2.6-.2L2.2 .8M4 0L3.5 1',.36);
    }
  });
  link(c,knee,ankle,()=>{
    if(boot){
      cut(c,'M-2.6-.2Q-3.3 5-2.3 10L-1.7 15Q0 16 2 15L2.5 7L2.8-1',.61,field);
      cut(c,'M-2 3L1 2M-2.2 5L1 3M-2 7L.4 5.5M-1.6 9L.1 7.8M-1 11L.1 10M.4 13L1 11',.36,null,p.line);
    }else{
      cut(c,'M-3.2-.9Q-4.1 5-3.2 12L-3 16L-3.5 18.6Q-1 20.2 3 19L3.3 17L2.8 15Q3.2 10 3.3 0',.69,field);
      cut(c,'M-3 4L.5 1M-3 6L0 3.6M-3 8L-.4 5.9M-2.5 10L.2 8M-2.4 12L-.3 10.3M-2.1 14L-.4 12M-1.8 15L-.6 14M1 12L1.7 5M1.6 3L2.8 1',.38,null,p.line);
      cut(c,'M-3 16L.2 17M.7 17L2.7 16M-2.7 18Q0 19 2.7 18M-3 1L1 2',.46);
    }
  });
  link(c,socket,knee,()=>{
    cut(c,'M-4-2Q-5 2-4 11L-3.5 16L-3 19Q-.5 21 3.1 20L3.6 17Q5.1 5 4.6-1Z',.67,field);
    cut(c,'M-3.6 8L0 5M-3.6 10L.2 7M-3.3 12L.1 9M-3 14L0 11.2M-3 15.6L0 13M-2.6 17L-.3 15.2M-2 18.4L-.2 17M1.6 16L2.4 10',.37,null,p.line);
    cut(c,'M-2.8 18L1 17.6M.2 19L2.2 18',.45);
  });
}

// Sleeves are cut to their projected length, including the short reach
// between people walking abreast.
export function jacket(c,p,{seam,elbow,wrist},cloth,near){
  const field=near?cloth:p.shade;
  link(c,elbow,wrist,()=>{
    c.scale(1,Math.hypot(wrist.x-elbow.x,wrist.y-elbow.y)/13);
    cut(c,'M-2.8-.7Q-3.6 3-2.5 8L-2.2 13Q-.5 13.9 2.2 13L2.6 8L3.2 1Q2-2-2.8-.7Z',.69,field);
    cut(c,'M-2.4 2L1.6.3M-2.3 4L1 2M-2.2 6L.8 4M-2 7.8L.6 6M-1.7 9.7L.6 8M1 9L2 6M-2 11Q0 12 2 11',.42,null,p.line);
    cut(c,'M-2.3 12Q0 12.8 2.3 12M-1 10L-.2 9',.43);
  });
  link(c,seam,elbow,()=>{
    c.scale(1,Math.hypot(seam.x-elbow.x,seam.y-elbow.y)/13);
    cut(c,'M-3.2 .6Q-3-3 0-3.2C3-3.2 4-.7 3.6 3Q3.5 8 3.1 11L3.4 12.3Q2.4 15.4-2.7 14L-3.3 10Q-4 4-3.2 .6Z',.74,field);
    cut(c,'M-2.6-.1Q-1.7-1.7-.2-2M-2.8 2L1.7-1.3M-2.8 4L1 .9M-2.6 6L.4 3.5M-2.8 8L0 5.6M-2.3 10L0 8M-2.1 12L-.1 10M1.3 8L2 4M-1.7 13L-.1 12.2',.38,null,p.line);
    cut(c,'M0 10L2 9M-1 11L2.7 12M-.1 2L2 .2',.47);
  });
}
