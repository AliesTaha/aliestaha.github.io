import {cut,elbow,limb} from './pen.js';
export const duration=3150;
const figure='M336 115Q320 122 298 127Q286 134 274 150L278 165L297 189L301 243L293 265L293 298L273 400L282 458L315 488L289 556L330 567L342 608L380 605L406 530L401 484L440 431L436 312L417 286L421 189L440 165L444 150Q432 134 417 127L381 116L381 98L389 85L393 68L402 16L313 12L323 76L330 85L336 98Z';
const torso='M341 103Q322 81 330 50Q356 9 384 48L380 114L425 138L413 228L416 301Q440 419 410 449L384 484L390 520L365 584L348 580L344 535L308 548L329 487L290 417L303 310L305 206L289 144L336 114Z';
const grip='M222 77H278V105L257 116Q247 119 234 115L222 105ZM440 77H496V106L482 115Q472 119 462 116L440 105Z';
const upper=[
 'M235 187Q244 169 260 154L275 144Q268 167 291 188Q281 208 262 210Q243 210 237 203Z',
 'M442 145Q462 154 481 187L477 212Q479 203 473 206Q458 212 446 206Q434 202 427 188Q448 165 442 145Z'
];
const forearm=[
 'M233 111H258L254 157Q253 168 256 186Q262 211 226 211L214 174Z',
 'M460 111H484L503 192L495 211Q460 214 463 187L463 154Z'
];
function angled(c,image,path,u,v,a,b) {
 const direction=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
 c.save();
 c.translate(a[0],a[1]);c.rotate(direction(a,b)-direction(u,v));c.translate(-u[0],-u[1]);
 cut(c,image,path);
 c.restore();
}
function stroke(c,night,path,weight,opacity){
  c.save();
  c.lineWidth=weight;
  c.globalAlpha=opacity;
  c.strokeStyle=night?'#e3c39e':'#675746';c.stroke(path);
  c.restore();
}

// Work in the left shoulder's local frame and reflect it for the far arm.
function shoulder(c,night,sign,dy,e,mask) {
  c.save();
  c.translate(359,dy);c.scale(-sign,1);c.translate(-359,0);
  const x=359-sign*(e[0]-359),y=e[1]-dy;
  const angle=Math.atan2(156-y,294-x)-Math.atan2(-37,55);
  const C=Math.cos(angle),S=Math.sin(angle);
  const at=(X,Y)=>[x+C*(X-239)-S*(Y-193),y+S*(X-239)+C*(Y-193)];
  const p=at(263,161),q=at(278,194);
  const top=new Path2D(),base=new Path2D();
  for(const path of [top,base]){
    path.moveTo(...q);
    path.bezierCurveTo(q[0]+12*C,q[1]+12*S,285,175+dy*.06,302,188);
  }
  top.moveTo(310,126);base.lineTo(310,126);
  for(const path of [top,base])path.quadraticCurveTo(.5*(310+p[0])-4,123+dy*.045,...p);
  if(mask){c.fill(base);c.restore();return;}
  const g=c.createLinearGradient(...p,...q);
  const tones=night?['#33251e','#251e19','#201b19','#30231a']:['#e8dfd2','#f3eee4','#e6dfd4','#b3a694'];
  tones.forEach((tone,j)=>g.addColorStop(j/3,tone));
  c.fillStyle=g;c.fill(base);stroke(c,night,top,1.16,.71);c.clip(base);
  const seam=new Path2D(),hatch=new Path2D();
  for(let j=0;j<3;j++){
    seam.moveTo(...at(263+j*6,150));seam.bezierCurveTo(...at(257+j*6,167),...at(267+j*6,194),...at(287+j*6,198));
  }
  for(let j=0;j<20;j++){
    const d=j*1.65;
    hatch.moveTo(...at(259+d,189+4*Math.sin(j*.5)));
    hatch.quadraticCurveTo(...at(269+d,197),...at(288+d,204));
    hatch.moveTo(...at(252+d,151));
    hatch.quadraticCurveTo(...at(257+d,160),...at(261+d,168+6*Math.sin(j*.6)));
  }
  for(let j=0;j<13;j++){
    const u=j*2.4;
    hatch.moveTo(...at(271+u,151+5*Math.sin(j)));
    hatch.bezierCurveTo(...at(279+u,166),...at(278+u,175),...at(288+u,184+6*Math.sin(j*.63)));
  }
  stroke(c,night,seam,1.22,night?.44:.21);stroke(c,night,hatch,.79,night?.24:.21);
  c.restore();
}

// A creased sliver inside the elbow joins the rotating ink to the sleeve.
function bridge(c,night,s,a,b,e) {
  const unit=p=>{const x=p[0]-e[0],y=p[1]-e[1],d=Math.hypot(x,y);return [x/d,y/d]};
  const [u,v]=unit(a),[l,m]=unit(b);
  c.save();c.translate(e[0],e[1]);
  c.beginPath();c.arc(0,0,14.7,0,Math.PI*2);
  c.fillStyle=night?'#31241c':'#c4b5a4';c.fill();
  const edge=new Path2D();
  const p=[25*l+12*m*s,25*m-12*l*s],q=[19*u-13*v*s,19*v+13*u*s];
  edge.moveTo(...p);edge.quadraticCurveTo((m-v)*9.3*s,(u-l)*9.3*s,...q);
  const fill=new Path2D(edge);fill.lineTo(u*30+s*v*15,v*30-s*u*15);
  fill.lineTo(l*28-m*s*14,m*28+l*s*14);fill.closePath();
  c.fillStyle=night?'#31241c':'#cec1b3';c.fill(fill);
  stroke(c,night,edge,1.15,.54);
  c.clip(fill);const h=new Path2D();
  for(let j=-16;j<30;j+=1.9){
    h.moveTo(-s*24,j);h.quadraticCurveTo(-s*8,j-3,s*7,j-19);
  }
  stroke(c,night,h,.68,.21);
  c.restore();
}

function sketch(c,img,night,t,mask) {
  if(!mask && !t) return c.drawImage(img,0,0,724,724);
  const dy=t*100;
  c.save();
  if(mask){
    c.fillRect(176,91,366,6);
    c.fill(new Path2D('M231 95Q239 78 262 85L268 103L254 116H235Z M450 100L457 83Q486 78 490 96L482 114H462Z'));
    for(const x of [174,535])c.fillRect(x,73,13,539);
    c.save();c.translate(0,dy);c.fill(new Path2D(torso));c.restore();
  }else{
    // Retain the grip highlights and reuse the two short bare lengths
    // of shaft to continue the bar behind the descending head.
    cut(c,img,'M101 55H213V81H321V105H216V597H503V105H395V81H505V55H621V580H724V724H0V580H101Z');
    cut(c,img,'M281 85H324V104H281Z',40,0);
    cut(c,img,'M394 85H425V104H394Z',-30,0);
    if(night)c.globalCompositeOperation='lighten';
  }
  for(let i=0;i<2;i++){
    const sign=i?1:-1;
    const a=[359+sign*65,156+dy,0],b=[359+sign*110,101,120];
    const e=elbow(a,b,98,104,[sign*55,34,74]);
    const u=[a[0],156],v=[359+sign*120,193];
    shoulder(c,night,sign,dy,e,mask);
    if(mask){
      limb(c,night,a,e,21,16,'arm',true);
      limb(c,night,e,b,16,10,'arm',true);
      continue;
    }
    bridge(c,night,sign,a,b,e);
    angled(c,img,upper[i],v,u,e,a);
    angled(c,img,forearm[i],b,v,b,e);
  }
  if(!mask){
    c.save();
    c.translate(0,dy);
    c.globalCompositeOperation='destination-out';
    c.fill(new Path2D('M325 68C321 8 395 7 390 68L381 95V119H336V95Z'));
    c.restore();
    cut(c,img,figure,0,dy);
    cut(c,img,grip);
  }
  c.restore();
}
export function ground(c,night,t){sketch(c,null,night,t,true);}
export function draw(c,img,night,t){sketch(c,img,night,t,false);}
