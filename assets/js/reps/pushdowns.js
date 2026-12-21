import {cut} from './pen.js';
import {arm,clear,line,steel} from './cable-pen.js';

export const duration=2880;
export const turn=.55;
const body='M339 160L339 135Q310 65 361 67Q411 68 382 136L383 160L431 185L447 237L419 250L413 289L426 391L421 512L423 617L413 658L425 684V703L379 704L376 677L383 649L373 616L375 547L360 451L346 546L345 635L334 662L336 701L291 703V681L306 657L295 607L298 480L294 390L308 284L301 248L275 239L287 191Z';
const poses={
  day:{
    mid:361,shift:0,span:81,
    trunk:'M300 0L302 257Q317 301 301 352L292 437H430L415 311L417 257L427 0Z',
    erase:'M238 281H302L306 299L302 340L293 389V435H238ZM421 281H491V435H433L427 380L417 329Z',
    hands:['M246 372Q257 377 269 374L271 383L278 394L278 413L269 415L265 432L244 432L246 413L237 404Z','M453 374L475 371L487 404L478 412L480 432H454V415L444 407L444 393Z'],
    grips:[[258,396],[466,396]]
  },
  night:{
    mid:360,shift:-7,span:80,
    trunk:'M295 0L307 259L308 301L296 379L294 433H425L422 362L411 294L412 263L423 0Z',
    erase:'M239 275H305L307 303L303 326L295 380L294 427H239ZM420 275H488V425H427L416 339L412 310Z',
    hands:['M246 364L267 365L271 376L279 388L276 404L268 406L268 426H244L245 407L238 395Z','M452 365L473 362L484 396L475 405L478 425H454L453 405L442 400L441 386Z'],
    grips:[[259,388],[463,388]]
  }
};

function rope(c,night,from,to,mask){
  c.save();
  const dx=to[0]-from[0],dy=to[1]-from[1],d=Math.hypot(dx,dy);
  c.translate(...from);c.rotate(Math.atan2(dy,dx));
  const path=new Path2D(`M0 0H${d}`);
  if(mask){
    c.strokeStyle=c.fillStyle;c.lineWidth=8;c.stroke(path);
  }else{
    c.strokeStyle=night?'#d0b28b':'#322a22';c.lineWidth=10.2;c.stroke(path);
    c.strokeStyle=night?'#423326':'#67594e';c.lineWidth=8;c.stroke(path);
    for(let i=3;i<d;i+=5.1){
      line(c,`M${i} -4Q${i+3} 0 ${i-2} 4`,night?'#241c14':'#342c24',2.15);
      line(c,`M${i-1.2} -4Q${i+2} 0 ${i-3} 4`,night?'#c6a986':'#a79983',1.1,.91);
    }
  }
  c.restore();
}

function plates(c,img,night,mask,lift){
  const [x,y,w,h]=night?[219,481,35,77]:[217,488,34,75];
  if(mask){
    c.fillRect(x+1,y+14-lift,w-3,h-15);
    c.fillRect(x+1,y+h,w-3,68);
    return;
  }
  const mid=night?232:229;
  c.clearRect(x,y,w,h);
  if(lift>0)steel(c,night,`M${mid} ${y+h-lift}v${lift}`,7);
  cut(c,img,`M${x} ${y}h${w}v${h}h-${w}Z`,0,-lift);
  const strip=night?'#d6b692':'#443b32';
  line(c,`M${x} ${y+h-lift-.7}h${w-2}`,strip,1.4);
  line(c,`M${x} ${y+h}h${w-2}`,strip,1);
}

function sketch(c,img,night,t,mask){
  const pose=night?poses.night:poses.day;
  const {mid,span,shift}=pose;
  // The original print has the stack resting, even with elbows straight.
  // Take up the cable briefly at lockout before releasing the arms.
  const phase=Math.acos(1-2*t)/Math.PI;
  const ease=x=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,x)));
  const take=ease(phase/.13);
  const flex=ease((phase-.105)/.895);
  const press=take*(1-flex);
  const lift=24*press;
  if(mask){
    c.fill(new Path2D(body));
    c.fillRect(202,28,14,608);c.fillRect(506,29,14,608);
  }else{
    c.drawImage(img,0,0,724,724);
    clear(c,pose.erase);
  }

  plates(c,img,night,mask,lift);
  c.save();
  c.clip(new Path2D('M0 0H724V724H0Z'+pose.trunk),'evenodd');
  for(const side of [-1,1]){
    const k=side<0?0:1;
    const fixed=pose.grips[k];
    const a=[mid+side*(span-9),249+shift],e=[mid+side*(span+1.5*Math.sin(Math.PI*flex)+1.4*press),288+shift+3.3*press];
    // Rotate around the elbow into depth. The forearm recedes in front
    // of the shirt; its projection shortens as the handles come together.
    const theta=1.47*flex,co=Math.cos(theta),si=Math.sin(theta);
    const w=[e[0]+side*(22*co-31*si),e[1]+86*co-9.6*si];
    const grip=[e[0]+(fixed[0]-mid-side*span)*co-40*side*si,e[1]+(fixed[1]-288-shift)*co-12*si];
    const z=21*co+105*si;
    const rise=Math.sqrt(169*169-(grip[0]-mid)**2-(z-68)**2);
    rope(c,night,[mid,grip[1]-rise],grip,mask);
    c.save();
    c.translate(...grip);
    c.rotate(Math.atan2(mid-grip[0],rise)+side*.63);
    c.translate(-fixed[0],-fixed[1]);
    if(mask)c.fill(new Path2D(pose.hands[k]));
    else cut(c,img,pose.hands[k]);
    c.restore();
    arm(c,night,a,e,w,mask,{begin:.19,elbow:15.8,wrist:10.2,shoulder:16.8,rear:true,fold:(k?Math.PI:0)+side*.38*theta,stripe:k?.23:0});
  }
  c.restore();
  if(!mask){
    const cap=night?'M260 209H458V240L415 248H304L260 239Z':'M260 210H460V242L417 252H304L260 242Z';
    cut(c,img,cap);
  }
}
export function ground(c,night,t){sketch(c,null,night,t,true);}
export function draw(c,img,night,t){sketch(c,img,night,t,false);}
