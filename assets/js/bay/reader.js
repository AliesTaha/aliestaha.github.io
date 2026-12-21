// A book in the last pool of light. The seat and her shoes register to
// the same slats and paving lines in both prints.
import { at, ink, gait, stride, trouser, profile, sleeve } from './walker.js';

function ease(t) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

const start=13, finish=131;
export const readingTime = finish + 7;
const turns = [24,45,64,91,114];
const glances = [34,75,122];

export function readingPose(t) {
  const arrive = Math.min(t-start,finish-t);
  const rolling = Math.max(0,-arrive);
  const ramp = .94;
  const travel = rolling>ramp ? rolling-ramp/2 :
    (rolling-ramp*Math.sin(Math.PI*rolling/ramp)/Math.PI)/2;
  const distance = travel * (t<start ? -54 : 54);
  const rest = ease(1-Math.abs(distance)/(distance < 0 ? 3.8 : 10));
  const seat = ease((arrive-.32)/1.2);
  const lean = Math.sin(seat*Math.PI);
  const open = ease((arrive-1.55)/1.42);
  const look = Math.max(...glances.map(a=>ease((t-a)/1.3)*ease((a+5-t)/1.2)));
  const turn = Math.max(...turns.map(a=>ease((t-a)/.95)*ease((a+1.7-t)/.75)));
  const leaf = turns.reduce((sum,a)=>sum+ease((t-a)/1.35),0);
  const x = 634 + distance - 23*seat;
  const phase = .18+distance/stride;
  const tilt = .05 + lean*.66 + .12*seat - .1*look;
  const neck = .31 * open - .47 * look - .29*lean + .04*turn;
  return {x,phase,rest,seat,open,tilt,neck,leaf,turn};
}

// Keep the binding in the reader's palm as the two covers turn around it.
// Page coordinates run from the binding (u=0) to the fore edge (u=1).
function unfold(ctx,open) {
  const lift = ease(open/.92);
  const spread = ease((open-.08)/.92);
  const angle = Math.acos(2/3), pitch = Math.acos(.8)*lift;
  at(ctx,0,0,-.24*(1-lift),()=>{
    ctx.translate(-7*(1-lift),5*(1-lift));
    for (const near of [false,true]) {
      const yaw = near ? (Math.PI-angle)*spread : angle*lift;
      const x = 12*Math.cos(yaw);
      const y = -.25*x*lift - 4*lift*Math.sin(yaw)/Math.sin(angle);
      const h = 10*Math.cos(pitch);
      const taper = near ? 0 : lift;
      const px = (u,v) => [x*u+v*(lift-1+taper*u), y*u-v*(h-taper*u)];
      const p = new Path2D();
      p.moveTo(0,0);p.lineTo(...px(1,0));p.lineTo(...px(1,1));p.lineTo(...px(0,1));p.closePath();
      const lines = new Path2D();
      const rule = (a,b,c,d) => {lines.moveTo(...px(a,b));lines.lineTo(...px(c,d));};
      if(near && x>0){
        rule(1/6,0,1/6,1);rule(0,.1,1,.1);
        rule(.31,.8,.81,.8);rule(.81,.8,.81,.4);rule(.81,.4,.31,.4);
      }else if(near){
        rule(.875,.78,.125,.72);rule(.875,.53,.25,.55);rule(.875,.28,.375,.28);
      }else{
        for(const r of [.13,.34,.59])rule(.25,r,.81,r+.06);
      }
      ctx.save();
      if(!near)ctx.rotate(-.12*lift);
      ctx.fill(p);ctx.lineWidth=.8;ctx.stroke(p);
      ctx.globalAlpha*=Math.min(1,Math.abs(x)/3)*(near ? 1 : Math.min(1,spread*2));
      ctx.lineWidth=near && x>0 ? .42 : .36;ctx.stroke(lines);
      ctx.restore();
    }
  });
}

function journal(ctx,open,leaf,day) {
  const angle = Math.PI * (leaf % 1);
  const facing = Math.cos(angle);
  const rise = Math.sin(angle);
  ctx.save();
  ctx.fillStyle=day?'#f5e9d6':'#856d4e';
  ctx.strokeStyle=day?'#58361e':'#efd5a5';
  if (open > 0 && open < 1) {
    unfold(ctx,open);
    ctx.restore();
    return;
  }
  if (!open) {
    at(ctx,0,0,-.24,()=>{
      ink(ctx,'M-8-5H4L5 5H-7Z',.84,true);
      ink(ctx,'M-6-5L-5 5M-7 4L5 4M-4-3H2L2 1H-4Z',.42);
    });
    ctx.restore();
    return;
  }
  at(ctx,0,0,.68*(1-open),()=>{
    at(ctx,0,0,-.12,()=>{
      ink(ctx,'M0 0L8-6L9-13L0-8Z',.8,true);
      ink(ctx,'M2-2.5l5-3.9M2-4l5-4M2-6l5-4',.35);
    });
    at(ctx,0,0,1.48*(1-open),()=>{
      ink(ctx,'M0 0L-8-2L-8-10L0-8Z',.8,true);
      ink(ctx,'M-7-8L-1-6M-7-6l5 1M-7-4l4 1',.37);
    });
    if (rise>.01) {
      ctx.fillStyle=day?'#fff5e5':'#e1c594';
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.quadraticCurveTo(4*facing,-6-rise*3,8*facing,-4-rise*8);
      ctx.lineTo(8*facing,-11-rise*6);
      ctx.lineTo(0,-8);
      ctx.fill();
      ctx.lineWidth=.56;
      ctx.stroke();
    }
  });
  ctx.restore();
}

function jacket(ctx,seat) {
  ink(ctx,'M-3-26Q-8-25-6-15Q-4-9-7-2L-6 3Q0 6 7 2Q5-5 7-15L5-23Z',.87,true);
  ink(ctx,'M-6-22l4 4-2 4M-4-11l2 4M-5-1Q1 1 6-2M-6 1Q0 4 7 0M-4 1v2m2-2v2m2-2v2m2-2v2m2-2v1',.44);
  ink(ctx,'M-5-20l3-3m-2 5 4-5m-4 8 6-8m-6 11 6-8m-5 10 6-7m-5 10 5-7m-7 12 8-10m-5 10 5-6m-3 5 4-5',.37);
  if (seat<.5) ink(ctx,'M5-11l1 5M3-4l3-2',.5);
}

function readingArm(ctx,open,turn,leaf,day) {
  // Forearm holds the journal close to the chest while walking.
  at(ctx,0,-21,.12-.45*open-.13*turn,()=>{
    ink(ctx,'M-3 1Q-1-6 3-2C4 2 2 8 3 13Q1 17-3 14L-3 11Q-5 7-3 1Z',.78,true);
    ink(ctx,'M-3 3l4-4M-3 5l5-5m-5 7 5-5m-5 7 4-4m-4 6 4-3m-3 4 4-2',.4);
    const a = -1.93+.35*open-.21*turn;
    at(ctx,0,13,a,()=>{
      at(ctx,0,14,-a-.12+.45*open+.13*turn,()=>journal(ctx,open,leaf,day));
      ink(ctx,'M-1.2 11Q-3 16 0 17Q2 18 2 12Z',.62,true);
      ink(ctx,'M-3 0Q-3 5-2 11L2 12L3 2L2-1',.75,true);
      ink(ctx,'M-2 9l4 1M-2 7l3 1M-2 5l3 1M-2 3l3 1',.43);
    });
  });
}

export function reader(ctx,time,day) {
  const {x,phase,rest,seat,open,tilt,neck,leaf,turn} = readingPose(time);
  const {hip,legs}=gait(phase,rest,seat);
  ctx.save();
  ctx.translate(x,-3);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.strokeStyle=day?'#64402a':'#f1d9af';
  ctx.fillStyle=day?'#c8af92':'#392f24';
  at(ctx,23*seat,0,0,()=>ink(ctx,'M-13 1L10 1M-5 2L8 2',.5));
  trouser(ctx,hip,legs[1]);
  at(ctx,0,hip,tilt,()=>sleeve(ctx,phase,true,rest,seat));
  trouser(ctx,hip,legs[0]);
  at(ctx,0,hip,tilt,()=>{
    ctx.fillStyle=day?'#ebdcca':'#51412f';
    jacket(ctx,seat);
    at(ctx,0,-26,neck,()=>{
      ctx.translate(0,26);
      ctx.fillStyle=day?'#e8d8c7':'#2c241d';
      profile(ctx);
      ink(ctx,'M-1-37C-5-44-11-34-4-34Q-3-36-1-37Z',.72,true);
      ink(ctx,'M-6-36l3-3M-4-36l2-2M4-33l4-.3M5-32q1 2 2 0',.45);
    });
    ctx.fillStyle=day?'#e0c9a8':'#493a2c';
    readingArm(ctx,open,turn,leaf,day);
  });
  ctx.restore();
}

// During the long stretches of reading, retain the painted frame and
// sleep until the next page turn, glance at the bay, or departure.
export function nextGesture(t) {
  if (t < start+3 || t >= finish-3) return 0;
  let next=finish-3;
  for (const [moments,duration] of [[turns,1.8],[glances,5.1]]) {
    for (const a of moments) {
      if (a<=t && t<a+duration) return 0;
      if (a>t) next=Math.min(a,next);
    }
  }
  return next-t;
}
