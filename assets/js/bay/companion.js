// The dog explores the base of a lamp. All distances are measured along
// the same promenade as the walker, including the footsteps during braking.
import { at, ink, walker, stride } from './walker.js';
const tau = 2 * Math.PI;
const speed = 54;
const stop = 487;
const wait = 2.9;
const bound = t => Math.min(1, Math.max(0,t));
const ease = t => t*t*(3-2*t);

// Signed distance after a halt, with a quarter-cosine speed ramp.
function departure(time,ramp) {
  if (time <= 0) return 0;
  if (time >= ramp) return speed * (time - ramp/2);
  return speed * (time - ramp * Math.sin(Math.PI*time/ramp)/Math.PI)/2;
}

export function stroll(time) {
  const t = time - (stop+82)/speed - .775;
  const x = stop - departure(-t,1.55) + departure(t-wait,.83);
  const dog = stop+36 - departure(-t-.69,.86) + departure(t-wait+.36,.85);
  const rest = ease(bound(1-Math.abs(x-stop)/(x < stop ? 3.8 : 10)));
  const sniff = ease(bound((t+.78)/.58))*ease(bound((wait-.3-t)/.46));
  return { x,dog,rest,sniff,phase:.18+(x-stop)/stride,step:(dog-stop-36)/25 };
}

function paw(step,opposite) {
  const n = step + (opposite ? .5 : 0);
  // Shorten the two diagonal steps at the lamp. Interpolate between
  // footprints on the pavement, then subtract the dog's displacement.
  if (n >= -.45 && n <= 1) {
    const plant = opposite ? 9.1 : 3.4;
    const arrive = opposite ? .04 : -.10;
    const depart = opposite ? .60 : .51;
    const incoming = n <= arrive;
    const u = incoming ? bound((n+.45)/(arrive+.45)) : bound((n-depart)/(1-depart));
    const a = incoming ? 6.875-25 : plant;
    const b = incoming ? plant : 6.875+25;
    return {x:a+(b-a)*ease(u)-25*n, y:-1.2-3.6*Math.sin(Math.PI*u)};
  }
  const t = n - Math.floor(n);
  const swing = bound((t-.55)/.45);
  return {x:6.875-t*25+25*ease(swing), y:-1.2-Math.sin(Math.PI*swing)*4.2};
}

function leg(ctx,hind,far,p,shoulder) {
  const {x,y}=paw(p,hind!==far);
  const jointX = hind ? -10 : 9;
  const endX = jointX+x+(hind?-1:0)+(far?-1.45:1.45);
  const bend = (hind?1:-1)*(2.5+(-1.2-y)*.6);
  ctx.beginPath();
  ctx.moveTo(jointX-2.6,shoulder);
  ctx.quadraticCurveTo(jointX+x*.35+bend-2,shoulder+6,endX-1,y);
  ctx.quadraticCurveTo(endX+1,y+2,endX+3,y+.7);
  ctx.quadraticCurveTo(endX+3,y-1,endX+1,y-1.1);
  ctx.quadraticCurveTo(jointX+x*.35+bend+1,shoulder+6,jointX+2.5,shoulder);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth=.64;
  ctx.stroke();
}

function hound(ctx,p,time,sniff,day) {
  ctx.save();
  ctx.lineJoin='round';
  ctx.lineCap='round';
  ctx.strokeStyle=day?'#613514':'#eed9b7';
  ctx.fillStyle=day?'#be9671':'#392b21';
  const standing=ease(bound(1-Math.abs(p)/.25));
  const back=-19+.57*Math.cos(2*tau*p)*(1-standing);
  const shoulder=back+3.25*sniff;
  ink(ctx,'M-17 .7L17 .9M-6 2L9 2',.4);
  for (const far of [true,false]) {
    if (!far) {
      at(ctx,-11,back,.22*Math.sin(tau*1.98*time)+.06*sniff,()=>{
        ink(ctx,'M0-2Q-7-1-10-7L-11-6Q-10 0 0 2Z',.64,true);
        ink(ctx,'M-8-3L-5-.7M-6-3L-2-1',.4);
      });
      at(ctx,0,back,.13*sniff,()=>{
        ink(ctx,'M-13 3Q-16-5-9-6Q-3-5 6-6Q10-7 13-4L14 2Q11 8 5 6Q-4 2-9 5Z',.7,true);
        ink(ctx,'M-13-1l5-4m-4 6 5-5m-3 5 5-5m-3 4 5-4m-3 4 5-4m-3 5 5-5m-3 5 4-4m-3 6 6-7m-2 7 5-7M10-4l3-3',.43);
      });
    }
    leg(ctx,true,far,p,back+1);
    leg(ctx,false,far,p,shoulder+2);
  }
  at(ctx,11,shoulder-2,.09*Math.sin(tau*p)+1.19*sniff+.06*Math.sin(13*time)*sniff,()=>{
    ink(ctx,'M-3-2L2-9Q5-14 10-10L12-7L17-6Q18-3 14-2L9-2 3 4Q0 5-3 3',.75,true);
    ink(ctx,'M5-10Q0-10 0-4T5-4L7-8M3-8l-1 5M5-8L4-4M10-7.5l.4-.2M13-3.5l3-.5M15-6l1 1',.58);
    ink(ctx,'M9.5-7.7l.3 0',1.1);
    ink(ctx,'M-3-3L4 2M-2-4L5 1',.75);
  });
  at(ctx,4,back+sniff*.7,0,()=>{
    ink(ctx,'M-1-6Q-2-9 0-8L1-6M-1-6Q-3 0 0 5M1-6Q-1 0 2 5M0-3L6-2',.71);
  });
  ctx.restore();
  return {x:4,y:back+sniff*.7-8};
}

function lead(ctx,dx,dy) {
  // Fix the cord length. Find the sag of the quadratic by summing its
  // short chords; the curve straightens as the little dog pulls ahead.
  let lo=0,hi=50;
  for (let n=0;n<9;n++) {
    const drop=(lo+hi)/2;
    let length=0;
    for (let i=0;i<10;i++) {
      length+=Math.hypot(dx,dy+2*drop*(1-(2*i+1)/10))/10;
    }
    if (length < 48) lo=drop;
    else hi=drop;
  }
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.quadraticCurveTo(dx/2,dy/2+lo,dx,dy);
  ctx.lineWidth=1.65;
  const color=ctx.strokeStyle;
  ctx.strokeStyle=ctx.fillStyle;
  ctx.stroke();
  ctx.strokeStyle=color;
  ctx.lineWidth=.72;
  ctx.stroke();
  ink(ctx,'M0 0C-6 9 6 9 0 0',.7);
}

export function companions(ctx,seconds,day,lightAt) {
  const {x,dog,phase,step,rest,sniff}=stroll(seconds);
  let grip, harness;
  at(ctx,x,0,0,()=>{ grip=walker(ctx,phase,day,lightAt(x),rest,true); });
  at(ctx,dog,0,0,()=>{ harness=hound(ctx,step,seconds,sniff,day); });
  const hand = ctx.getTransform().inverse().transformPoint(grip);
  ctx.strokeStyle=day?'#613514':'#efcc97';
  ctx.fillStyle=day?'#f3eee4':'#241c17';
  at(ctx,hand.x,hand.y,0,()=>lead(ctx,dog+harness.x-hand.x,harness.y-hand.y));
}
