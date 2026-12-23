import { turn, hinge, stamp, joint, point, pen, colors } from './bench-ink.js';

const body = new Path2D('M263 159H374V282L380 293Q406 287 417 296L428 318L441 348L465 371L595 361L724 540V724H0V591L205 578V388L248 370L247 340L257 313L273 297L294 290L293 266H263Z');
// The hems of the raised sleeves. They stay on the shirt until the arms
// have dropped far enough to cover them, then leave no smudge behind.
const hems = new Path2D('M248 370L222 321L250 311L273 297L257 313L247 340Z M417 296L451 326L448 346L465 371L441 348L428 318Z');
const shield = new Path2D('M301 292L300 270Q256 169 323 181Q369 188 349 258L355 287L388 290L414 277Q447 284 438 342L460 405Q558 366 571 423L582 475L566 565L536 556L521 462L489 478L486 518L447 531L475 624L444 622L420 539L412 543L337 643L307 646L338 494L292 471L279 547L244 549L239 480Q241 404 280 407L249 353Q218 317 256 285Z');
const back = new Path2D('M254 338Q243 316 267 295Q278 288 310 292H361Q381 293 388 318L442 464L421 486L336 491L300 447Z');
const leftBicep = new Path2D('M189 231Q201 216 213 225L234 232L256 254L265 276Q270 307 249 319L227 329L197 290Z');
const rightBicep = new Path2D('M462 232Q489 219 508 227L521 253L471 322L446 338Q409 317 418 275L434 256Z');
const leftGrip = new Path2D('M144 61H336V161H269L241 210L231 227Q223 242 207 245Q194 245 188 232L172 166H144Z');
const rightGrip = new Path2D('M395 54H579V161H530L506 238Q499 250 484 246Q473 243 466 229L467 189L471 147L461 138L451 154H395Z');

const upperL=new Path2D('M141 58H339V161H253V199H141Z');
const upperR=new Path2D('M388 58H575V199H388Z');
const lowerL=new Path2D('M179 184H233L228 228Q222 244 207 245Q195 246 187 230Z');
const lowerR=new Path2D('M463 184H517L505 237Q498 249 484 246Q471 242 465 228Z');
const leftMask=new Path2D('M159 97L177 76H207L219 99Q240 91 262 98L279 76H307L324 98V130L308 150H280L261 127L245 139L234 187L231 228Q219 250 195 238L194 198L218 134L206 150H177L159 131Z');
const rightMask=new Path2D('M400 97L415 77H445L459 99Q479 89 502 100L519 78H549L564 99V130L548 151H518L502 128L500 162L508 205L504 237Q494 250 468 235V193L476 144L459 131L444 151H414L400 131Z');
const armL=new Path2D('M193 232L229 231Q249 245 263 276L260 305L240 329L216 300Z');
const armR=new Path2D('M469 233L504 232L471 301L443 334L409 298L429 272Z');
function shoulder(c,image,night,t,pose,s) {
  const left=s>0;
  const X=left?295:379,Y=(night?286:292)+(left?0:1);
  const [px,py]=point(pose,left?258:429,night?271:274);
  const [qx,qy]=point(pose,left?226:455,night?317:320);
  const x=s*(px-X), y=py-Y;
  const q=s*(qx-X), b=qy-Y;
  const d=new Path2D();
  d.moveTo(0,0);d.bezierCurveTo(-17,-2,-31-22*t,-13*t-6,x,y);
  d.lineTo(q,b);
  d.quadraticCurveTo(-39,56,0,57);d.closePath();
  c.save();c.translate(X,Y);c.scale(s,1);
  if(!image){c.fill(d);c.restore();return;}
  const [paper,ink,tan]=colors(night);
  c.fillStyle=paper;c.fill(d);
  const a=new Path2D();a.moveTo(0,0);a.bezierCurveTo(-17,-2,-31-22*t,-13*t-6,x,y);
  pen(c,ink,night?1.7:1.2,.78,a);
  c.clip(d);
  const folds=new Path2D(),hatch=new Path2D();
  for(let i=0;i<3;i++){
    const u=i*6;
    folds.moveTo(-7-u,-8);folds.bezierCurveTo(-22-u,6-u,-42-u,4,-56-u,20);
    folds.moveTo(-14-u,37);folds.quadraticCurveTo(-19-u,47,-40-u,43);
  }
  for(let i=0;i<21;i++){
    hatch.moveTo(-9-1.9*i,8-i*.45+2*Math.sin(i));hatch.quadraticCurveTo(-25-1.8*i,6,-36-1.4*i,23-6*Math.cos(i*.35));
  }
  pen(c,tan,.92,night?.27:.23,hatch);
  pen(c,ink,1.12,night?.49:.27,folds);
  c.restore();
}

function paint(ctx,image,night,t) {
  if (image && !t) return ctx.drawImage(image,0,0,724,724);
  const left=turn(267,318,-1.48*t), right=turn(418,317,1.395*t);
  const wristL=hinge(211,230,left,-.196*t), wristR=hinge(486,231,right,.115*t);
  ctx.save();
  {
    shoulder(ctx,image,night,t,left,1);
    shoulder(ctx,image,night,t,right,-1);
  }
  stamp(ctx,image,image?body:shield);
  if(image&&t<.6){
    ctx.save();
    ctx.globalAlpha=Math.min(1,(.6-t)/.3);
    stamp(ctx,image,hems);
    ctx.restore();
  }
  if(image){
    joint(ctx,night,t,wristL,1);
    joint(ctx,night,t,wristR,-1);
  }
  if(!image) {
    stamp(ctx,null,armL,left);stamp(ctx,null,armR,right);
    stamp(ctx,null,leftMask,wristL);stamp(ctx,null,rightMask,wristR);
    ctx.restore();return;
  }
  if(night)ctx.globalCompositeOperation="lighten";
  stamp(ctx,image,leftBicep,left);
  stamp(ctx,image,rightBicep,right);
  ctx.globalCompositeOperation="source-over";
  if(image)stamp(ctx,image,back);
  if(night&&image){
    ctx.save();
    ctx.globalCompositeOperation='lighten';
    stamp(ctx,image,upperL,wristL);
    stamp(ctx,image,upperR,wristR);
    ctx.restore();
    stamp(ctx,image,lowerL,wristL);stamp(ctx,image,lowerR,wristR);
  }else{
  stamp(ctx,image,leftGrip,wristL);
  stamp(ctx,image,rightGrip,wristR);
  }
  ctx.restore();
}
export function draw(ctx,image,night,t){paint(ctx,image,night,t)}
export function ground(ctx,night,t){paint(ctx,null,night,t)}
