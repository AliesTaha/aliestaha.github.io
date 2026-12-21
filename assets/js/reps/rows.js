import {cut, elbow} from './pen.js';
import {arm, clear, line, sleeve} from './cable-pen.js';

export const duration=2940;
export const turn=.56;
const body='M169 218L171 184Q142 121 183 111Q234 99 231 149L222 178V220L251 242L249 361L260 427L316 431Q380 413 407 478L445 530L464 513L488 533L468 610L397 602L378 584L324 609L348 568L304 535L62 525L32 534L29 512L53 485L57 394L80 310L89 259L111 243Z M116 329L89 378L76 497L107 494L120 375Z';
const weights='M526 233H536V216H560V199H583V220H599V230H608V380H526Z';
const handle='M279 379L285 369L293 363V352L300 347L322 349Q345 348 344 379L379 388L383 401L362 398L343 394Q341 417 320 419L291 422L290 407L280 401Q287 391 279 379Z M313 359L327 360Q334 364 334 379L328 387L332 394Q332 410 315 410L315 402L320 393L322 378L313 368Z';

function mechanism(c,img,night,dx,dy) {
  const drop=Math.hypot(dx,dy);
  c.clearRect(526,192,82,184);
  for(const off of [92,184])cut(c,img,'M526 97H608V193H526Z',0,off);
  cut(c,img,weights,0,drop);
  // The moving plates pass behind both the fixed sheave and the footrest.
  cut(c,img,'M537 435Q538 411 559 411L570 410Q593 410 594 434Q593 461 565 459Q541 460 537 435Z');
  cut(c,img,'M510 420L550 430L551 439L510 428Z M519 476L568 478Q580 480 573 501L557 540H514Z');
  c.clearRect(342,378,159,46);
  const cable=`M${376+dx} ${397+dy}L548 434`;
  line(c,cable,night?'#e3c89e':'#56473a',4);
  line(c,cable,night?'#493625':'#b0a28f',1.7);
}

function sidePanel(c,night,mask){
  const edge='M237 290Q234 369 263 426';
  const area=new Path2D(edge+'Q208 385 214 327Z');
  if(mask){ c.fill(area);return; }
  const ink=night?'#e6c5a0':'#645448';
  c.save();
  const g=c.createLinearGradient(216,0,261,0);
  const tones=night?['#1b1612','#241d16','#1f1914','#574332']:['#ded6c9','#dbd2c4','#c8bcab','#8e8271'];
  g.addColorStop(0,tones[0]+'00');
  tones.forEach((v,i)=>g.addColorStop((3+i*4)/15,v));
  c.fillStyle=g;c.fill(area);c.clip(new Path2D(edge+'L191 421L190 289Z'));
  for(let i=0;i<10;i++){
    line(c,`M257 ${324+8*i}q-9 22 ${-41+11*Math.sin(i*5.5)} ${45+8*Math.sin(i*3.9)}`,ink,1.35,night?.56:.28);
    line(c,`M252 ${320+8*i}q-7 18 -28 28`,ink,.76,.46);
  }

  for(let i=0;i<18;i++){
    line(c,`M${245+i*.2} ${332+i*2.4}q-5 ${10+i*.44} ${-12-i*.68} ${19+i*.71}`,ink,
      1.04,(night?.33:.16)*(.61+.35*Math.sin(i*3.1)));
  }
  c.restore();
  line(c,edge,ink,1.44);
}

function sketch(c,img,night,t,mask) {
  // The chain ends at (376,397) and feeds the fixed sheave at (548,434).
  // Slow the return just before full reach so the elbow settles softly.
  const reach=t+.74*t*t*(1-t);
  const dx=128*reach,dy=dx*37/172;
  const a=[255+10*reach,285-2*reach,0],w=[288+dx,385+dy,58+5*reach];
  const e=elbow(a,w,106,103,[-4,99,-38]);
  if(mask) {
    c.fill(new Path2D(body),'evenodd');
    c.fillRect(511,54,120,439);c.fillRect(611,490,22,92);
    c.fillRect(529,235+Math.hypot(dx,dy),77,139);
  }else {
    c.drawImage(img,0,0,724,724);
    clear(c,'M232 225L330 245L359 381V421L286 424L249 402L228 380L228 328Z');
    mechanism(c,img,night,dx,dy);
  }
  sidePanel(c,night,mask);
  arm(c,night,a,e,w,mask,{begin:.27,elbow:18,shoulder:22,wrist:14});
  sleeve(c,night,mask,a,e,1,{
    pleats:true,length:.43,width:26,neck:[222,217],under:[232,337],
    top:[[253,243-12*reach],[301+9*reach,232+18*reach]],pit:[[236+5*reach,323],[232+4*reach,325]],seam:[240+5*reach,255]
  });
  c.save();
  c.translate(dx,dy);
  if(mask)c.fill(new Path2D(handle),'evenodd');
  else {
    c.clip(new Path2D(handle),'evenodd');
    c.drawImage(img,0,0,724,724);
  }
  c.restore();
}
export function ground(c,night,t){sketch(c,null,night,t,true);}
export function draw(c,img,night,t){sketch(c,img,night,t,false);}
