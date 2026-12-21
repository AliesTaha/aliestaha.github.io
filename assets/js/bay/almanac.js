// Short phase series from Meeus, Astronomical Algorithms, §48.
// Only the illuminated fraction is astronomical. Moon placement is
// composed to fit each view, like the figures in a printed almanac.
const {PI,cos,sin,sqrt}=Math;
const rad=PI/180;
export function phase(ms) {
  const centuries=(ms-946728000000)/3155760000000;
  const d=(297.850192+445267.111403*centuries)*rad;
  const m=(134.963396+477198.867506*centuries)*rad;
  const s=(357.529109+35999.05029*centuries)*rad;
  const correction=6.289*sin(m)-2.1*sin(s)+1.274*sin(2*d-m)
    +.658*sin(2*d)+.214*sin(2*m)+.11*sin(d);
  const angle=d+rad*correction;
  return {fraction:(1-cos(angle))*.5,waxing:sin(angle)>=0};
}

function nib(c,ink,d,w=1,fill) {
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  c.lineWidth=w;
  c.strokeStyle=ink;
  c.stroke(p);
}

export function moon(c,{fraction,waxing}) {
  c.save();
  c.rotate(waxing?.29:-.29);
  if(!waxing)c.scale(-1,1);
  c.lineCap='round';
  const r=42, light='#f9dba4', shade='#34271f', ink='#5b4433';
  c.beginPath();
  c.arc(0,0,r,0,2*PI);
  c.fillStyle='#26211d';
  c.fill();
  c.strokeStyle='#836549';
  c.lineWidth=.62;
  c.stroke();
  c.clip();
  // Fine incised marks pick out the limb even in earthshine.
  for(let i=0;i<43;i++){
    const y=i*1.88-39, x=sqrt(r*r-y*y);
    c.globalAlpha=.22+.15*cos(5*i);
    nib(c,'#af8e67','M'+(-x)+' '+y+'l'+(1+x*.14+3*sin(i/2))+' -1.3',.81);
  }
  c.globalAlpha=1;
  c.beginPath();
  c.arc(0,0,r,-PI/2,PI/2);
  const edge=r*(1-2*fraction);
  if(Math.abs(edge)<.01)c.lineTo(0,-r);
  else c.ellipse(0,0,Math.abs(edge),r,0,PI/2,-PI/2,edge>0);
  c.closePath();
  c.clip();
  c.fillStyle=light;
  c.fillRect(-r,-r,r*2,r*2);
  if(!waxing)c.scale(-1,1);
  // Broken fields of stipple suggest the plains on the near side.
  // Reuse the same distribution each night, even as the limb moves.
  for(const [cx,cy,w,h] of [
    [-30,-7,9,18],[-16,-21,14,10],[-7,-18,6,9],[-18,5,10,6],
    [11,-18,9,8],[18,-7,9,7],[31,-13,4,5],[11,4,5,4],[26,3,5,5]
  ]){
    c.fillStyle='#996338';
    c.beginPath();
    for(let i=0;i<32;i++){
      const angle=i*PI/16;
      const r=.92+.17*cos(6*i+cy)+.095*sin(4*i+cx);
      c.lineTo(cx+w*r*cos(angle),cy+h*r*sin(angle));
    }
    c.globalAlpha=.26;
    c.fill();
    c.save();
    c.clip();
    c.globalAlpha=.43;
    for(let i=0;i<22;i++){
      const y=cy+(i/11-1)*h;
      nib(c,ink,'M'+(cx-w)+' '+y+'l'+(w*2)+' -4',.49);
    }
    c.restore();
  }
  for(const [cx,cy,r] of [[-7,21,20],[-12,-6,13],[13,14,6]]) {
    for(let i=0;i<19;i++) {
      const theta=i*2.4;
      const length=r*(.66+.37*sin(i*7.83));
      c.globalAlpha=.46+.28*sin(i*2.3);
      nib(c,'#fff7df','M'+cx+' '+cy+'l'+length*cos(theta)+' '+length*sin(theta),.68);
    }
  }
  c.globalAlpha=.58;
  for(let i=0;i<58;i++){
    const y=i*1.39-39.5,x=sqrt(r*r-y*y);
    const l=(1+sin(i*.75)*.4)*8;
    nib(c,ink,'M'+(-x)+' '+y+'l'+l+' -2.4M'+(x-l*.75)+' '+(y+2)+'l'+l+' -1.5',.64);
  }
  const pits=[[-7,21,3.1],[-12,-6,2.6],[-27,-9,1.4],[3,-32,1.8],[21,17,1.7],[13,14,2.5],[19,25,1.3],[-16,28,1.5],[5,31,2.1],[-9,34,1.1],[1,27,1.1]];
  for(const [x,y,a] of pits){
    c.beginPath();
    c.ellipse(x,y,a,a*.84,.2,.34,1.63*PI);
    c.strokeStyle=shade;
    c.lineWidth=.84;
    c.stroke();
    c.fillStyle='#fbe8c8';
    c.fill();
  }
  for(let i=0;i<160;i++){
    const y=38*cos(i*6.82), x=37*sin(i*3.37);
    c.fillStyle=i%4?ink:'#ffedc6';
    c.fillRect(x,y,.55+i%3*.22,.82);
  }
  c.restore();
}

const positions={
  bridge:[498,343,1148,1347],
  pier:[461,362,1078,1141]
};

function surface(print,x,y,w,h) {
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:absolute;pointer-events:none;left:'+100*x/887+'%;top:'+100*y/1774+'%;width:'+100*w/887+'%;height:'+100*h/1774+'%';
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const scale=Math.max(1,Math.min(4,Math.ceil(print.clientWidth*devicePixelRatio/887)));
  canvas.width=w*scale;
  canvas.height=h*scale;
  ctx.scale(scale,scale);
  print.prepend(canvas);
  return ctx;
}

function trail(c,length,brightness) {
  c.save();
  c.translate(100,0);
  c.fillStyle='#ffdda1';
  for(let i=0;i<length*1.65;i++){
    const a=i/(length*1.65), y=a*length;
    const x=(13+56*a)*sin(i*5.55+sin(i*.42))*(.53+.47*cos(2.73*i));
    const r=3+7*(1+sin(16*i))*(.46+a);
    c.globalAlpha=brightness*(.58+.34*cos(i*2))*(1-a**1.3);
    c.beginPath();
    c.moveTo(x-r,y);
    c.lineTo(x-r*.38,y-.57);
    c.lineTo(x+r,y-.28+.42*sin(i*1.37));
    c.lineTo(x+r*.2,y+.67);
    c.fill();
  }
  c.restore();
}

// Small, stationary prints for the moon and its reflection. Replace at
// most once an hour. No timers, animation loops or full-screen canvases.
const stamps=new WeakMap();
export function moonrise(print,now) {
  const sky=print.querySelector('.firmament');
  if(print.dataset.stock!=='night')sky?.remove();
  else if(!sky)firmament(print);
  const point=positions[print.dataset.place];
  if(!point)return;
  const stamp=Math.floor(now.getTime()/3600000);
  const old=stamps.get(print);
  if(print.dataset.stock==='night'&&old?.stamp===stamp)return;
  old?.sheets.forEach(el=>el.remove());
  stamps.delete(print);
  if(print.dataset.stock!=='night')return;
  const sheets=[];
  const [x,y,water,bottom]=point;
  const state=phase(now.getTime());
  print.dataset.moon=Math.sqrt(state.fraction).toFixed(3);
  const ctx=surface(print,x-48,y-48,96,96);
  if(!ctx)return;
  ctx.canvas.className='lunar-disc';
  ctx.translate(48,48);
  moon(ctx,state);
  sheets.push(ctx.canvas);
  if(state.fraction>.018){
    const length=bottom-water;
    const c=surface(print,x-100,water,200,length);
    if(c){
      c.canvas.className='lunar-track';
      trail(c,length,sqrt(state.fraction)*.86);
      sheets.push(c.canvas);
    }
  }
  stamps.set(print,{stamp,sheets});
}

// Pricked stars, grouped by hand to keep the sky open around the cable,
// leaves and clock. A line of three above the Ferry Building is Orion's
// belt. These are decorative sketches, not a map of the current sky.
const stars={
  // Leave the lunar disc clear at (570,148). A second, smaller impression
  // of Orion sits just above the roofs on the Embarcadero.
  waterfront:[
    [201,109],[299,120],[370,169,1],[462,112],[435,217],[507,286],
    [675,153],[725,102],[772,189,2],[864,130],[904,191],[987,101,1],
    [1022,229],[1105,151],[1199,106],[1261,133],[1379,91],
    [1419,112,2],[1516,108,1],[1459,160,1],[1477,151,1],[1496,142,1],
    [1454,179],[1451,189],[1448,199],[1433,218,1],[1530,200,2],
    [1608,114],[1724,137],[1822,180,1],[1863,109],[1976,154]
  ],
  bridge:[
    [53,357],[134,286],[189,362],[227,247],[329,196],[391,271,2],
    [429,131],[509,209],[604,301,2],[685,228],[702,347],[591,414],
    [667,479],[808,403],[753,321],[817,239],[457,482],[503,562,2],
    [556,527],[629,593],[747,683],[560,739],[801,848],[781,534],[759,556]
  ],
  clock:[
    [51,319],[75,227],[199,308],[233,114],[276,353],[365,248],
    [442,270,3],[531,307,2],[476,373,1],[495,364,1],[513,351,1],
    [465,402],[468,415],[462,427],[449,461,2],[539,448,3],
    [612,284],[602,258],[656,413],[720,507],[771,633],[676,591],
    [221,582],[304,468,1],[334,649],[300,251],[102,477],[58,555],[390,527]
  ],
  pier:[
    [166,503],[215,461],[238,590,1],[302,428],[322,248,2],[349,301],
    [325,175],[377,200],[410,142],[282,541],[376,477,1],[515,455],
    [572,386,1],[625,321],[654,362,2],[738,408],[740,514],[699,565],
    [558,631],[825,583,2],[831,470],[774,369]
  ],
  cypress:[
    [52,409],[131,462],[328,488],[347,564],[387,536],[479,483,2],
    [606,445],[619,559],[692,586],[710,556],[315,695],[288,814,1],
    [359,751],[413,683,2],[530,662],[588,681],[583,718],[648,786],
    [162,640],[198,732],[392,897],[583,876],[799,836],[105,829]
  ]
};

export function firmament(print,place=print.dataset.place) {
  const points=stars[place];
  if(!points)return;
  const ns='http://www.w3.org/2000/svg';
  const sky=document.createElementNS(ns,'svg');
  sky.setAttribute('class','firmament');
  sky.setAttribute('viewBox',place==='waterfront'?'0 0 2172 310':'0 0 887 930');
  sky.setAttribute('aria-hidden','true');
  sky.setAttribute('fill','#ffe4b5');
  const cuts=['','','',''];
  points.forEach(([x,y,size=0],i)=>{
    if(size>1){
      const r=size===3?9:6;
      cuts[3]+='M'+x+' '+(y-r)+'q.6 '+r+' '+(r*.8)+' '+r+'q-'+(r*.8)+' .4 -'+(r*.8)+' '+r+'q-.7 -'+r+' -'+(r*.8)+' -'+r+'q'+(r*.8)+' -.7 '+(r*.8)+' -'+r+'Z';
    }
    const a=size?1.93:1.16+.42*sin(i*7);
    cuts[size?3:i%3]+='M'+x+' '+(y-a)+'a'+a+' '+a+' 0 1 1 -.05 0Z';
  });
  cuts.forEach((d,i)=>{
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',d);
    path.setAttribute('opacity',[.42,.68,.92,.96][i]);
    sky.append(path);
  });
  print.prepend(sky);
}
