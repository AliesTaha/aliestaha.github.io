// Orthographic drawing, all dimensions in the 724-unit print.
export function cut(c, image, outline, dx=0, dy=0) {
  c.save();
  c.translate(dx,dy);
  c.clip(new Path2D(outline));
  c.drawImage(image,0,0,724,724);
  c.restore();
}

// Intersect spheres around the shoulder and hand. The elbow sits on the
// circle where the upper arm and forearm can both reach the grip.
export function elbow(a,b,upper,lower,pole) {
  const dot=(u,v)=>u.reduce((s,k,i)=>s+k*v[i],0);
  const diff=b.map((k,i)=>k-a[i]), length=Math.hypot(...diff);
  const axis=diff.map(k=>k/length);
  const reach=(upper*upper-lower*lower+length*length)/(2*length);
  const skew=dot(pole,axis);
  const dir=pole.map((k,i)=>k-skew*axis[i]);
  const offset=Math.sqrt(Math.max(0,upper*upper-reach*reach))/Math.hypot(...dir);
  return a.map((k,i)=>k+axis[i]*reach+dir[i]*offset);
}

// A tapered pen contour with etched strokes following the muscle or sleeve.
export function limb(c,night,a,b,r,s,kind,mask=false) {
  const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);
  c.save();
  c.translate(a[0],a[1]);
  c.rotate(Math.atan2(-dx,dy));
  const skin=kind==='arm', cotton=kind==='cloth';
  const belly=skin?1.39:1.04;
  const outline=new Path2D();
  outline.moveTo(-r,0);
  outline.bezierCurveTo(-r,-r*1.32,r,-r*1.32,r,0);
  outline.bezierCurveTo(r*belly,L*.34,s,L*.76,s,L);
  if(cotton)outline.quadraticCurveTo(0,L+7,-s,L);
  else outline.bezierCurveTo(s,L+s*1.32,-s,L+s*1.32,-s,L);
  outline.bezierCurveTo(-s,L*.7,-r*belly,L*.24,-r,0);
  if(mask) {c.fill(outline);c.restore();return;}
  const ink=night?'#efd2ae':skin?'#64594d':'#42352a';
  const g=c.createLinearGradient(-r,0,r,0);
  const tones=night?['#614c38','#241f19','#201d1a','#302923','#887057']:
    cotton?['#ac9f8e','#e4daca','#f8f3e9','#efe8dc','#b7aa99']:
    ['#aaa093','#d3cbbe','#e8e1d6','#d3cbbe','#afa598'];
  tones.forEach((tone,i)=>g.addColorStop(i/4,tone));
  c.fillStyle=g;
  c.fill(outline);
  c.strokeStyle=ink;
  c.lineWidth=1.45;
  // Only the visible, outside edge takes a heavy stroke. The crease
  // at the elbow is drawn more lightly so it reads as skin.
  c.save();
  c.beginPath();
  c.rect(-2*r,0,4*r,L+(cotton?8:s));
  c.clip();
  c.stroke(outline);
  c.restore();
  if(skin){
    c.globalAlpha=.46;c.lineWidth=1.17;
    c.beginPath();c.moveTo(-r,0);c.bezierCurveTo(-r,-r*1.32,r,-r*1.32,r,0);c.stroke();
    c.globalAlpha=.28;c.lineWidth=.8;
    c.beginPath();c.moveTo(-r*.68,0);
    c.quadraticCurveTo(0,-r*.57,r*.52,-r*.18);c.stroke();
  }
  c.clip(outline);
  for(let i=0;i<Math.ceil((L+r+s)/2);i++){
    const y=i*2-r+.48*Math.sin(i*17);
    c.globalAlpha=(night?.51:skin?.2:.32)*(.65+.35*Math.sin(i*7.65));
    c.lineWidth=1+.32*Math.sin(i*44);
    c.beginPath();
    c.moveTo(-r*1.3,y);
    c.quadraticCurveTo(-r*.7,y+4,-r*.18+3*Math.sin(i*.31),y+10);
    c.moveTo(r*1.3,y);
    c.quadraticCurveTo(r*.75,y-3,r*.4+4*Math.sin(i*.28),y-12);
    c.stroke();
  }
  c.globalAlpha=.43;
  c.beginPath();
  if(cotton){
    c.moveTo(-s,L-5);c.quadraticCurveTo(0,L+2,s,L-5);
    c.moveTo(-s,L-8);c.quadraticCurveTo(0,L-1,s,L-8);
  } else {
    c.moveTo(-r*.68,0);c.bezierCurveTo(-r*.9,.28*L,0,.56*L,-s*.53,L);
    c.moveTo(r*.75,L*.05);c.quadraticCurveTo(r*.56,L*.2,s*.85,L*.62);
  }
  c.stroke();
  c.restore();
}

// Connect a changing sleeve angle to the fixed shoulder seam.
export function seam(c,n,x,y,dir,drop) {
  c.save();
  c.translate(x,y);c.scale(dir,1);
  const g=c.createLinearGradient(0,0,32,16);
  g.addColorStop(0,n?'#211d1a':'#f2ede4');
  g.addColorStop(1,n?'#322921':'#ece5d9');
  const shoulder=new Path2D();
  shoulder.moveTo(0,0);
  shoulder.quadraticCurveTo(26,drop*.07,38,drop);
  shoulder.lineTo(25,drop+9);
  shoulder.lineTo(1,15);
  c.fillStyle=g;c.fill(shoulder);
  c.strokeStyle=n?'#edcda1':'#6f6558';
  c.lineWidth=1.3;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(26,drop*.07,38,drop);c.stroke();
  c.lineWidth=.85;c.globalAlpha*=n?.38:.2;
  for(let j=1;j<10;j++){
    const a=j*.077;
    const u=52*a*(1-a)+38*a*a,v=drop*(.14*a*(1-a)+a*a);
    c.beginPath();c.moveTo(u,v);
    c.quadraticCurveTo(u-4,v+5,u+1+(j%3),v+9+j%5);c.stroke();
  }
  c.restore();
}

// A rigid segment follows its joint without stretching the hatch marks.
export function bone(c,img,outline,from,to,a,b){
  const direction=(u,v)=>Math.atan2(v[1]-u[1],v[0]-u[0]);
  c.save();
  c.translate(a[0],a[1]);
  c.rotate(direction(a,b));
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
  c.beginPath(); c.moveTo(-40,-40); c.lineTo(d-21,-40);
  c.lineTo(d,-13);c.arc(d,0,13,-Math.PI/2,Math.PI/2);c.lineTo(d-21,40);
  c.lineTo(-40,40);c.clip();
  c.rotate(-direction(from,to));
  c.translate(-from[0],-from[1]);
  cut(c,img,outline);
  c.restore();
}
