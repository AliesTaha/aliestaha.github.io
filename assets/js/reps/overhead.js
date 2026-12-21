import {cut,elbow,limb,bone} from './pen.js';
export const duration=3070;
const center='M311 204L338 188L338 174Q325 160 328 136Q317 97 360 95Q402 98 389 142L388 158L380 171L380 188L410 201L415 258H299Z';
const body='M220 306L289 247L310 217L328 194L338 185V171L326 157L319 92H400L390 163L381 177V188L390 195L425 243L488 313L724 607V724H0V607Z';
const arms=[
  {sign:-1,fore:'M221 80H257L255 98L274 119L281 153L267 163L251 158L238 134L232 108Z',
    dark:'M225 80H254L252 95L267 118L276 145L271 157L262 162L251 154L238 126L234 105Z'},
  {sign:1,fore:'M462 80H495L485 108L473 144L461 166L442 162L433 147L444 120L455 102Z',
    dark:'M465 80H491L485 102L476 130L468 151L460 163L448 164L436 147L448 128L461 103Z'}
];
// The shoulder seam runs from the collar to the rotating cuff.
// Local +x points toward the hand on either side of the spine.
function sleeve(c,image,night,side,a,e){
  const dx=side*(e[0]-a[0]),dy=e[1]-a[1],d=Math.hypot(dx,dy);
  const U=dx/d,V=dy/d,A=a[1];
  const Q=(r,z)=>[55+U*r+V*z,A+V*r-U*z];
  const cuff=d-40;
  const hi=Q(cuff,15.6),lo=Q(cuff,-22.3);
  const fall=Math.max(0,V)**1.35;
  const neck=[31,195],under=[65-5*fall,247+14*fall];
  const rise=V*.5+.5;
  const top=`M${neck}C${42+18*rise} ${191-2*rise} ${Q(cuff-20,18)} ${hi}`;
  const hem=Math.min(18,.44*Math.hypot(lo[0]-under[0],lo[1]-under[1]));
  const bottom=`C${Q(cuff-hem,-22)} ${under[0]+.14*(lo[0]-under[0])} ${under[1]-hem} ${under}`;
  const rim=top+`L${Q(cuff,16)}Q${Q(d-15,17)} ${Q(d,11.75)}C${Q(d+14,11.75)} ${Q(d+14,-11.75)} ${Q(d,-11.75)}Q${Q(d-15,-19)} ${Q(cuff,-22)}L${lo}`+bottom;
  const plate=new Path2D(rim+`L48 232L34 213Z`);
  c.save();c.translate(359,0);c.scale(side,1);
  if(!image){c.fill(plate);c.restore();return;}
  const ink=night?'#e1c296':'#665847',paper=night?'#211b17':'#f6eee4';
  c.fillStyle=paper;
  c.fill(plate);
  c.strokeStyle=ink;c.lineWidth=night?1.48:1.06;c.stroke(new Path2D(top));
  c.stroke(new Path2D(`M${lo}`+bottom));
  c.clip(plate);
  c.save();
  const angle=Math.atan2(dy,dx)-Math.atan2(-63,41);
  c.translate(side*(e[0]-359),e[1]);c.rotate(angle);c.translate(-96,-148);
  c.beginPath();c.moveTo(44,144);c.lineTo(108,119);c.lineTo(136,182);c.lineTo(48,244);c.lineTo(25,210);c.closePath();
  c.clip();
  c.scale(side,1);c.translate(-359,0);
  c.drawImage(image,0,0,724,724);
  c.restore();

  const grad=c.createLinearGradient(34,201,68,201);
  grad.addColorStop(0,paper);grad.addColorStop(1,paper+'00');
  c.fillStyle=grad;c.fillRect(20,140,100,140);
  c.globalAlpha=.53;c.stroke(new Path2D(top));
  const tone=night?.154:.068;
  for(let i=0;i<5;i++){
    const n=i*4.98+1.87*Math.sin(4.2*i);
    c.lineWidth=night?.97:.77;
    for(let j=0;j<7;j++){
      const x=34+n+j*.77;
      c.globalAlpha=tone*(.26+.51*Math.cos(j*.46)**2);
      c.beginPath();
      c.moveTo(x,189-2*rise);
      c.bezierCurveTo(x+8,202,x-4+n*.55,203+j*.8,x+9,209+7*Math.sin(i*4.2+j*.34));
      c.moveTo(under[0]+(n+j)*.51-10,under[1]+7);
      c.quadraticCurveTo(54+n*.88,227+j*.9,49+n,212+j*.78+6*Math.sin(i*2.3+j*.46));
      c.stroke();
    }
  }
  c.restore();
}
function sketch(c,img,n,t,mask) {
  if(!mask&&!t)return c.drawImage(img,0,0,724,724);
  // The wrists share a fixed height on the bar as the elbows fold.
  const dy=145*t;
  const y=65+dy;
  if(mask){
    c.fillRect(105,y-4,514,8);
    c.fillRect(148,dy+12,24,118);c.fillRect(548,dy+12,24,118);
    c.fill(new Path2D('M311 210L341 178L336 131Q354 100 381 121L376 189L404 207L411 373L430 598L443 678H403L363 419L322 671H263L296 608L311 373Z'));
  }else{
    cut(c,img,'M94 0H634V145H526V78H450V86H263V78H196V145H94Z',0,dy);
    c.save();c.globalCompositeOperation='destination-out';c.fill(new Path2D(center));c.restore();
    if(n)c.globalCompositeOperation='lighten';
    cut(c,img,body);
    c.globalCompositeOperation='source-over';
  }
  for(const {sign,fore,dark} of arms){
    const a=[359+sign*55,211+11*t,0],b=[359+sign*118,y+10,45+22*t];
    const e=elbow(a,b,79,79,[sign*32,64,4]);
    if(mask){
      sleeve(c,null,n,sign,a,e);
      limb(c,n,e,b,15,10,'arm',true);
      continue;
    }
    const pivot=[359+sign*96,148],wrist=[b[0],75];
    sleeve(c,img,n,sign,a,e);
    bone(c,img,n?dark:fore,wrist,pivot,b,e);
  }
  if(!mask){
    if(n)c.globalCompositeOperation='lighten';
    cut(c,img,'M220 45H264V75L249 82H229ZM455 45H501L487 82H466Z',0,dy);
    c.globalCompositeOperation='source-over';
  }
}
export function ground(c,n,t){sketch(c,null,n,t,true);}
export function draw(c,image,n,t){sketch(c,image,n,t,false);}
