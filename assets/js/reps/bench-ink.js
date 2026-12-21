// Every piece keeps its original length and local engraving. The child
// pose turns around a hinge carried by its parent, in plate coordinates.
export function turn(x, y, a) {
  return [x, y, a, x, y];
}

export function hinge(x, y, [px, py, angle, ox, oy], a) {
  const u = Math.cos(angle), v = Math.sin(angle);
  return [px + u * (x - ox) - v * (y - oy), py + v * (x - ox) + u * (y - oy), a, x, y];
}

export function place(ctx, [x, y, angle, ox, oy]) {
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.translate(-ox, -oy);
}

export function stamp(ctx, image, path, pose) {
  ctx.save();
  if (pose) place(ctx, pose);
  if (image) {
    ctx.clip(path);
    ctx.drawImage(image, 0, 0, 724, 724);
  } else ctx.fill(path);
  ctx.restore();
}

export function point(pose,x,y) {
  const [X,Y]=hinge(x,y,pose,0);
  return [X,Y];
}
export function colors(night) {
  return night?['#201b19','#e8c796','#ac8254','#392a20']:['#f3eee4','#766557','#ad9c86','#d4c6b4'];
}

export function pen(c,color,width,alpha,path) {
  c.globalAlpha=alpha;
  c.strokeStyle=color;c.lineWidth=width;
  c.stroke(path);
  c.globalAlpha=1;
}

export function joint(c,night,t,pose,s) {
  const [paper,ink,tan,shade]=colors(night);
  c.save();
  c.translate(pose[0],pose[1]);c.scale(s,1);
  const p=new Path2D();p.arc(0,0,19.4,0,Math.PI*2);
  const g=c.createRadialGradient(-11,-7,2,-5,-5,27);
  g.addColorStop(0,night?'#614629':paper);
  g.addColorStop(.78,night?'#38281d':'#d3c7b8');
  g.addColorStop(1,night?'#776149':'#b9ad9b');
  c.fillStyle=g;c.fill(p);
  pen(c,ink,1.5,.45*t,new Path2D('M-20 1Q-18 17 -6 19Q4 20 17 14'));
  c.clip(p);
  const h=new Path2D();
  for(let x=-23;x<26;x+=2.1){
    h.moveTo(x,-6);h.quadraticCurveTo(x-9,9,x+3,23);
  }
  pen(c,ink,.65,night?.12:.18,h);
  c.restore();
}

// Opaque contact between two engravings with transparent highlights.
export function block(ctx,image,outline,pose,rim=outline,night=false) {
  if (!image) return stamp(ctx,null,outline,pose);
  ctx.save();
  if (pose) place(ctx,pose);
  ctx.save();
  ctx.globalCompositeOperation='destination-out';
  ctx.fillStyle='#000';ctx.fill(outline);ctx.restore();
  if(night)ctx.globalCompositeOperation='lighten';
  ctx.clip(rim);ctx.drawImage(image,0,0,724,724);
  ctx.restore();
}
