// Small Marconi sloop passing the headland. Mast step is (0, -22).
// Each sail lofts from three corners. Seams follow the changing draft,
// the clews stay attached, and the leech spills off in a gust.
const {sin, cos, PI}=Math;
const stock=[
  ['#201c19','#3c3028','#785f48','#ba9973','#ecce9e','#ffd48a'],
  ['#f6efe2','#e6d6c3','#bb987a','#986e4d','#56371f','#6b4229']
];

function loft(c,inks,wind,jib) {
  const [paper,cloth,shadow,thread,ink]=inks;
  const gust=wind*(jib?1.24:1);
  const head=jib?-174:-197, length=jib?146:159;
  const sign=jib?-1:1;
  function point(u,v) {
    const width=v*(jib?74:61);
    const bow=Math.sin(PI*v);
    const reach=jib?width-5*v:width+bow*(12+gust*1.7);
    const draft=gust*Math.sin(u*PI)*v*(1-v)*5;
    const belly=sin(PI*u)*v*v*(jib?9:5);
    const x=sign*((jib?2:3)+reach*u+(jib?4*v:0)+draft);
    const y=head+v*length+belly+v*u*(jib?6:0)-draft*.45;
    return [x,y];
  }
  c.save();
  c.beginPath();
  c.moveTo(...point(0,0));
  for(let i=1;i<=24;i++)c.lineTo(...point(1,i/24));
  for(let i=1;i<=24;i++)c.lineTo(...point(1-i/24,1));
  c.closePath();
  c.fillStyle=cloth;
  c.fill();
  c.strokeStyle=ink;
  c.lineWidth=1.1;
  c.stroke();
  c.clip();

  // Batch the pen strokes by weight. The short hatch marks are
  // practically straight, while long seams trace the full curve.
  function marks(ink,width) {
    c.strokeStyle=ink;
    c.lineWidth=width;
    c.beginPath();
  }
  function stroke(u,v,a,b,n){
    c.moveTo(...point(u,v));
    for(let i=1;i<=n;i++)c.lineTo(...point(u+(a-u)*i/n,v+(b-v)*i/n));
  }
  function curve(u,v,a,b,ink,width){
    marks(ink,width);
    stroke(u,v,a,b,8);
    c.stroke();
  }
  // Bias hatching under the folded hems, broken along the cloth.
  marks(shadow,.64);
  for(let i=0;i<95;i++) {
    const v=(i+.3)/95;
    const d=.22+.09*sin(i/7)+.035*sin(i*2.31)+.17*(1-v);
    stroke(-.04,v,d,v-.057,2);
    if(i%7!==0)stroke(1.02,v,.94-.046*cos(.26*i),v+.04,1);
    if(i%4===0)stroke(.47,v,.47+.045*sin(i*3),v-.029,1);
  }
  c.stroke();
  marks(thread,.46);
  for(let i=0;i<36;i++) {
    const v=i/36;
    stroke(.012,v,.09+.053*sin(i*3),v-.027,1);
    if (i>20)stroke(.993,v,.88+.05*cos(i*2.1),v-.02,1);
  }
  c.stroke();
  for(let i=1;i<=7;i++){
    const v=i/7;
    const lift=(jib?.058:.034)*v;
    curve(0,v-lift,1,v,thread,.84);
    curve(0,v-lift-.01,1,v-.01,paper,.68);
    if(i%2===1&&!jib)curve(.73,v-lift*.27,1,v,ink,1.1);
  }
  curve(.035,.03,.035,1,ink,.74);
  curve(.971,.05,.971,1,thread,.74);
  curve(0,.982,1,.982,thread,1.12);
  marks(shadow,.77);
  for(let i=0;i<12;i++)stroke(.99,.99,.6+.032*i,.98-.011*i,3);
  c.stroke();
  c.restore();
}

function rig(c,t,inks,wind) {
  const [paper,shade,half,line,ink,light]=inks;
  function pen(d,w=.82,color=ink,fill){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    c.lineWidth=w;
    c.strokeStyle=color;
    c.stroke(p);
  }
  // Spars, shrouds and spreaders.
  pen('M-87 -23L0 -184M-89 -24L-2 -181M0 -198L72 -16M2 -196L75 -17',.78,line);
  pen('M0 -15V-204M-1 -22V-178',1.3,ink);
  pen('M-14 -95H16M-9 -143H10',1.3);
  pen('M-24 -18L-14 -95L-9 -143L0 -198L10 -143L16 -95L21 -18',.78,line);
  loft(c,inks,wind,false);
  loft(c,inks,wind,true);
  pen('M1 -33L66 -35M-86 -24L-74 -22L-7 -27L14 -15M37 -34L45 -17L42 -33',1.14);
  pen('M-26 -18L0 -144L22 -17M-19 -16L0 -95L17 -19',.65,line);
  // Tell-tale flutters downwind. The head is sewn to the halyard.
  const f=sin(6.1*t)*1.9, g=sin(6.1*t-2.7)*2.5;
  pen('M1 -202q6 '+f+' 11 1t11 '+g+'q-6 '+(2-g)+' -11 3T1 -197Z',.68,ink,line);
  pen('M0 -204v1',2,light);

  // Companionway, cockpit coaming and the figure at the tiller.
  pen('M-47 -19L-35 -26L12 -25L21 -16Z',1.2,ink,shade);
  pen('M-36 -26L13 -25M-35 -24L13 -23',.9);
  for(let i=0;i<5;i++)pen('M'+(-31+i*8)+' -21h3.9',2.2,light);
  // The helmsman sits aft of the sheet. His near hand closes on the tiller.
  pen('M70 -16V-19L56 -22',1.22,line);
  pen('M47 -17Q49 -18 49 -23Q49 -27 52 -27Q55 -27 55 -23L57 -16Z',.86,ink,shade);
  pen('M50 -26L49 -26L49 -27L48 -27.4L49 -29.8Q52 -32 53 -29L52 -26Z',.6,ink,paper);
  pen('M46.8 -30L53 -29.6Q53 -32.7 50 -32Q49 -32 48 -30Z',.7,ink,half);
  pen('M50 -25Q48 -21 44 -21M52 -25Q52 -20 57 -22',1.02);
  pen('M-91 -24Q-15 -13 80 -18L68 -6Q59 0 19 0H-48Q-73 -2 -91 -24Z',1.45,ink,paper);
  pen('M-89 -21Q-15 -9 77 -15M-84 -17Q-5 -7 74 -12',1,line);
  pen('M-77 -12Q-8 -4 72 -10M-69 -7Q-18 -1 68 -7',.94,half);
  pen('M-89 -24v-6Q-35 -23 77 -25v7',.85);
  for(let i=0;i<14;i++){
    const x=-85+i*12;
    const y=-24+4*sin(i*.205)-i*.14;
    pen('M'+x+' '+y+'v-5.7',.78);
  }
  for(let i=0;i<22;i++)pen('M'+(i*5-59)+' -9l5 5',.63,half);
  pen('M-86 -25v-1M77 -19v-1',2.25,light);
}

function sea(c,t,inks) {
  const [paper,shade,half,line,ink]=inks;
  function stroke(x,y,width,h,colour,alpha){
    c.globalAlpha=alpha;
    c.fillStyle=colour;
    c.beginPath();
    c.moveTo(x-width,y);
    c.lineTo(x-width*.67,y-.25*h);
    c.lineTo(x+width*.24,y-.44*h);
    c.lineTo(x+width,y-.1*h);
    c.lineTo(x+width*.38,y+.41*h);
    c.lineTo(x-width*.44,y+.23*h);
    c.fill();
  }
  // Broken inverted image of both sails. The gap under the boom
  // projects as a dark lane immediately beneath the boat.
  for(let i=0;i<204;i++){
    const j=i%45;
    const v=j*2.85;
    const k=sin(i*129.21+sin(18.6*i));
    const width=72-j*1.34;
    const ripple=sin(.64*j-2.65*t+2*k)+.48*sin(.86*j+3.8*t+i);
    const pos=(i%5===0?0:k*width)+ripple*(3+v*.085);
    const opacity=(1-j/46)*(.58+.21*sin(i+3*t));
    stroke(pos,v+2.23*sin(i*2.87)+2,3.7+4*(1+k)+j*.12,1.6+.71*k,
      j<6?paper:i%4===0?line:i%5===0?half:ink,opacity);
  }
  for(let i=0;i<92;i++){
    const a=(t*.077+.61*i+.13*sin(i*1.23)+.06*cos(i*11.9))%1;
    const v=(i%2?17:-11)*a+sin(i*3.5+t*2.48)*1.37;
    stroke(54+a*177,v,3+7*a+sin(i),1.24, i%4?ink:paper,.63*(1-a));
  }
  for(let i=0;i<34;i++){
    const a=(t*.72+i*.341)%1;
    stroke(-76+51*a,1.1-sin(a*PI)*(1+sin(i*17)*2.6),2+10*a,1.45,ink,.78*(1-a));
  }
  c.globalAlpha=1;
}

export const passage={place:'cypress',name:'sloop',top:990,height:410,duration:84,draw:sloop};

export function sloop(c,t,day) {
  c.clearRect(0,0,887,passage.height);
  const x=985-14.8*t+2*sin(.37*t);
  const wind=1.2+.61*sin(.71*t)+.27*sin(1.95*t);
  const inks=stock[+day];
  c.save();
  c.translate(x,1232-passage.top+1.5*sin(1.14*t)+.55*sin(t*2.54));
  c.lineCap=c.lineJoin='round';
  sea(c,t,inks);
  c.rotate(.016*sin(1.14*t-.7)+.007*sin(2.41*t)+.016*wind);
  rig(c,t,inks,wind);
  c.restore();
}
