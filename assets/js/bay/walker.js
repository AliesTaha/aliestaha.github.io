// Profile study for the Embarcadero. Feet travel in pavement coordinates.
// One turn of the gait covers 56 engraving units, two steps at 80 units tall.
export const stride = 56;
const tau = Math.PI * 2;
const ease = t => t * t * (3 - 2 * t);
const clamp = t => Math.min(1, Math.max(0, t));
const turn = t => t - Math.floor(t);
const curves = new Map();

export function foot(phase) {
  const p = turn(phase);
  // Roll about the heel at contact and about the ball at toe-off.
  const lift = ease(clamp((p - .4) / .21));
  const angle = -.18 * ease(clamp(1 - p / .09)) + .98 * lift;
  const pivot = p < .2 ? -2 : 6;
  if (p <= .61) {
    return {
      x: 13.55 - p * stride + pivot * (1 - Math.cos(angle)) + 3 * Math.sin(angle),
      y: -pivot * Math.sin(angle) - 3 * Math.cos(angle),
      angle
    };
  }
  // The back foot continues backward until the toe leaves the ground,
  // then swings forward beneath the knee, heel leading at the next step.
  const t = (p - .61) / .39;
  const a = foot(.61), b = foot(0);
  const k = ease(t);
  return {
    x: a.x + (b.x - a.x) * k - .39 * stride * t * (1-t) * (1-2*t),
    y: a.y + (b.y - a.y) * k - 6 * Math.sin(Math.PI*t) * (1-t) + 1.6 * Math.sin(Math.PI*t)**2 * Math.cos(Math.PI*t),
    angle: a.angle + (b.angle - a.angle) * ease(clamp((t - .10) / .8))
  };
}

export function gait(phase, rest=0, seat=0) {
  const p = turn(phase);
  const hip = (-41.56 + .8 * Math.cos(2*tau*(p-.006))) * (1-rest) - 42.12 * rest + 16.12 * seat;
  const legs = [foot(p),foot(p+.5)].map((ankle,i) => {
    // At a stop the leading foot stays planted. The back foot finishes
    // its swing early and the weight settles between the two shoes.
    if (i && rest) {
      ankle.x += rest * (-4.3 - ankle.x);
      ankle.y += rest * (-3 - ankle.y);
      ankle.angle *= 1 - rest;
    }
    ankle.x += 23 * seat;
    const x = (i ? -1 : 1) * 1.05 * Math.cos(tau*p);
    const dx = ankle.x - x, dy = ankle.y - hip;
    const d = Math.hypot(dx,dy);
    // Solve the intersection of two 19.8-unit circles in profile.
    const reach = Math.sqrt(Math.max(0,19.8 ** 2 - d*d / 4));
    const knee = {x: x + dx*.5 + dy*reach/d, y: hip + dy*.5 - dx*reach/d};
    return {x,ankle,knee};
  });
  return {hip,legs};
}

export function ink(ctx, d, width=.62, fill=false) {
  if (!curves.has(d)) curves.set(d,new Path2D(d));
  const path = curves.get(d);
  if (fill) ctx.fill(path);
  ctx.lineWidth = width;
  ctx.stroke(path);
}
export function at(ctx,x,y,angle,draw) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  draw();
  ctx.restore();
}

export function trouser(ctx,hip,{x,ankle,knee}) {
  at(ctx,x,hip,Math.atan2(x-knee.x,knee.y-hip),()=>{
    ink(ctx,'M-4-2 Q-5 5-3 15 L-3.5 19 Q-1 23 3 21 L3.7 19 Q3 17 4 14 L5 2 Q5-4-4-2Z',.7,true);
    ink(ctx,'M3 4Q1 11 2 15 M-3 7L-2 15 M1 17l-3 1m4 0-2 1',.4);
  });
  at(ctx,ankle.x,ankle.y,ankle.angle,()=>{
    ink(ctx,'M-2.2-1 Q0-2 2-1L4 .3 Q8 .5 8 2L6 3H1V2.5L-2 3Z',.7,true);
    ink(ctx,'M-1.8 1.7H7M2 0l1 1',.35);
  });
  at(ctx,knee.x,knee.y,Math.atan2(knee.x-ankle.x,ankle.y-knee.y),()=>{
    ink(ctx,'M-3-1Q-4 6-2.6 12L-3.2 17L-2.7 19.9 2.8 19.5 3 17 2 16Q3 8 3.1-1',.7,true);
    ink(ctx,'M-2 6l2-2m-2 4 2-2m-2 4 2-2m-2 4 2-2m-1 3 1-1',.35);
    ink(ctx,'M-2-.5l3 1M2.8 2l-4 1M1.8 4L1 11M-2.6 15l4 1M-2 18l3-1',.38);
  });
}

export function sleeve(ctx,p,far,rest=0,lead=false) {
  const hold = Number(lead);
  let grip;
  const swing = Math.cos(tau*(p-.045)) * (far ? -1 : 1) * (1-rest) * (1-.84*hold);
  at(ctx,1.25-swing*1.1,-21,(.045-.205*hold)+.345*swing,()=>{
    ink(ctx,'M-3 .5Q-2-5 2-3C5-1 3 5 3 9L3 14Q0 16-3 14L-3.5 8Z',.72,true);
    ink(ctx,'M-2-1l3-1M-2 1l4-2M-2 2l4-2M-1 3l3-2M-.7 4l2-1M0 6l2-1M0 8l2-1M-1 9l3-1',.35);
    ink(ctx,'M2-1Q3 1 2 6M-2 4l1 5M2 11l-4 1m4 0-3 1',.38);
    at(ctx,0,13,(-.31-.81*hold)+.08*swing,()=>{
      if (lead && !far) grip = ctx.getTransform().transformPoint({x:1,y:15});
      ink(ctx,'M-1 10L-1 15Q1 19 2.7 17L3 14L2 11Z',.55,true);
      ink(ctx,'M-3-1L-3.4 2L-2 10L-2.5 12L2.2 12L3 3L2.6-1',.72,true);
      ink(ctx,'M-2 2l4-1m-3 3 3-1M-2 10l4 .2M.4 14l1 2',.43);
    });
  });
  return grip;
}

function coat(ctx,p) {
  const tail = 1.2*Math.cos(tau*p*2);
  ctx.beginPath();
  ctx.moveTo(-3,-26);
  ctx.bezierCurveTo(-8,-24,-5,-12,-7,-6);
  ctx.lineTo(-10+tail,6);
  ctx.quadraticCurveTo(-4,9,6,6);
  ctx.lineTo(5,-1);
  ctx.bezierCurveTo(7,-8,7,-17,6,-21);
  ctx.lineTo(3,-26);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth=.85;
  ctx.stroke();
  ink(ctx,'M-6-4l2-4m-2 6 5-8m-5 10 6-9m-5 10 6-9m-5 10 6-9m-4 10 5-8m-3 8 3-5M-3-20l5-3m-5 5 6-4m-4 5 4-3M4-6l2-6',.39);
  ink(ctx,'M-4-24Q0-24 4-20L3-16 6-13M4-10L3 1 5 6M-4-7l-2 11M-2-4L-4 5M-5-8L-1-6M-7 4Q-3 6 1 5M-6-16l1 4',.5);
  ink(ctx,'M-5-24l-1 4m1-2-1 5M-6 1l3-4m-4 6 3-3m3 3 2-3m-1 5 2-3M3-17l1-3',.33);
}

export function profile(ctx) {
  ink(ctx,'M-1-25L-1-30Q-5-35 0-38Q6-40 7-35L7-33 8-31.8 7-31 7-29Q7-27.7 4-28L4-24Z',.64,true);
  ink(ctx,'M-1-29Q-4-31-3-34Q-4-36-2-37Q-2-40 1-39Q4-41 6-39Q9-38 7-35Q6-36 4-34L3-31 2-33Q0-34 1-31Z',.7,true);
  ink(ctx,'M-2-35q1-3 3-3m-2 5q1-4 4-5m0 2 2-2M5-33h1M5.7-30h1M3-30l1 1',.38);
  ink(ctx,'M-3-28L5-26 6-23Q1-23-5-26Z',.7,true);
  ink(ctx,'M-4-27l8 2',.35);
}

export function walker(ctx, phase, day=false, light=0, rest=0, lead=false) {
  const {hip,legs} = gait(phase,rest);
  let grip;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = day ? '#704525' : '#edd4aa';
  ctx.fillStyle = day ? '#dfceba' : '#241c17';
  ctx.globalAlpha = .8;
  ink(ctx,'M-17 1Q-1-.3 16 .8M-11 2L8 2',.42);
  trouser(ctx,hip,legs[1]);
  at(ctx,0,hip,0,()=>sleeve(ctx,phase,true,rest));
  ctx.globalAlpha=1;
  trouser(ctx,hip,legs[0]);
  at(ctx,0,hip,.035+.018*Math.sin(tau*phase),()=>{
    coat(ctx,phase);
    at(ctx,1,-26,.32*rest,()=>{
      ctx.translate(-1,26);
      profile(ctx);
      if (lead) {
        ink(ctx,'M-3-34Q-5-41 2-41.5Q7-42 8-36L11-35Q9-34 4-35Z',.72,true);
        ink(ctx,'M-3-36L7-37M-2-38l5-3m-3 3 4-2m-1 2 3-2',.5);
      }
    });
    grip = sleeve(ctx,phase,false,rest,lead);
    if (!day && light > 0) {
      ctx.globalAlpha=light;
      ctx.strokeStyle='#ffdc86';
      ink(ctx,'M-4-26l4 1M-4-24Q-6-23-6-20M6-21l.4 5',1.15);
    }
  });
  ctx.restore();
  return grip;
}
