// Inks are opaque where one part of a figure passes in front of another.
// All path strings are fixed engravings. Animated contours are drawn directly.
const stocks = [
  {ink:'#edcf9e',paper:'#211b16',cloth:'#3b2d23',shade:'#211911',skin:'#624630',trim:'#aa7846',line:'#bd9d73',sun:'#ffdc89'},
  {ink:'#654026',paper:'#fffaf1',cloth:'#d4b99c',shade:'#aa8966',skin:'#f1dac0',trim:'#a16531',line:'#855a38',sun:'#fffaf0'}
];
const paths=new Map();
export const tau=2*Math.PI;
export const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function frame(c,scene,day){
  c.clearRect(0,0,887,scene.height);
  c.save();
  c.translate(0,-scene.top);
  c.lineJoin=c.lineCap='round';
  const stock=stocks[+day];
  c.strokeStyle=stock.ink;
  c.fillStyle=stock.paper;
  return stock;
}
export function cut(c,d,w=.55,fill,stroke){
  let p=paths.get(d);
  if(!p)paths.set(d,p=new Path2D(d));
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(w){
    if(stroke){const saved=c.strokeStyle;c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p);c.strokeStyle=saved;}
    else {c.lineWidth=w;c.stroke(p);}
  }
}
export function at(c,x,y,a,fn){
  c.save();c.translate(x,y);if(a)c.rotate(a);
  fn();c.restore();
}
export function oval(c,x,y,rx,ry,w,fill,stroke){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);
  if(fill){c.fillStyle=fill;c.fill();}
  if(w){
    const saved=c.strokeStyle;
    if(stroke)c.strokeStyle=stroke;
    c.lineWidth=w;c.stroke();
    if(stroke)c.strokeStyle=saved;
  }
}
export function joint({x,y},end,a,b,bend){
  const dx=end.x-x,dy=end.y-y,d=Math.hypot(dx,dy);
  const split=(a*a-b*b+d*d)/(2*d);
  const h=bend*Math.sqrt(Math.max(0,a*a-split*split));
  return {x:x+(dx*split+dy*h)/d,y:y+(dy*split-dx*h)/d};
}
export function link(c,a,b,fn){
  at(c,a.x,a.y,Math.atan2(a.x-b.x,b.y-a.y),fn);
}
export function pavement(c,x){
  // Clock plate. The paving passes behind the palm at the eastern edge.
  if(x>770){
    c.beginPath();c.moveTo(0,1330);c.lineTo(846,1330);c.lineTo(843,1410);
    c.lineTo(839,1470);c.lineTo(828,1488);c.lineTo(0,1490);c.clip();
  }
  c.translate(x,1475);
}
export function light(x){
  const d=Math.min(...[45,175,297,422,547,676,815].map(v=>Math.abs(x-v)));
  return Math.exp(-((d/20)**2));
}

// Broken strokes along the grain of the pier. The larger, lighter stroke
// reaches away from the row of lamps. Only the contact edge takes full ink.
export function tread(c,day,x,y,width,height,pressure){
  if(pressure<.01)return;
  const ink=day?'#5c3a23':'#170f09';
  c.save();
  c.translate(x,y);c.scale(width,height);
  c.globalAlpha=.36*pressure;
  cut(c,'M-1.23 .17Q-.56-.34 .44-.12L1.84 .08L1.23 .22L1.47 .44L.44 .59L.73 .76Q-.07 .69-.78 .45L-.38 .34Z',0,ink);
  c.globalAlpha=.78*pressure;
  cut(c,'M-.97 .01Q-.22-.41 1.05 .02Q.07 .29-.97 .01M-.78 .27Q.1 .17 1.32 .34Q.62 .42-.78 .27M-.52 .54Q-.19 .43 .68 .54L.03 .64Z',0,ink);
  c.restore();
}
