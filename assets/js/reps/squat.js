import { block, stamp, colors, pen, point } from './bench-ink.js';

const fixed=new Path2D('M88 614H606V716H88Z');
const shoes=new Path2D('M242 598L269 593L292 675H214L221 651L241 632Z M426 598L452 602L487 672H407Z');
const torso=new Path2D('M57 153H646V443H410L425 491Q392 520 394 563Q370 577 348 568Q321 575 302 564Q303 515 272 491L287 443H57Z');
const chest=new Path2D('M74 303L118 302Q126 195 166 231Q180 242 185 302H210Q232 279 252 301H297L323 289L322 261Q287 175 346 176Q404 175 371 261L373 288L400 301H445Q461 277 485 301H510Q517 195 562 233Q577 256 577 301H619V318H577Q566 433 523 390L510 317H485L502 395Q505 462 422 389L411 430L420 493L407 537L390 566H304L282 537L275 487L285 430L275 386Q195 464 197 394L214 316H182Q172 426 129 392L117 317H74Z');

const calf=new Path2D('M186 482Q210 493 270 548L288 589L274 617H239L185 550Z');
const thigh=new Path2D('M190 490Q202 424 276 458Q250 500 283 542Q256 541 222 510Z');

// Rear view. z is measured toward the toes. Keep the original lengths of
// the thigh and shin; the knee travels forward and out over each foot.
const ankle=[253,619,0],hip=[304,526,-47],knee=[243,491,45];
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=a=>Math.sqrt(dot(a,a));
const shin=diff(knee,ankle),thighAtRest=diff(hip,knee);
const f=len(thighAtRest),g=len(shin);
const lift=Math.sqrt((f+g-1)**2-(hip[0]-ankle[0])**2)-(ankle[1]-hip[1]);
function solve(t){
  const H=[hip[0],hip[1]-lift*t,hip[2]*(1-t)];
  const axis=diff(H,ankle),d2=dot(axis,axis);
  const along=.5*(d2+g*g-f*f)/d2;
  const q=dot(axis,shin)/d2;
  const bend=axis.map((u,i)=>shin[i]-u*q);
  const r=Math.sqrt(Math.max(0,g*g-d2*along*along))/len(bend);
  const K=axis.map((u,i)=>ankle[i]+along*u+r*bend[i]);
  const a=Math.atan2(K[1]-ankle[1],K[0]-ankle[0])-Math.atan2(shin[1],shin[0]);
  const b=Math.atan2(H[1]-K[1],H[0]-K[0])-Math.atan2(thighAtRest[1],thighAtRest[0]);
  return {K,H,a,b};
}

const cuff=new Path2D('M209 548Q227 557 269 561L282 576V624H204Z');
const hem=new Path2D('M282 451Q286 461 272 487Q290 519 349 519Q403 517 423 487L412 447Z');
const strip=new Path2D('M49 142H662V445H415Q408 459 427 488Q399 520 349 524Q290 521 269 488Q287 451 280 444H49Z');
const foot=new Path2D('M219 570L272 578L274 600L269 606L276 627H244L240 609Z');
function sweep(c,image,night,t,{K,H,a,b},side=0) {
  const [x,y]=K,Y=H[1],z=-b/1.84;
  const [paper,ink,tan]=colors(night);
  const pose=[253,619,a,253,619];
  const [loX,loY]=point(pose,209,552),[hiX,hiY]=point(pose,269,566);
  const loose=z*z;
  const ox=x-43+8*z,oy=y-12;
  const ix=x+26+14*loose,iy=y+54-43*z;
  const shape=new Path2D();
  shape.moveTo(278,Y-59+24*z);
  shape.bezierCurveTo(x+22-48*z,y-44-52*z,x-29-15*loose,y-61-8*z,ox,oy);
  shape.quadraticCurveTo(ox-8+3*z,y-4,ox-3+3*z,y+6);
  shape.quadraticCurveTo(ox-4,y+8,ox-2+2*z,y+11);
  shape.bezierCurveTo(ox-4,y+21,loX+4*loose-3,loY-11,loX,loY);
  shape.lineTo(...point(pose,221,572));shape.lineTo(...point(pose,264,584));shape.lineTo(hiX,hiY);
  shape.bezierCurveTo(hiX-5,hiY-10,ix-6*loose+2,iy+15,ix,iy);
  shape.bezierCurveTo(ix+23-17*z,iy+22-53*z,315+24*z,Y+47-7*z,348.6,Y+39+7*loose);
  shape.lineTo(348.6,Y-42);shape.closePath();

  if(!image){c.fill(shape);stamp(c,null,foot,pose);return;}
  c.save();
  const gradient=c.createLinearGradient(ox,0,ix,0);
  const tones=night?['#3c2f24','#2b211b','#211b17','#1e1916','#291f18']:['#988f85','#ebe6de','#e2dbd2','#c9c1b7','#c2bbb1'];
  tones.forEach((color,i)=>gradient.addColorStop(.25*i,color));
  c.fillStyle=gradient;c.fill(shape);c.clip(shape);
  const sun=c.createRadialGradient(x-8,y-35,6,x-8,y-35,85);
  sun.addColorStop(0,night?'#95693e26':'#fdfaf5a6');sun.addColorStop(1,night?'#65432000':'#ebe6de00');
  c.fillStyle=sun;c.fill(shape);
  const seat=c.createRadialGradient(318,Y-25,2,323,Y-19,78);
  seat.addColorStop(0,night?'#1d1715':'#f6f1ea');seat.addColorStop(1,night?'#2a1f1800':'#f2eadc00');
  c.fillStyle=seat;c.fill(shape);
  const shinHatch=new Path2D();
  for(let i=0;i<29;i++){
    const yy=y-8+i*2.39+3*Math.sin(i*.48+side);
    shinHatch.moveTo(ox-12,yy+5*Math.sin(i));shinHatch.quadraticCurveTo(x,yy+30,ix+24,yy+10+5*Math.sin(i*.43));
  }
  pen(c,tan,.78,night?.21:.33,shinHatch);
  const cloth=new Path2D(),glint=new Path2D();
  for(let i=0;i<35;i++){
    const p=i/34,j=1.8*Math.sin(.8*i);
    const sx=ox+7+p*73,sy=y-35-11*Math.sin(Math.PI*p)-z*(34+11*Math.cos(p*6)+7*Math.sin(i*.68+side));
    cloth.moveTo(sx,sy+j);cloth.bezierCurveTo(sx-18,sy+18,sx-12,y-2,sx+8,y+12+j+6*Math.cos(i*.43));
    if(i%3===0) {
      glint.moveTo(sx-1,sy-3+j);glint.quadraticCurveTo(sx-12,sy+13,sx-6,sy+24);
    }
  }
  pen(c,tan,.8,night?.2:.36,cloth);pen(c,night?ink:'#fffaf0',.97,.32,glint);
  const seam=new Path2D();
  seam.moveTo(280,Y-54+24*z);
  seam.bezierCurveTo(x+36-41*z,y-15-72*z,x-21-6*z,y-4-47*z,ox,y-11);
  pen(c,night?ink:paper,2.23,.32,seam);pen(c,tan,.8,.53,seam);
  const folds=new Path2D(),foldLight=new Path2D();
  for(let i=0;i<4;i++){
    const h=8*i+2*Math.cos(i+side);
    const dx=279+h-20*z;
    folds.moveTo(dx,Y-41+2*i);
    folds.bezierCurveTo(dx-18+6*z,Y-20,dx-18,Y+3,dx+1,Y+19-h*.26+5*Math.cos(i*2));
    foldLight.moveTo(dx-2,Y-43);
    foldLight.quadraticCurveTo(dx-22,Y-18,dx-8,Y+3);
  }
  pen(c,tan,2.02,night?.49:.41,folds);pen(c,night?ink:'#fffaf3',1.62,.54,foldLight);
  const kneeFold=new Path2D(),ridge=new Path2D();
  for(let i=0;i<3;i++){
    const q=i*9;
    const ay=y+q,by=iy+q*.51;
    kneeFold.moveTo(ox,ay);kneeFold.bezierCurveTo(ox+13,ay+12,x-14,by-11,ix+2,by);
    ridge.moveTo(ox,ay-3);ridge.bezierCurveTo(ox+13,ay+10,x-15,by-14,ix-4,by-3);
  }
  pen(c,night?'#151313':'#938471',3.7,.34,kneeFold);
  pen(c,night?ink:'#fffaf1',1.74,.53,ridge);
  const crease=new Path2D();crease.moveTo(ox,y);
  crease.bezierCurveTo(ox+13,y+7,x-10,iy-15,ix,iy);
  pen(c,ink,1.36,.74-.38*z,crease);
  trouserFolds(c,night,x,y,ox,Y,iy,z,side);
  c.save();
  c.translate(x,y);
  const shadow=new Path2D('M-62 28Q-35 24 -28 42Q-25 50 -15 53Q-28 35 -42 34 M-33 9Q-14 16 2 23Q-14 13 -39 5 M7 50Q22 44 34 41Q41 35 35 32Q31 38 7 50 M-41 59Q-27 50 -10 65Q-9 72 -6 70Q-22 55 -41 59Z');
  const shine=new Path2D('M-43 16Q-27 15 -20 24Q-26 20 -41 21 M3 24Q25 18 33 9Q25 22 3 24 M-38 48Q-32 43 -21 51Q-27 44 -40 42 M-26 61Q-9 59 4 54Q-12 56 -26 61');
  c.fillStyle=night?'#18110f':'#988978';c.globalAlpha=night?.72:.3;c.fill(shadow);
  c.fillStyle=night?ink:'#fff9ed';c.globalAlpha=.69;c.fill(shine);
  c.restore();
  const joint=new Path2D();
  joint.moveTo(ix-2,iy+2);joint.bezierCurveTo(ix+23-17*z,iy+22-53*z,315+24*z,Y+47-7*z,348,Y+39+7*loose);
  pen(c,ink,3.5,night?.32:.46,joint);
  if(z>.06){
    c.save();c.translate(x,y);
    c.globalAlpha=loose;
    const gather=new Path2D('M-9 -118Q-12 -102 -18 -99Q-31 -86 -34 -62Q-30 -79 -17 -90Q-7 -99 -9 -118 M31 -84Q40 -75 31 -45Q21 -29 24 -12Q25 -34 38 -53Q43 -71 31 -84 M-31 -69Q-25 -50 -28 -31Q-29 -18 -35 -10Q-21 -29 -26 -51Q-26 -62 -31 -69 M-10 -14Q6 -13 23 -20Q7 -17 -10 -19L-29 -17Z');
    c.fillStyle=night?'#160f0b':'#98836b';c.globalAlpha=.53*loose;c.fill(gather);
    const rise=new Path2D('M-10 -106Q-19 -96 -27 -81Q-15 -93 -8 -99 M24 -78Q38 -73 30 -48Q39 -69 24 -78 M-28 -63Q-23 -40 -30 -28Q-21 -39 -28 -63 M-36 -14Q-23 -28 -23 -41Q-16 -28 -36 -14 M4 -9Q16 -11 32 -19Q18 -15 4 -9 M35 -4Q28 1 13 0Q23 -2 35 -4');
    c.fillStyle=night?ink:'#fff9ef';c.globalAlpha=.78*loose;c.fill(rise);
    c.restore();
  }
  // The fabric rolls under the seat and into the back of the knee.
  const coal=night?'#17120f':'#463f38';
  c.save();c.globalAlpha=1-.63*z;
  c.translate(331,Y+49);c.scale(1,.44);
  const roll=c.createRadialGradient(0,0,10,0,0,108);
  roll.addColorStop(0,coal+(night?'ae':'91'));
  roll.addColorStop(.44,coal+(night?'5b':'28'));
  roll.addColorStop(1,coal+'00');
  c.fillStyle=roll;c.fillRect(-110,-110,220,220);
  c.restore();
  const hollow=c.createRadialGradient(ix-10+11*z,iy-5,6,ix-9+12*z,iy-5,51+9*z);
  hollow.addColorStop(0,coal+(night?'a5':'73'));
  hollow.addColorStop(.65,coal+(night?'43':'12'));
  hollow.addColorStop(1,coal+'00');
  c.save();c.globalAlpha=1-.4*z;
  c.fillStyle=hollow;c.fill(shape);
  c.restore();
  const underHem=new Path2D();
  underHem.moveTo(269,Y-39);underHem.quadraticCurveTo(291,Y-1,350,Y-3);
  pen(c,coal,9,night?.23:.11,underHem);pen(c,coal,4,night?.42:.21,underHem);
  const weave=new Path2D(),shineEdge=new Path2D();
  for(let i=0;i<32;i++){
    const k=i/31,top=256+93*k;
    const q=281+71*k,drop=Y+50-7*k+5*Math.cos(i*.7);
    weave.moveTo(top,Y-41);
    weave.bezierCurveTo(top-23+20*k,Y-12,top+1+k,Y+28,q,drop);
    shineEdge.moveTo(top+1,Y-31);
    shineEdge.bezierCurveTo(top-22+20*k,Y-12,top+2+k,Y+26,q+1,drop-4);
  }
  pen(c,night?'#100c0a':'#4b433d',.88,(night?.23:.27)*(1-.52*z),weave);
  if(night){
    const fold=c.createLinearGradient(254,0,338,0);
    fold.addColorStop(0,'#98785b');fold.addColorStop(.28,ink);fold.addColorStop(1,'#66503d');
    pen(c,fold,1.36,.14+.61*z*(1-z),shineEdge);
  } else pen(c,'#fffcf7',1.05,.29*(1-.5*z),shineEdge);
  c.restore();
  c.save();
  c.beginPath();c.rect(165,Y-96,181,748-Y);c.clip();
  pen(c,night?'#b58b60':ink,night?1.62:1.47,.87,shape);
  c.restore();
  stamp(c,image,cuff,pose);
}
function trouserFolds(c,night,x,y,ox,Y,iy,z,side) {
  const [paper,ink,tan]=colors(night);
  const outer=new Path2D(),light=new Path2D(),shadow=new Path2D();
  for(let i=0;i<43;i++){
    const p=i/42;
    const k=x-31+76*p;
    const top=Y-44+22*z+Math.sin(i*.36+side)*7;
    const low=y-6-31*Math.cos(Math.PI*p+.6)-Math.sin(.51*i+side)*11;
    const u=260+56*p+5*Math.sin(i*.31);
    outer.moveTo(u,top);
    outer.bezierCurveTo(u-10,Y-8,k-11,low-40,k+1,low);
  }
  pen(c,tan,.74,night?.22:.24,outer);
  for(let i=0;i<4;i++){
    const sx=271+i*7-9*z,sy=Y-41+i*3;
    const ex=x+3*i-22+side*6,ey=y-21-i*7-11*z;
    const u=(sx+ex)/2-7;
    const v=(sy+ey)/2;
    shadow.moveTo(sx,sy);shadow.quadraticCurveTo(u,v-12,ex,ey);
    light.moveTo(sx-2,sy+3);light.quadraticCurveTo(u-4,v-11,ex-3,ey+7);
  }
  pen(c,night?'#171312':'#907a67',2.8,.19,shadow);
  pen(c,night?tan:'#fff9ed',1.62,.53,light);
  c.save();c.translate(x-7,Y-31);
  c.rotate(-.21*z);
  const clothShadow=new Path2D('M41 0Q13 33 53 67Q19 22 41 0 M52 4Q44 24 56 42Q48 23 52 4 M32 13Q11 32 34 62Q19 38 32 13');
  const clothLight=new Path2D('M38 1Q16 27 43 52Q20 22 38 1 M27 13Q8 42 32 65Q9 39 27 13 M52 58Q45 38 61 19Q46 35 52 58');
  c.fillStyle=night?'#130e0a':'#765f46';c.globalAlpha=night?.76:.34;c.fill(clothShadow);
  c.fillStyle=night?ink:'#fffaf1';c.globalAlpha=night?.63:.85;c.fill(clothLight);
  c.restore();
  const calves=new Path2D(),outlines=new Path2D();
  for(let i=0;i<4;i++){
    const yy=y+12+i*13;
    calves.moveTo(ox-9,yy);
    calves.quadraticCurveTo(x-7,yy+11+side*4,x+43,yy+7+7*Math.sin(i+side));
    outlines.moveTo(ox-3,yy-2);outlines.quadraticCurveTo(x-9,yy+7,x+43,yy+5+7*Math.sin(i+side));
  }
  pen(c,night?ink:'#fff9ed',1.53,.43,calves);pen(c,tan,1.47,.35,outlines);
}

function rise(ctx,image,night,t){
  if(image&&!t)return ctx.drawImage(image,0,0,724,724);
  const pose=solve(t);
  stamp(ctx,image,image?fixed:shoes);
  sweep(ctx,image,night,t,pose);
  ctx.save();ctx.translate(697,0);ctx.scale(-1,1);
  sweep(ctx,image,night,t,pose,1);
  ctx.restore();
  const load=[0,-lift*t,0,0,0];
  if(image) {
    const mid=pose.H[1];
    const crease=new Path2D();crease.moveTo(348.5,mid-9);crease.quadraticCurveTo(346,mid+18,348.5,mid+39+7*(pose.b/1.84)**2);
    pen(ctx,night?'#a07b53':'#705e4a',1.5,.61,crease);
    block(ctx,image,hem,load,strip,night);
  }
  else stamp(ctx,null,chest,load);
}
export function draw(ctx,image,night,t){rise(ctx,image,night,t)}
export function ground(ctx,night,t){rise(ctx,null,night,t)}
