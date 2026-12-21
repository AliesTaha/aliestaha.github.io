// Bone lengths are in print coordinates. The depth terms are distances along
// the line of sight, so projected length changes as the arm comes forward.
export function elbow(a,b,side,upper,lower,z1,z2) {
  const u2=upper*upper-z1*z1, v2=lower*lower-z2*z2;
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
  const l=(d*d+u2-v2)/(2*d), h=side*Math.sqrt(Math.max(0,u2-l*l));
  return [a[0]+(l*dx-h*dy)/d,a[1]+(l*dy+h*dx)/d];
}

export function clear(c,shape) {
  c.save();
  c.globalCompositeOperation='destination-out';
  c.fillStyle='#000';
  c.fill(new Path2D(shape));
  c.restore();
}

export function line(c,path,color,width=1,opacity=1) {
  c.save();
  c.strokeStyle=color;
  c.globalAlpha*=opacity;
  c.lineWidth=width;
  c.stroke(new Path2D(path));
  c.restore();
}

export function steel(c,night,path,width=5) {
  line(c,path,night?'#d1b28d':'#51483d',width);
  line(c,path,night?'#392c21':'#aea494',width*.7);
  line(c,path,night?'#eccfa6':'#f6ede1',width*.19);
}

export function rail(c,night,x,y,h,width) {
  const g=c.createLinearGradient(x-width/2,0,x+width/2,0);
  const stops=night?['#c6a37e','#55483b','#31241a','#322a20','#d9b692']:
    ['#4c4037','#968b7c','#faf5ea','#b2aa9e','#4e4134'];
  stops.forEach((v,i)=>g.addColorStop(i/4,v));
  c.fillStyle=g;
  c.fillRect(x-width/2,y,width,h);
}

function contour(length,near,far,kind) {
  const l=length,a=near,b=far;
  const bend=kind==='bicep'?.56:.29;
  const r=kind==='bicep'?a*1.04:a*1.18;
  return new Path2D(
    `M0 ${-a}C${l*.1} ${-a} ${l*(bend-.1)} ${-r-2} ${l*bend} ${-r}
    C${l*(bend+.17)} ${-r} ${l*.86} ${-b+2} ${l} ${-b}
    C${l+b*1.32} ${-b} ${l+b*1.32} ${b} ${l} ${b}
    C${l*.86} ${b} ${l*(bend+.18)} ${r-3} ${l*bend} ${r-1}
    Q${l*.1} ${a+1} 0 ${a} C${-a*1.32} ${a} ${-a*1.32} ${-a} 0 ${-a}Z`);
}

function hatch(c,night,l,a,b) {
  const width=night?1:.55, spacing=night?2.5:1.51;
  const n=Math.ceil((l+2*a+b)/spacing);
  c.strokeStyle=night?'#e3c299':'#5d4939';
  c.lineWidth=width;
  for(let side=-1;side<=1;side+=2) {
    const phase=side*3;
    for(let j=0;j<n;j++) {
      const x=j*spacing-a-5;
      const r=a+(b-a)*Math.max(0,Math.min(1,x/l));
      const s=Math.sin(j*5.17+phase);
      const k=.32+.20*Math.sin(j*.21)+.12*s;
      c.globalAlpha=(night?.68:.26)*(.83+.17*s);
      c.beginPath();
      c.moveTo(x,side*(r+7));
      c.quadraticCurveTo(x+6,side*r*.65,x+11+s,side*r*k);
      c.stroke();
    }
  }
  c.globalAlpha=1;
}

// The two outlines overlap inside the elbow. Stroke both before either fill
// to leave a continuous joint with one short inner fold.
export function arm(c,night,a,e,w,mask,opt={}) {
  const ink=night?'#e4c39c':'#4d453d';
  const bones=[];
  function add(from,to,near,far,kind) {
    const dx=to[0]-from[0],dy=to[1]-from[1],l=Math.hypot(dx,dy);
    const angle=Math.atan2(dy,dx);
    const shape=contour(l,near,far,kind);
    bones.push({from,l,angle,shape,r:near,s:far,kind});
  }
  const around=opt.elbow||16;
  add(a.map((v,i)=>v+(e[i]-v)*(opt.begin||0)),e,opt.shoulder||22,around,'bicep');
  add(e,w,around,opt.wrist||11,'forearm');
  if(opt.rear)bones.reverse();
  for(let pass=mask?1:0;pass<2;pass++) for(const bone of bones) {
    const {from,l,angle,shape,r,s,kind}=bone;
    c.save();
    c.translate(from[0],from[1]);c.rotate(angle);
    if(mask)c.fill(shape);
    else if(!pass){
      if(kind==='forearm'){
        c.beginPath(); c.rect(-2*r,-2*r,l+2*r,4*r); c.clip();
      }
      c.strokeStyle=ink;
      c.lineWidth=night?3.25:2.66;
      c.stroke(shape);
    } else {
      const g=c.createLinearGradient(0,-r,0,r);
      const tones=night?['#715a46','#2d221a','#1e1814','#261d17','#5c4937']:
        ['#887e6d','#cfc6b6','#e7e0d4','#c1b7a7','#968b7d'];
      tones.forEach((v,i)=>g.addColorStop(i/4,v));
      c.fillStyle=g;c.fill(shape);c.clip(shape);
      hatch(c,night,l,r,s);
      if(kind==='forearm'){
        line(c,`M-7 5Q${l*.1} ${r*.61} ${l*.34} ${r*.48}T${l*.95} 2`,ink,1.14,night?.84:.39);
        line(c,`M-4 -6C${l*.27} ${-r} ${l*.5} 5 ${l-2} -6`,ink,1,night?.68:.3);
        line(c,`M${l*.09} ${-r*.72}Q${l*.24} ${-r*.32} ${l*.33} -5`,ink,.92,.67);
        line(c,`M${l-5} ${-s}q-5 ${s} 1 ${2*s}`,ink,.89,night?.61:.27);
        for(let i=0;i<9;i++){
          const j=i*.8;
          line(c,`M-2 ${-r+j*.82}C${l*.29} ${-r*1.19+j} ${l*.43} ${-r*.1+j} ${l*.73} ${j-.66*s}`,
            ink,night?1.1:.76,(night?.48:.21)*(.94-i*.08));
          line(c,`M${l*.16} ${j+.03*r}Q${l*.22} ${r*.47+j} ${l*.89} ${s*.57+j*.67}`,ink,.91,(night?.48:.15)*(.38+i*.061));
        }
      }else {
        line(c,`M${l*.33} -6Q${l*.63} ${-r*.8} ${l+2} -7M${l*.4} 6Q${l*.72} ${r-5} ${l-8} 4`,ink,1.08,night?.8:.35);
        if(opt.stripe) {
          const x=l*opt.stripe;
          line(c,`M${x} -30q9 30 0 60`,night?'#9a7655':'#53483e',8,.92);
          line(c,`M${x-3} -30q9 30 0 60`,ink,1.2);
        }
      }
    }
    c.restore();
  }
  if(mask || bones.length<2)return;
  c.save();
  const joint=new Path2D();
  for (const {shape,from,angle} of bones) {
    joint.addPath(shape,new DOMMatrix().translate(from[0],from[1]).rotate(angle*180/Math.PI));
  }
  c.clip(joint);
  c.translate(e[0],e[1]);
  const r=around;
  const g=c.createRadialGradient(-2,-3,0,0,0,r*1.54);
  g.addColorStop(0,night?'#38271b':'#ded5c9');
  g.addColorStop(.58,night?'#342519a3':'#bfb4a6ed');
  g.addColorStop(1,night?'#281e1200':'#aca09100');
  c.fillStyle=g;c.fillRect(-2*r,-2*r,4*r,4*r);
  const u=Math.atan2(a[1]-e[1],a[0]-e[0]),v=Math.atan2(w[1]-e[1],w[0]-e[0]);
  c.rotate(opt.fold ?? Math.atan2(Math.sin(u)+Math.sin(v),Math.cos(u)+Math.cos(v)));
  for(let i=0;i<8;i++){
    line(c,`M${-r+i*.7} ${i*2.8-6}q4-6 ${i+5} -13`,ink,night?1.1:.72,(night?.64:.3)-i*.022);
  }
  line(c,`M${r-3} -10q-8 10 -2 17M${r} -7q-6 5 -3 9`,ink,1.12,night?.9:.56);
  c.restore();
}

// A short sleeve keeps its shoulder seam on the shirt. Only the two points
// of the cuff and the fold direction follow the moving humerus.
export function sleeve(c,night,mask,a,e,side,fit) {
  const {length,width,neck,under,top,pit}=fit;
  const dx=e[0]-a[0],dy=e[1]-a[1],d=Math.hypot(dx,dy);
  const n=[side*dy/d,-side*dx/d],u=[dx/d,dy/d];
  const cuff=(p,f=0)=>[a[0]+dx*length+n[0]*width*p+u[0]*f,a[1]+dy*length+n[1]*width*p+u[1]*f];
  const hi=cuff(1),lo=cuff(-1);
  const stroke=`M${neck}C${top[0]} ${top[1]} ${hi}Q${cuff(0,7)} ${lo}C${pit[0]} ${pit[1]} ${under}`;
  const shirt=new Path2D(stroke+`Q${fit.seam} ${neck}Z`);
  if(mask){c.fill(shirt);return;}
  c.save();
  const ink=night?'#ebcfab':'#695949';
  const g=c.createLinearGradient(...hi,...lo);
  const tones=night?['#402f21','#231c17','#1e1916','#211b17','#443325']:
    ['#efe8db','#fbf5ec','#f3eddf','#e6ded1','#b9ae9e'];
  tones.forEach((v,i)=>g.addColorStop(i/4,v));
  c.fillStyle=g;c.fill(shirt);
  line(c,stroke,ink,night?1.7:1.44,.94);
  c.clip(shirt);
  for(let i=0;i<38;i++) {
    const p=i/18.5-1, f=(Math.sin(23*i)+1)*4;
    const mid=cuff(p*.88, -12-f);
    const reach=16+f+10*Math.abs(p);
    const end=cuff(p*1.23, -reach);
    line(c,`M${cuff(p,4)}Q${mid} ${end}`,ink,night?1:.64,(night?.61:.22)*(.5+.5*Math.sin(i*.53)));
  }
  for(const p of [-.85,-.72,-.46,.31,.51,.56,.76]) {
    const m=cuff(p*.7,-13), end=cuff(p*1.35,-41);
    line(c,`M${cuff(p,0)}Q${m} ${end}`,ink,.89,night?.81:.26);
  }
  for(const f of [-3.5,-5.6])line(c,`M${cuff(1.1,f)}Q${cuff(0,f+8)} ${cuff(-1.1,f)}`,ink,1,night?.84:.56);
  if(fit.pleats){
    const [nx,ny]=neck;
    for(let i=0;i<17;i++){
      const r=i*.79,f=Math.sin(i*.86)*.7;
      line(c,`M${nx+r+5} ${ny+r*.7+3}Q${nx+18+r-f*6} ${ny+18+f} ${nx+10+f*2+r} ${ny+49+r*1.2}`,ink,
        1,(night?.52:.17)*(.5+.36*Math.sin(i*2.34)));
    }
    for(let i=0;i<15;i++) {
      const k=(i%5)*.66, f=Math.floor(i/5);
      const x=nx+66+3*f,y=ny+28+f*14+k;
      line(c,`M${under[0]} ${under[1]}Q${fit.seam[0]+9+12*f+k*2} ${fit.seam[1]+4+21*f+k} ${x} ${y}`,ink,
        1.14,(night?.37:.16)*(.47+.48*Math.sin(i*2.34)));
    }
  }
  // Hand-swept grain radiating out from the underarm.
  const [x,y]=under;
  for(let i=0;i<=12;i++){
    const reach=10+i*2.44, spread=8+i*.35;
    const arc=`M${x+side*(i-8)*.65} ${y-2}q${side*3} ${-reach} ${side*spread} ${-reach*1.5}`;
    line(c,arc,ink,1.14,(night?.58:.29)*(.9+.1*Math.sin(i*4)));
  }
  line(c,`M${cuff(.77,-26)}Q${fit.seam} ${under}`,ink,1.12,night?.72:.32);
  c.restore();
}
