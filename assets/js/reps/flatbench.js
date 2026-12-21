import { stamp, block, pen, colors } from './bench-ink.js';

const body=new Path2D('M106 421Q107 372 153 367Q182 368 201 385L211 377L225 368Q254 343 332 358L410 375Q476 364 504 378Q626 354 631 404L644 487L633 584L697 629L687 648L579 647L596 565L573 486L568 454L539 459L533 557L542 581L571 605L557 620L489 616L498 556L485 519L460 524L445 620L486 624L497 646L361 642L370 614L413 614L421 530L165 551L154 657L203 663L217 690L53 685L76 655H104L115 549L66 535V501L150 483Q105 472 104 421Z');
const base=new Path2D('M5 480H139Q103 470 100 416Q105 364 155 364L199 364L230 366Q260 347 342 358L396 379L416 375L472 354H715V724H5Z');
const farBar=new Path2D('M18 135L46 134Q50 56 92 55Q138 53 146 133H166Q184 108 216 132H290V150H215L199 170H172L164 151H146Q143 234 96 236Q48 232 46 152H18Z');
const farEdge=new Path2D('M4 38H157V115H230V129H290V154H227L201 172H166V157H152V250H4Z');
const nearBar=new Path2D('M289 133H401Q420 104 451 132H523Q528 48 570 49Q620 42 622 132L669 133V151H622Q620 249 573 245Q524 248 522 150H451L446 169H416L401 150H289Z');
const nearEdge=new Path2D('M289 129H395V108H469V127H514V28H699V256H514V155H454L447 171H413L401 155H289Z');
const farForearm=new Path2D('M169 156H201L197 196Q208 246 197 277Q169 296 155 270Q155 224 169 188Z');
const farSkin=new Path2D('M168 164H202L210 257L197 277Q174 296 150 271L147 217Z');
const nearForearm=new Path2D('M416 157H446L441 229L429 293Q400 309 386 282Q383 248 406 212Z');
const nearSkin=new Path2D('M414 164H448L450 238L430 288Q409 308 383 282L379 217Z');
const farArm=new Path2D('M154 269L198 264L216 352L236 370L160 393Q147 332 154 269Z');
const farEdgeArm=new Path2D('M142 269Q180 248 205 270L228 347L230 369H140Z');
const nearArm=new Path2D('M383 282Q402 268 431 282L416 342Q398 431 362 453Q321 482 305 437Q292 396 345 360Z');
const nearArmInk=new Path2D('M382 282Q402 265 432 282Q422 337 406 377Q400 410 371 447Q333 483 307 441Q287 401 342 360Z');

const contour = new Path2D('M316 356Q365 360 382 369Q391 373 419 376');
const bridge = new Path2D('M316 356Q365 360 382 369Q391 373 419 376Q407 391 408 416L328 396Q335 366 316 356Z');
function shirt(c,image,night){
  if(!image)return c.fill(bridge);
  c.save();
  const [paper,ink,tan]=colors(night);
  const shade=c.createLinearGradient(320,0,346,0);
  shade.addColorStop(0,paper+"00");shade.addColorStop(1,paper);
  c.fillStyle=shade;c.fill(bridge);
  pen(c,ink,night?1.84:1.12,.81,contour);
  c.clip(bridge);
  const folds=new Path2D(),hatch=new Path2D();
  for(let i=0;i<4;i++){
    const x=333+19*i,y=358+2.8*i;
    folds.moveTo(x,y);folds.bezierCurveTo(x+5,y+1,x+17,y+9,x+22,y+26);
  }
  for(let j=1;j<24;j++){
    const x=338+2.8*j,y=358+.65*j;
    hatch.moveTo(x,y+4*Math.sin(j));hatch.quadraticCurveTo(x+12,y+7,x+18,y+23+5*Math.sin(j*.55));
  }
  pen(c,ink,1.9,night?.76:.37,folds);pen(c,tan,.7,night?.4:.34,hatch);
  c.restore();
}

function elbow(c,night,t,x,y,a,b){
  const [paper,ink,tan]=colors(night);
  c.save();c.translate(x,y);
  const start=b+Math.PI/2,end=a+Math.PI/2;
  const skin=new Path2D();
  skin.arc(0,0,22,start-.13,end+.13);
  skin.quadraticCurveTo(-12,-16,22*Math.cos(start),22*Math.sin(start));skin.closePath();
  const grad=c.createRadialGradient(0,0,5,0,0,24);
  grad.addColorStop(0,night?'#35271b00':'#d5cab800');
  grad.addColorStop(.51,night?'#30251d40':'#d7cbbc77');
  grad.addColorStop(.75,night?'#47341e':'#d6cdbf');
  grad.addColorStop(1,night?'#775f45':'#bfb7ac');
  c.fillStyle=grad;c.fill(skin);
  const line=new Path2D();line.arc(0,0,22,start-.19,end+.18);
  pen(c,ink,night?2:1.2,.89,line);
  c.clip(skin);
  const h=new Path2D();
  for(let i=-20;i<=25;i+=2){
    h.moveTo(i,-4);h.quadraticCurveTo(i+11,6,i+3,25);
  }
  pen(c,tan,.76,night?.26:.18,h);
  c.restore();
}

function press(ctx,image,night,t){
  if(image&&!t)return ctx.drawImage(image,0,0,724,724);
  const dx=43*t,dy=201*t;
  const bar=[dx,dy,0,0,0];
  // The forearm at the far side turns into depth. Its upper sleeve
  // disappears behind the head and bench as the hand approaches the chest.
  const fa=.47*t;
  const far=[185+dx,163+dy,fa,185,163];
  const fx=185+dx-8*Math.cos(fa)-108*Math.sin(fa);
  const fy=163+dy-8*Math.sin(fa)+108*Math.cos(fa);
  const behind=[fx,fy,-.17*t,177,271];
  ctx.save();
  if(image){ctx.beginPath();ctx.rect(0,0,724,469);ctx.clip();}
  stamp(ctx,image,image?farEdgeArm:farArm,behind);
  stamp(ctx,image,image?farSkin:farForearm,far);
  block(ctx,image,farBar,bar,farEdge,night);
  ctx.restore();
  block(ctx,image,body,null,base,night);
  shirt(ctx,image,night);

  // Two rigid links. The elbow is the outward intersection of circles
  // centred on the shoulder and the fixed point of contact on the bar.
  const sx=343,sy=418,ex=405,ey=282,hx=431,hy=164;
  const u=hx+dx-sx,v=hy+dy-sy;
  const r2=(ex-sx)**2+(ey-sy)**2;
  const l2=(hx-ex)**2+(hy-ey)**2;
  const d2=u*u+v*v;
  const along=.5*(d2+r2-l2)/d2;
  const normal=Math.sqrt(Math.max(0,r2/d2-along*along));
  const x=u*along-v*normal,y=v*along+u*normal;
  const upper=[sx,sy,Math.atan2(y,x)-Math.atan2(ey-sy,ex-sx),sx,sy];
  const lower=[hx+dx,hy+dy,Math.atan2(y-v,x-u)-Math.atan2(ey-hy,ex-hx),hx,hy];
  block(ctx,image,nearArm,upper,nearArmInk,night);
  block(ctx,image,nearForearm,lower,nearSkin,night);
  if(image)elbow(ctx,night,t,sx+x,sy+y,Math.atan2(y,x),Math.atan2(v-y,u-x));
  block(ctx,image,nearBar,bar,nearEdge,night);
}
export function draw(ctx,image,night,t){press(ctx,image,night,t)}
export function ground(ctx,night,t){press(ctx,null,night,t)}
