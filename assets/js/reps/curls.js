import {cut,limb} from './pen.js';
export const duration=2610;

// Orthographic hex dumbbell. As the palm turns, the far plate disappears
// behind the hand and the near end is seen face-on.
function weight(c,night,x,y,tilt,mask){
  const ink=night?'#c19c74':'#4e4135';
  const opacity=c.globalAlpha, face=Math.cos(tilt),rise=Math.sin(tilt);
  const ring=(offset,r)=>{
    const shape=new Path2D();
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4;
      shape.lineTo(x+r*Math.cos(a),y+offset*rise+face*r*Math.sin(a));
    }
    shape.closePath();return shape;
  };
  function plate(center){
    const d=9;
    for(let i=0;i<8;i++){
      const p=new Path2D();
      for(const [j,z] of [[i,-d],[i+1,-d],[i+1,d],[i,d]]){
        const a=(j+.5)*Math.PI/4;
        p.lineTo(x+27*Math.cos(a),y+(center+z)*rise+27*face*Math.sin(a));
      }
      p.closePath();
      if(!mask){
        c.fillStyle=(night?['#3d3125','#201d1a','#2c231d','#514130']:['#847565','#988977','#b3a797','#d7cabb'])[i%4];
        c.strokeStyle=ink;c.lineWidth=1.1;c.stroke(p);
      }
      c.fill(p);
    }
    if(!mask){
      const g=c.createLinearGradient(x-24,y+center*rise-15,x+21,y+center*rise+15);
      g.addColorStop(0,night?'#6f553e':'#d6cabc');
      g.addColorStop(.4,night?'#362a20':'#b2a595');
      g.addColorStop(1,night?'#231e19':'#867968');
      c.fillStyle=g;
    }
    c.fill(ring(center+d,27));
    if(mask)return;
    c.stroke(ring(center+d,27));
    c.strokeStyle=night?'#ae8860':'#f8eedc';
    c.stroke(ring(center+d,23));
    c.strokeStyle=ink;
    c.lineWidth=.65; c.stroke(ring(center+d,20));
    c.save();
    c.clip(ring(center+d,23));
    c.fillStyle=night?'#efbc89':'#5e5241';
    for(let j=1;j<212;j++){
      const a=j*2.39996,r=21*Math.sqrt(j/212);
      c.globalAlpha=opacity*(.12+.44*Math.pow(Math.sin(j*14.6),4));
      c.fillRect(x+r*Math.cos(a),y+(center+d)*rise+face*r*Math.sin(a),.82+Math.sin(j)*.45,1.1);
    }
    c.globalAlpha*=night?.16:.23;
    c.lineWidth=.85;
    for(let i=-38;i<=38;i+=2){
      const cy=y+(center+d)*rise;
      c.beginPath();c.moveTo(x+i-12,cy+23);c.lineTo(x+i+12,cy-23);c.stroke();
    }
    c.restore();
  }
  c.save();
  plate(-51);
  if(!mask)c.fillStyle=night?'#745b44':'#837667';
  c.fillRect(x-6,y-45*rise,12,90*rise);
  const hand=new Path2D('M-15 10Q-23 0 -16 -7L-14 -18Q-7 -22 2 -18Q18 -22 17 -9Q22 -4 17 2Q19 12 6 18L-9 18Z');
  c.save();c.translate(x,y);
  if(!mask)c.fillStyle=night?'#2b231d':'#dfd6c7';
  c.fill(hand);
  if(!mask){
    c.stroke(hand);
    c.stroke(new Path2D('M-13 -14Q-3 -10 -6 -3L-14 4M8 -17L14 -12M9 -8L17 -5M10 -1L16 1M6 7L14 8M-10 7Q-6 14 3 14'));
  }
  c.restore();
  plate(51);
  c.restore();
}
function sketch(c,img,n,t,mask){
  const x=n?448:443, y=n?188:192;
  const a=[(n?421:415)+4*t,(n?251:253)+18*t];
  const angle=-.62+1.91*t;
  const b=[x+8*Math.sin(Math.PI*t),a[1]+(n?63:61)*Math.sin(angle)/Math.sin(.62)+10*t];
  if(mask){
    c.fill(new Path2D('M301 60Q324 12 357 45L358 131L399 164L427 251L390 227L387 332L415 607L435 665H385L337 406L295 659L250 675L282 207L236 380H211L242 182L309 137Z'));
  }else{
    cut(c,img,'M0 0H402V129L417 182L422 211L386 230L389 275L435 341L474 318V0H724V724H0Z');
  }
  // Start inside the cuff, no wider than the sleeve that covers it.
  limb(c,n,[n?405:398,213],a,15.5,15,'arm',mask);
  limb(c,n,a,b,15,11,'arm',mask);
  // Change dumbbells only once the two ends nearly cover each other, and
  // keep the first one solid until the second is.
  const handover=Math.min(1,Math.max(0,(t-.87)/.08));
  const leave=Math.min(1,Math.max(0,(t-.95)/.05));
  c.save();
  if(!mask)c.globalAlpha=1-leave;
  if(leave<1||mask)weight(c,n,...b,1.21*(1-t)+.13*t,mask);
  c.restore();
  if(mask)return;
  // At the bottom the two dumbbells point at the viewer. Reuse the
  // matching end-on facets and grip from the other hand.
  if(handover>0){
    c.save();
    const amount=handover;
    c.globalAlpha=amount*amount*(3-2*amount);
    const hubX=n?239:226, hubY=n?390:397;
    c.translate(b[0]+hubX,b[1]+11-hubY);
    c.scale(-1,1);
    cut(c,img,'M201 376L225 357H245L256 372V423H199Z');
    c.restore();
  }
  if(t<.1){
    c.save();
    c.globalAlpha=Math.cos(Math.PI/2*t/.1)**2;
    cut(c,img,'M414 112H480V269H433L414 213Z',b[0]-x,b[1]-y);
    c.restore();
  }
  // The highlights of the print are clear. Back the cuff with paper so the
  // arm never shows through the cotton.
  const cuff='M372 142L407 155L421 211Q411 223 381 230L370 212Z';
  c.save();c.globalCompositeOperation='destination-out';c.fill(new Path2D(cuff));c.restore();
  cut(c,img,cuff);
}
export function ground(c,n,t){sketch(c,null,n,t,true);}
export function draw(c,image,n,t){sketch(c,image,n,t,false);}
