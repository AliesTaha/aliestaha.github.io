// A visit to the flowering branch. Registration is at the tip of the bill.
const {sin,cos,PI}=Math;
const clamp=t=>Math.min(1,Math.max(0,t));
function soft(t,a,b) {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}
function pulse(t,a,b,c,d){return soft(t,a,b)-soft(t,c,d);}
const paths=new Map();
function stroke(c,d,ink,fill,w=1) {
  if(!paths.has(d))paths.set(d,new Path2D(d));
  const p=paths.get(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  c.strokeStyle=ink;c.lineWidth=w;c.stroke(p);
}
// Outline and open vanes at the two limits of the beat. A fast
// wing reads as a fan of dry marks rather than discrete flaps.
function wing(c,p,t,far) {
  c.save();
  c.translate(67,4);
  c.rotate((far?-1.62:-1.18)+.068*sin(t*12.4)+.043*cos(8*t));
  c.scale(far?.77:1,far?.67:1);
  const {ink,paper,mid}=p;
  for(let i=5;i>=0;i--){
    c.save();
    c.rotate(.153*i);
    c.globalAlpha*= (far?.58:.88)*(i===0?1:.19+.052*sin(t*13+i*4));
    if(i===0) {
      stroke(c,'M-1 3Q8 -10 27 -10Q49 -9 72 -17Q69 -9 52 3Q30 18 14 14Q4 12 -1 3Z',ink,paper,1.5);
      for(let k=0;k<8;k++) {
        const x=68-4*k,y=-14+3.1*k;
        stroke(c,'M14 4Q'+(x-18)+' '+(y+3)+' '+x+' '+y+'Q'+(x-9)+' '+(y+5)+' 16 6',mid,null,.76);
      }
      stroke(c,'M1 1Q9 -10 25 -8L19 -4L25 -4L17 0L22 1L15 4L17 6L9 9Z',ink,mid,.87);
      stroke(c,'M5 0Q13 -7 21 -7M8 2L17 -3M10 4L16 1',paper,null,.95);
    } else {
      stroke(c,'M7 0Q28 -8 64 -13M36 -8L68 -14M44 -3L62 -11M24 6L51 -4',ink,null,1.25);
    }
    c.restore();
  }
  c.restore();
}
function bird(c,t,angle,pitch,fan,p) {
  const {ink,mid,paper,rust}=p;
  c.rotate(angle);
  c.save();
  c.translate(46,1);c.rotate(pitch);c.translate(-46,-1);
  wing(c,p,t,true);
  c.save();
  c.translate(90,9);
  c.rotate(.2+.22*fan+.05*sin(6*t));
  for(let i=0;i<4;i++){
    c.save();c.rotate((i-1.5)*(.085+.05*fan));
    stroke(c,'M-4 -2Q11 -5 40 0L39 3Q28 4 2 4Z',ink,i%2?mid:ink,1);
    stroke(c,'M19 0L36 1M34 0L37 2',paper,null,.8);
    c.restore();
  }
  c.restore();
  stroke(c,'M35 1Q40 -14 56 -10Q70 -9 85 1L106 11L96 17Q87 25 65 22Q49 20 43 10Z',ink,paper,1.6);
  stroke(c,'M48 -5Q67 -15 92 5L105 12Q91 13 71 5L50 4Z',ink,mid,1);
  stroke(c,'M54 -4Q68 -8 91 6M69 1L84 5M90 8L100 11',paper,null,.87);
  for(let i=0;i<12;i++){
    c.save();c.translate(56+i*3,12+7*sin(i*.19));c.rotate(.3-.07*i);
    stroke(c,'M0 -3Q1 0 4 0M2 -5L5 -3',mid,null,.87);
    c.restore();
  }
  stroke(c,'M71 21L77 23L79 21M84 20L87 22L90 20',ink,null,1.25);
  wing(c,p,t,false);
  c.restore();
  stroke(c,'M35 -1Q39 -14 51 -11Q59 -10 60 -3L56 8L52 16L48 12L47 15L41 8Z',ink,mid,1.35);
  stroke(c,'M38 2L56 2L54 8L51 14L47 10L46 12L40 6Z',ink,rust,.98);
  stroke(c,'M40 2L49 1L56 -2M39 -5Q44 -11 52 -9',paper,null,1.32);
  stroke(c,'M42 4L46 6M47 4L50 6M51 4L53 5M47 8L51 10',paper,null,.84);
  stroke(c,'M0 0Q9 -1 38 -2L42 .6L32 .4Z',ink,ink,1.1);
  c.beginPath();c.arc(45,-3,3.35,0,2*PI);c.fillStyle=ink;c.fill();c.strokeStyle=paper;c.lineWidth=1;c.stroke();
  c.beginPath();c.arc(44,-4,.88,0,2*PI);c.fillStyle=paper;c.fill();
}
const stock=[
  {ink:'#f7d7a2',paper:'#30241e',mid:'#91714f',rust:'#c2884e'},
  {ink:'#50301d',paper:'#f5e8d3',mid:'#916d4c',rust:'#a34c29'}
];
export function visit(c,t,day) {
  c.clearRect(0,0,887,484);
  const arrive=1-clamp(t/1.65);
  const first=pulse(t,1.72,2.33,3.06,3.5);
  const second=pulse(t,4.38,5,5.83,6.31);
  const travel=soft(t,3.38,4.53);
  const flight=clamp((t-6.3)/1.65);
  const bow=first+second;
  const drift=1-bow;
  const x=368-54*travel+drift*(47+6*cos(5*t))+585*arrive*arrive+56*sin(PI*flight)-570*flight**3;
  const y=65+45*travel+drift*(38+6*sin(5.6*t)+36*sin(PI*travel))+97*arrive+120*soft(t,6.4,7.79);
  const angle=.69+.056*sin(4.4*t)-.45*arrive-.94*soft(t,6.72,7.65);
  c.save();
  c.translate(x,y);c.lineJoin=c.lineCap='round';
  bird(c,t,angle,.05+.085*cos(5.6*t)-.5*arrive-.29*flight,drift,stock[+day]);
  c.restore();
}
export const blossom={name:'blossom',place:'bridge',top:0,height:484,duration:8,draw:visit};
