// A small double-decker, drawn in side elevation. Origin amidships, at
// the waterline. Colours refer to the ink on each of the two papers.
const papers = [
  ['#201b18','#392d24','#876d54','#d7b892','#f5d398','#fce2b6'],
  ['#f5ecdf','#dfcbb4','#ac8769','#694530','#5a3725','#473024']
];
const {cos,sin} = Math;

const decks=[[-43,-35,15],[-51,-24,18]];
const pane=(i,y)=>(3*i+Math.floor(i*i*.47)+Math.abs(y))%8;
const lights=[];
function reflect(centre,depth,level){
  const crests=level>5 ? 5 : 4;
  for(let i=0;i<crests;i++){
    const row=Math.round(depth/4)-2+i;
    const salt=sin(8.74*centre+row*63.71);
    lights.push({centre,level,salt,row,depth:row*3.67+.87*salt,
      phase:2.78*row+.091*centre,rate:1.92+.42*sin(.71*row),weight:.82-.078*i});
  }
}
for(const [x,y,n] of decks){
  for(let i=0;i<n;i++){
    const level=pane(i,y);
    if(level>=3)reflect(x+3.75+i*5.6,-y-4.3,level);
  }
}
for(const i of [0,2,3])reflect(22.75+i*4.6,39.9,4);

function launch(c,t,day) {
  const [paper,shade,half,line,light,bright] = papers[+day];
  function pen(d,w=.8,ink=line,fill) {
    const path=new Path2D(d);
    if(fill){ c.fillStyle=fill; c.fill(path); }
    c.strokeStyle=ink;
    c.lineWidth=w;
    c.stroke(path);
  }
  function port(x,y,w,h,ink){
    c.fillStyle=ink;
    c.fillRect(x,y,w,h);
  }
  function rails(x,y,n,step) {
    pen('M'+x+' '+y+'h'+n*step+'m0 2.4h'+(-n*step),.66);
    for(let i=0;i<=n;i++)port(x+i*step,y,.68,5.4,line);
  }
  function saloon(x,y,n) {
    const w=n*5.6+2;
    port(x,y,w,10,paper);
    for(let i=0;i<n;i++) {
      const k=x+1.6+5.6*i;
      const dim=pane(i,y);
      port(k,y+1.6,4.3,5.4,dim===0?shade:dim<3?half:dim<6?light:bright);
      port(k,y+2.8,4.3,.48,shade);
      if(i%4===2)port(k+2,y+1.6,.5,5.4,paper);
      if(dim===4||dim===5&&i%3===0){
        port(k+1.25,y+3.95,1.65,1.65,paper);
        port(k+.55,y+5.6,3,1.4,paper);
      }
    }
    port(x,y+8.3,w,.7,half);
  }

  // Mast, radio aerials, rigging and the little swallowtail.
  pen('M-39 -35L12 -59L46 -35M-69 -26L-42 -36',.54,half);
  pen('M12 -35V-64M6 -52H18M-3 -36L-5 -49M35 -45V-53',.94);
  const a=sin(4*t)*1.6,b=sin(4*t-1.7)*1.1;
  pen('M11 -62q-4 '+a+' -8 0t-9 '+b+'l4 2 -4 2q5 '+(-a)+' 9 0T11 -58Z',.58,line,day?half:'#965632');
  port(11,-65,2,1.8,bright);
  // Exhaust stack, trimmed cap, ribs and wheelhouse.
  pen('M-26 -34l-3 -12h10l4 12Z',.9,line,shade);
  pen('M-30 -46h12M-28 -42h10M-27 -40h10',1.1);
  pen('M19 -35v-10h22l-2 10Z',1,line,paper);
  pen('M17 -45h26M18 -43h22',1.1);
  for(let i=0;i<4;i++)port(21+i*4.6,-42,3.5,4.2,i===1?half:light);
  rails(-43,-40,3,4);
  pen('M-47 -35H46L51 -25H-47Z',.9,line,paper);
  saloon(...decks[0]);
  pen('M-49 -35H46M-49 -34H46M-46 -25h96',1);
  pen('M-61 -24l14 -11M-54 -24l10 -9M-58 -23l11 -8',.8);
  rails(-68,-30,4,5);
  rails(50,-29,2,5);
  pen('M-68 -24H58L65 -13H-68Z',1,line,paper);
  saloon(...decks[1]);
  pen('M-70 -24H59M-69 -22.9H59M-67 -14h131',1.12);
  pen('M-62 -23v9M-55 -23v9M55 -23v10M58 -21v8',1.1);
  rails(62,-19,3,4.8);
  // Flared bow with twin rubbing strakes and a scored waterline.
  pen('M-71 -14Q-8 -11 78 -15Q73 -6 63 0H-59Q-69 -3 -71 -14Z',1,line,shade);
  pen('M-70 -11Q3 -8 76 -13L71 -8Q22 -4 -67 -7Z',.7,line,paper);
  pen('M-68 -8Q20 -5 72 -10M-65 -5Q12 -2 69 -6M-63 -3Q14 0 66 -3',.6,half);
  for(let i=-62;i<63;i+=5)port(i,-10+(1-i*i/3900)*1.2,1.8,1.1,line);
  for(let i=-57;i<=53;i+=54) {
    pen('M'+i+' -15l1 8',3.7,paper);
    pen('M'+i+' -15l1 7',1.3,half);
  }
  port(58,-25,2,1.8,day?line:'#e89453');
  port(-70,-25,1.7,1.7,bright);
}

export const crossing = {top:1096,height:212,duration:54};

function ripples(c,t,day,x,heave,roll) {
  const [paper,,,line,light,bright]=papers[+day];
  function dash(u,v,w,h,ink,alpha){
    c.globalAlpha=alpha;
    c.fillStyle=ink;
    c.beginPath();
    c.moveTo(u-w,v);
    c.lineTo(u-.57*w,v-h*.24);
    c.lineTo(u+.14*w,v-h*.47);
    c.lineTo(u+w,v+.18*h);
    c.lineTo(u+.37*w,v+.19*h);
    c.lineTo(u-.23*w,v+.33*h);
    c.fill();
  }
  // A dark broken wedge interrupts the long trails of the shore lights.
  const keel=day?line:'#140e0b';
  dash(1,1.1,64,2.95,keel,day ? .76 : .92);
  for(let row=0;row<5;row++){
    const v=2.6+row*2.43;
    for(let i=0;i<5;i++){
      const u=-51+26.1*i+3.76*sin(2*i+4.21*row);
      const swell=sin(.083*(x+u)+3.26*row+1.7*t);
      dash(u+3.2*swell,v+.6*swell,20+sin(i*4.27+row)*3.4,
        3.4-.23*row,keel,((day ? .71 : .82)-.127*row)*(.88+.12*swell));
      if((i+row)%2===1)dash(u-2.5,v-.46,10.46+5*swell,1.43,day?paper:line,.45+.26*swell);
    }
  }
  // Split the two decks across adjacent crests. Each pane keeps its
  // position aboard while the light travels over the water.
  for(const mark of lights){
    const {centre,level,salt,row,depth,phase,rate,weight}=mark;
    const angle=.091*x+phase+rate*t;
    const crest=.5+.5*cos(angle+salt*2.13);
    const v=depth+.83*sin(angle)-2*heave-roll*centre;
    const u=centre+(.13*v+1.4)*cos(.81*angle+row+salt*2.3);
    const width=5.11+2.81*crest+1.47*salt;
    const strength=weight*(.31+.61*crest)*(day ? .72 : .94);
    dash(u,v,width,1.86+.58*crest,level>5?bright:light,strength);
  }
  for(let i=0;i<74;i++) {
    const age=(t*0.112+i*.618+.15*sin(i*17))%1;
    const spread=age**1.4;
    const v=2+spread*(i%2?23:-12)+sin(2.7*i+6*t)*1.55;
    const u=-61-age*207+sin(i*45)*5;
    dash(u,v,5+spread*10,1.18+sin(i)*.67,i%3?line:paper,(1-age)*.72);
  }
  for(let i=0;i<42;i++) {
    const age=(t*1.1+i*.382)%1;
    dash(71-age*38,.4-sin(age*3.14)*(1+2*sin(i*3.7)),1.7+age*8,
      1.3,i%4?bright:paper,.86*(1-age));
  }
  c.globalAlpha=1;
}

// The west span footing, traced in plate coordinates. The pier also
// interrupts the path of the light between the windows and the viewer.
const behind = new Path2D('M0 1096H887V1308H0Z M165 1096L163 1117L141 1119L131 1171L128 1172L125 1189V1308H440V1189L437 1172L434 1171L425 1119L404 1117L401 1096Z');
export function ferry(c,t,day) {
  const x=-83+24*t;
  c.clearRect(0,0,887,crossing.height);
  if(x>1170||x< -80)return;
  c.save();
  c.translate(0,-crossing.top);
  c.clip(behind,'evenodd');
  sail(c,t,day,x,1176);
  c.restore();
}

// Both the long print and the compact promenade see this same boat.
export function sail(c,t,day,x,y) {
  c.save();
  const heave=sin(.9*t)*.58,roll=.009*sin(t*1.9)+.003*sin(t*4.1);
  c.translate(x,y+heave);
  c.lineJoin=c.lineCap='round';
  c.save();
  c.rotate(roll);
  launch(c,t,day);
  c.restore();
  ripples(c,t,day,x,heave,roll);
  c.restore();
}
