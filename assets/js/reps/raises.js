import {cut,seam} from './pen.js';
export const duration=2750;
const torso='M246 404L273 333L282 275L264 215L281 153L295 137L304 130V0H392V130L401 137L413 150L431 207L407 270L421 335L448 405H724V724H0V405Z';
const shield='M282 152L326 130L320 56Q344 25 370 52L366 129L415 154L400 271L419 475L409 589L437 664L388 670L349 387L288 663L253 666L273 583L272 455L298 291Z';
const arms=[
  {sign:-1,sx:275,ex:188,upper:'M175 139H255L289 132L295 187L272 194H182L173 170Z',
   fore:'M61 131H186Q208 154 193 187L64 212Z',
   guard:'M274 141L191 150V178L266 186Z',bell:'M190 147L101 155L87 154L75 177L89 198L108 196L117 170L187 180Z'},
  {sign:1,sx:419,ex:505,upper:'M406 136L465 137H517L515 187L422 198L398 176Z',
   fore:'M500 132H639V212H503Q485 175 500 132Z',
   guard:'M422 144L508 149V181L432 188Z',bell:'M503 151L592 152L608 153L619 173L613 197L595 199L581 169L505 176Z'}
];
function sketch(c,img,n,t,mask) {
  const part=(outline)=>mask?c.fill(new Path2D(outline)):cut(c,img,outline);
  part(mask?shield:torso);
  for(const {sign,sx,ex,upper,fore,guard,bell} of arms){
    c.save();
    const angle=1.30*t;
    c.translate(sx,163+10*t);c.rotate(sign*angle);c.translate(-sx,-163);
    part(mask?guard:upper);
    c.translate(ex,164);c.rotate(sign*.079*t);c.translate(-ex,-164);
    part(mask?bell:fore);
    c.restore();
  }
  if(!mask){
    // The inside edges of the descending arms pass behind the shirt.
    // Clear what is behind it first, since the highlights of the print are.
    const chest='M297 140H399L421 192L402 259L414 333L424 400H270L275 349L281 329L289 260L273 188Z';
    c.save();c.globalCompositeOperation='destination-out';c.fill(new Path2D('M297 140H399L421 192L409 220H283L273 188Z'));c.restore();
    cut(c,img,chest);
    c.globalAlpha=Math.min(1,4*t);
    for(const dir of [-1,1])seam(c,n,347+dir*55,136,dir,8+t*15);
  }
}
export function ground(c,n,t){sketch(c,null,n,t,true);}
export function draw(c,image,n,t){sketch(c,image,n,t,false);}
