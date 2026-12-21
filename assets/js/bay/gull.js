// Three-quarter profile, facing to the right. The toes are the origin
// when perched. Positions in the drawing are relative to the cut timber.
const {PI,sin,cos}=Math;
const clamp=x=>Math.max(0,Math.min(1,x));
function rise(t,a,b) {
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}
function pulse(t,a,b,c,d) {
  return rise(t,a,b)-rise(t,c,d);
}
const stocks=[
  ['#edce9d','#3e332a','#78624e','#201c19','#ebb15d','#c3a57e'],
  ['#583c29','#f1e5d0','#b69a80','#624a38','#cc8844','#997958']
];

export function approach(t){
  // Cruise, flare, then pitch up to make contact. The toes spread
  // before the first touch. The body continues down as the legs yield.
  const u=clamp(t/6.4);
  const x=565-655*(1-u)*(1-u**5*.99);
  const landing=rise(t,4.9,6.35);
  const fold=rise(t,6.52,7.18);
  const launch=rise(t,18.86,19.49);
  const airborne=Math.max(0,t-19.58);
  const beat=2*PI*(2.18*t+.067*sin(4*t));
  const drive=1-pulse(t,.55,1.05,4.44,4.89);
  const flaps=(1-fold)*drive+launch;
  const bank=(1-drive)*(.16+.31*sin(1.68*t));
  const arc=-205*(1-rise(t,0,6.55))-23*pulse(t,1,2.9,3.2,5.3);
  const spring=-32*rise(t,19.34,20.01);
  const climb=-169*(1-Math.exp(-airborne*.94))-14*airborne;
  const tuck=1-landing+rise(t,19.66,20.32);
  const squat=4.7*pulse(t,6.37,6.58,6.62,7.24)+5.5*pulse(t,19.01,19.31,19.34,19.56);
  const look=pulse(t,9.33,9.91,10.21,10.78)+.45*pulse(t,11.01,11.15,11.43,11.82);
  const preen=pulse(t,13.35,13.95,15.56,16.07);
  const bill=preen*(.85+.15*cos(11*t));
  return {
    x:x+airborne*(75+23*airborne), y:1531+arc+spring+climb,
    spread:1-fold+launch,bank,tuck,squat,look,preen,bill,
    beat:sin(beat)*flaps,trail:sin(beat-.89)*flaps,
    pitch:-.34*pulse(t,5.06,6.08,6.3,6.96)-.36*pulse(t,19.23,19.63,20.18,21.34)+.14*look,
    breathe:.26*sin(4.12*t),bob:1.1*tuck*flaps*cos(beat)
  };
}

const drawings=new Map();
function line(c,d,fill,ink,w=.78) {
  if(!drawings.has(d))drawings.set(d,new Path2D(d));
  const p=drawings.get(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(ink){c.lineWidth=w;c.strokeStyle=ink;c.stroke(p);}
}

// Elbow and wrist lag on the recovery stroke. Five projecting primaries
// form the outer fan. They sweep back together when the wing folds.
function wing(c,a,stock,near) {
  const [ink,base,mid,tip,,fine]=stock;
  const fold=1-a.spread;
  const tilt=(near?-.19-a.bank:.43+a.bank)+.25*(1-a.tuck);
  const upper=.66+a.beat*.86+tilt;
  const lower=.17+a.trail*(.49+.4*a.tuck)+tilt;
  const wx=(-18*fold)+a.spread*((near?4:-6)-6*cos(upper));
  const wy=1*fold-a.spread*(6+21*sin(upper));
  const tx=-29*fold+a.spread*(wx+(near?-17:-26)-8*cos(lower));
  const ty=2.8*fold+a.spread*(wy-32*sin(lower));
  const chord=9+6*a.spread;
  c.save();
  c.translate(3,-4);
  c.beginPath();
  c.moveTo(5,2);
  c.quadraticCurveTo(4+a.spread*7,wy*.67-5,wx+1,wy-1);
  c.quadraticCurveTo(wx+(tx-wx)*.34,wy+(ty-wy)*.58-4,tx,ty);
  for(let i=1;i<=5;i++){
    const u=i/6;
    const x=tx+(wx-tx)*u-chord*u*.91;
    const y=ty+(wy-ty)*u+u*7;
    c.quadraticCurveTo(x+3,y-2,x,y);
    c.lineTo(x+2,y+1);
  }
  c.quadraticCurveTo(wx-chord,wy+6,-13,7);
  c.quadraticCurveTo(-5,10,5,2);
  c.closePath();
  c.fillStyle=near?base:mid;
  c.fill();
  c.strokeStyle=ink;
  c.lineWidth=.69;
  c.stroke();
  c.clip();
  c.fillStyle=tip;
  c.beginPath();
  c.moveTo(tx,ty);
  c.lineTo(tx+(wx-tx)*.39+4,ty+(wy-ty)*.39-6);
  c.lineTo(tx+(wx-tx)*.79-13,ty+(wy-ty)*.79+9);
  c.lineTo(tx-18,ty+8);
  c.fill();
  c.strokeStyle=fine;
  c.lineWidth=.43;
  c.beginPath();
  for(let i=0;i<7;i++){
    const u=i/7;
    c.moveTo(wx-u*chord,wy+3+u*3);
    c.quadraticCurveTo(.5*(wx+tx)-u*chord, .5*(wy+ty)+u*2, tx+(wx-tx)*u*.71-u*9,ty+(wy-ty)*u*.71+u*5);
  }
  for(let i=0;i<7;i++){
    const u=i/7;
    c.moveTo(1-u*11,2+u*2);
    c.quadraticCurveTo(-5-u*8,1+wy*.33,wx-u*chord,wy+1);
  }
  c.stroke();
  c.restore();
}

function folded(c,stock){
  const [ink,base,mid,tip,,fine]=stock;
  line(c,'M5 -2C4 -7 -6 -7 -11 -5Q-17 -3 -28 -4L-25 -2L-28 -1Q-20 1 -14 1Q-4 7 4 2Q6 1 5 -2Z',base,ink,.68);
  line(c,'M-9 -4Q-16 -1 -26 -3L-23 -2L-26 -1Q-11 2 -7 0Z',tip,ink,.45);
  line(c,'M3 -3Q0 -5 -5 -4Q-9 -3 -15 -2Q-11 1 -2 2Q1 2 3 -3Z',mid,fine,.48);
  line(c,'M-11 -1Q-8 1 -4 -1Q-2 -2 -2 -3M-7 1Q-4 2 -2 0M-3 2Q0 2 1 -2M-16 -1l-6 -1M-13 0l-6 -1M-14 1L-18 0M2 -3l-4 -1',null,ink,.44);
  line(c,'M-22 -2l-2 -.3M-19 -2l-1 -.4M-4 -2l-4 .6M-11 1L-8 2M-5 3L-2 3',null,ink,.71);
  line(c,'M-9 -2l2 .5M-6 -3l3 .6M0 -3L-2 0M2 -1L0 1',null,tip,.42);
}

function legs(c,a,stock,lift){
  const [ink,base,,,gold,fine]=stock;
  for(const side of [-1,1]) {
    c.save();
    c.translate(-1+side*3.05,lift+4);
    const foot=-lift-4+side*.36;
    const back=a.tuck*14;
    const h=foot-a.tuck*9.8;
    const knee=-back*.4-1.2-a.squat*.53;
    c.beginPath();
    c.moveTo(.2,0);
    c.lineTo(knee,h*.42);
    c.lineTo(-back,h);
    c.strokeStyle=side>0?ink:fine;
    c.lineWidth=1.04;
    c.stroke();
    c.strokeStyle=gold;
    c.lineWidth=.54;
    c.stroke();
    c.translate(-back,h);
    c.rotate(a.tuck*2.58);
    line(c,'M-1 .3L0 -.6Q2 -.65 5 -.1L3 .1L4.2 .9L1.4 .46L.5 .9Z',side>0?gold:base,ink,.42);
    c.restore();
  }
}

function head(c,a,stock,day){
  const [ink,base,mid,tip,gold,fine]=stock;
  const turn=cos(PI*a.preen);
  const x=12.2+4*a.tuck-10.6*a.preen+2.3*a.look;
  const y=-12.8+6.9*a.tuck+4.2*a.look-1.6*a.preen+2.9*a.bill;
  c.save();
  // The back of the neck curves under the crown and is obscured by the
  // mantle when the bird looks back. Keep the throat facing the ground.
  c.beginPath();
  c.moveTo(2,-5);
  c.bezierCurveTo(7,-5,x-5,y-.2,x-3.2,y-2.2);
  c.quadraticCurveTo(x+1,y-5,x+4,y+.5);
  c.bezierCurveTo(x+1.6,y+2.4,15,-3,11,3);
  c.fillStyle=base;
  c.fill();
  c.lineWidth=.63;
  c.strokeStyle=ink;
  c.stroke();
  c.translate(x,y);
  c.rotate(.71*a.look-.9*a.bill-.64*a.pitch);
  c.scale(turn<0?-1:1,1);
  line(c,'M-4 1.5Q-5.5 -1.5 -3.7 -3.8Q-1.4 -6.4 2.4 -4.9Q4.6 -4.2 5 -1.4L4.25 1Q1.7 2 1.3 3.1L-2 3.1',base,null);
  line(c,'M-4.5 -.2Q-4.5 -5.6 .2 -5.2Q4 -5.3 5 -1.4M4.3 .9Q2.3 1.1 1.8 1.96',null,ink,.69);
  line(c,'M-4 -2Q-2 -5 1 -4.2M-4 -1L-2 -3M-3 1L-1 0M-2 2L0 1M-2 3l1 -.4',null,fine,.45);
  line(c,'M-2 -3.5L-.5 -4M-3.4 -.8L-2 -2.1M-1 .8L1 .15M0 2l1 -.6',null,mid,.47);
  if(Math.abs(turn)>.18) {
    c.save();
    c.translate(3.6,0);
    c.scale(Math.abs(turn),1);
    line(c,'M0 -1.7Q2.5 -1.5 6.3 -1Q9 -.7 9.2 .9L7.4 .3L5.5 1.1L.22 .5Z',gold,ink,.49);
    line(c,'M.4 -.3L7.1 -.1M5.9 .2l1 .1',null,tip,.45);
    c.restore();
  }
  c.translate(.75+2*(1-Math.abs(turn)),-1.68);
  line(c,'M-1 -.4q.9 -.68 2 .13',null,fine,.52);
  line(c,'M.7 0a.72 .72 0 1 1 -.03 -.14Z',day?tip:ink,ink,.22);
  line(c,'M.02 -.25l.15 .1',null,day?base:tip,.49);
  c.restore();
}

export function gull(c,t,day) {
  const a=approach(t);
  const stock=stocks[+day];
  const [ink,base,mid,tip,gold,fine]=stock;
  const lift=-17+a.squat+a.bob+a.breathe;
  c.save();
  c.translate(a.x,a.y-1130);
  c.scale(1.53,1.53);
  c.lineCap=c.lineJoin='round';
  if(a.y>1490) {
    c.save();
    c.globalAlpha=.6*rise(a.y,1490,1530);
    line(c,'M-18 2l25 -4 -7 3 13 -1 -18 3 -13 1 8 -2Z',day?mid:tip);
    c.restore();
  }
  legs(c,a,stock,lift);
  c.translate(0,lift);
  c.rotate(a.pitch);
  if(a.spread>.08) {
    c.globalAlpha=rise(a.spread,.08,.31);
    wing(c,a,stock,false);
    c.globalAlpha=1;
  }
  line(c,'M-10 -4L-27 -5L-25 -2L-28 -1L-11 5Z',base,ink);
  line(c,'M-25 -3L-14 0M-22 0L-11 2',null,fine,.61);
  line(c,'M-21 -2Q-5 -10 6 -6Q13 -7 13 -3Q15 4 6 7Q-5 11 -21 -2Z',base,ink);
  line(c,'M-8 3q4 4 12 3M-4 2q3 3 7 3M-12 1l5 3M-8 1l4 2',null,fine,.56);
  head(c,a,stock,day);
  line(c,'M8 3Q11 1 11 -3M6 5L8 4M4 6L8 5M-2 6L1 7M-8 4L-6 6',null,fine,.48);
  if(a.spread>.05){
    c.globalAlpha=rise(a.spread,.05,.28);
    wing(c,a,stock,true);
    c.globalAlpha=1;
  }
  if(a.spread<.36){
    c.globalAlpha=1-rise(a.spread,.05,.36);
    folded(c,stock);
  }
  c.restore();
}

export const landing={
  name:'gull',place:'cypress',top:1130,height:420,duration:22.9,
  draw(c,t,day){c.clearRect(0,0,887,420);gull(c,t,day);}
};
