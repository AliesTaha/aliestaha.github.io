import {cut} from './pen.js';
import {arm, clear, elbow, line, rail, sleeve, steel} from './cable-pen.js';

export const duration=3190;
export const turn=.56;
const head='M464 290L462 266Q462 256 457 252Q448 248 451 233L454 229Q445 188 472 179Q502 165 518 195Q522 202 517 229L521 232Q522 244 514 252Q508 257 507 288Z';
const trunk='M466 285L426 296L407 321L405 366L400 409L403 445L391 464L342 470L298 484L281 499L279 602L290 626L283 650L259 668L319 677L309 646L313 609L325 538L365 533L369 606L377 630L354 662L400 670L391 641L407 556L432 548L423 670H477L476 554H541V533L515 521L517 480L502 441L515 396L535 355L554 326L533 301L497 285Z';
const leftHand='M284 284L281 272Q292 258 306 259L315 262L322 286L316 294L321 302L295 307Z';
const rightHand='M580 279L586 266Q590 260 605 266L616 273L614 292L605 304L603 310L581 305L584 298L575 289Z';
const stack='M189 319H215V275H239V319H267V474H248V490H216V474H189Z';
const connector='M418 249V234H421V208H434V236H439V269H414V251Z';
const bar='M274 291L344 261Q348 259 354 259L549 263L619 294';

function machine(c,img,night,drop) {
  c.clearRect(185,239,97,254);
  for (const offset of [127,254]) cut(c,img,'M185 109H282V239H185Z',0,offset);
  // Continue the three guide rods through the region vacated by the stack.
  for(const x of [205,227.4,249]){
    rail(c,night,x,104,493,9.3);
    if(night)line(c,`M${x-2} 104v493`,'#d4b492',.9,.8);
  }
  cut(c,img,'M265 451H302V515H265Z');
  cut(c,img,stack,0,drop);
}

function grip(c,img,night,drop,mask) {
  if(mask) {
    c.save();c.translate(0,-drop);
    c.strokeStyle=c.fillStyle;c.lineWidth=11;c.stroke(new Path2D(bar));
    c.fill(new Path2D(leftHand+rightHand));c.restore();return;
  }
  c.save();
  const behind=new Path2D('M0 0H724V724H0Z'+head);
  c.clip(behind,'evenodd');
  c.translate(0,-drop);
  steel(c,night,bar,14);
  line(c,'M275 287L347 255.5L549 259L619 290',night?'#e8ccab':'#f9f7f0',1.2,.84);
  for(let i=0;i<57;i++){
    const x=341+3.67*i,y=257+(x-341)*.019;
    line(c,`M${x} ${y}l4 8`,night?'#eccda1':'#504436',.88,.31);
  }
  cut(c,img,connector);
  c.restore();
}

function sketch(c,img,night,t,mask) {
  const drop=120*t;
  if(mask) {
    c.fill(new Path2D(head+trunk));
    c.fillRect(172,47,102,558);
    c.fillRect(190,321+drop,74,149);
    c.fillRect(287,445,115,34);
  }else {
    c.drawImage(img,0,0,724,724);
    clear(c,'M268 248H450V279H430L382 318L403 366L398 397L344 410L281 390L266 301Z M520 245H636V410H541L537 357L570 315L531 292L520 278Z');
    c.clearRect(411,203-drop,31,50+drop);
    machine(c,img,night,drop);
    steel(c,night,`M427 72V${215-drop}`,3);
    clear(c,'M448 253L463 253V268H448ZM507 254H523V271H507Z');
  }
  grip(c,img,night,drop,mask);
  for(const side of [-1,1]) {
    const left=side<0;
    const a=left?[412-3*t,322-9*t]:[543+3*t,325-9*t];
    const w=left?[306,296-drop]:[593,297-drop];
    const e=elbow(a,w,side,95,97,left?35+4*t:66-2*t,left?42+t:52+3*t);
    arm(c,night,a,e,w,mask,{begin:.29,stripe:left?.26:0,elbow:15.5,shoulder:21});
    sleeve(c,night,mask,a,e,side,left?{
      length:.4,width:24,neck:[440,294],under:[402,371],
      top:[[412+15*t,286],[398+7*t,294-10*t]],pit:[[401-8*t,362-32*t],[405-3*t,367-25*t]],seam:[441,336]
    }:{
      length:.43,width:22,neck:[521,295],under:[534,365],
      top:[[541-11*t,295],[558-18*t,300-17*t]],pit:[[537+13*t,364-27*t],[537+9*t,356-12*t]],seam:[517,322]
    });
    if(!mask)cut(c,img,left?leftHand:rightHand,0,-drop);
  }
}
export function ground(c,night,t){sketch(c,null,night,t,true);}
export function draw(c,img,night,t){sketch(c,img,night,t,false);}
