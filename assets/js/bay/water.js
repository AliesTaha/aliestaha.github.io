import { pacific } from './hours.js';

// x, first crest, final crest and half-width in the original engraving.
// Stop at the pier and the railing. Leave the bollard and lamps dry.
const columns={
  bridge:[
    [59,1156,1310,18],[191,1193,1410,26],[362,1194,1430,29],
    [498,1154,1347,37,true],[595,1155,1388,23],[799,1152,1338,19]
  ],
  clock:[
    [67,1153,1291,13],[164,1155,1327,18],[240,1150,1338,17],
    [341,1155,1314,16],[517,1153,1367,32],[623,1155,1329,17],
    [724,1151,1350,17],[787,1150,1275,14]
  ],
  pier:[
    [166,1074,1208,13],[354,1072,1110,17],[461,1075,1141,23,true],
    [607,1074,1176,19],[714,1075,1178,15],[786,1074,1190,15],
    [834,1295,1405,21],[755,1342,1387,17]
  ],
  cypress:[
    [117,1105,1444,23],[167,1105,1299,12],[331,1106,1370,23],
    [500,1106,1397,22],[632,1105,1335,20],[817,1106,1351,23]
  ]
};

// Between the columns of reflected light, fine wave fronts travel across
// the open water. Each interval excludes the foreground of that print.
const reaches={
  bridge:[[0,112,1159,1206],[0,887,1206,1330],[162,887,1330,1418],[456,887,1159,1206]],
  clock:[[0,829,1158,1360]],
  pier:[[134,180,1084,1185],[310,881,1082,1110],[477,881,1110,1165],[718,877,1336,1398]],
  cypress:[[0,887,1110,1374],[0,618,1374,1433]]
};
function wavefronts(place,top){
  const cuts=[];
  for(const [west,east,far,near] of reaches[place]){
    for(let i=0;i<(east-west)*(near-far)/330;i++){
      const u=i*1.61803398875%1, v=i*.754877666%1;
      const x=west+22+(east-west-44)*u;
      const y=far+4+(near-far-8)*v;
      const depth=(y-top)/300;
      cuts.push({x,y:y-top,depth,phase:sin(i*52.7)*PI,span:6+depth*7+5*sin(i*7.26)});
    }
  }
  return cuts;
}
function swell(c,cuts,t,day){
  for(const {x,y,phase,span,depth} of cuts){
    const wave=sin(.027*x+.18*y-1.52*t+phase*.24);
    const chop=cos(phase+.12*y+1.13*t);
    const lift=wave*.68+chop*.32;
    if(Math.abs(lift)<.22)continue;
    const centre=x+4*chop+3*wave;
    const front=y+(1.1+depth)*wave;
    const r=span*(.9+.31*lift);
    const height=1.03+.59*depth;
    c.globalAlpha=(Math.abs(lift)-.22)*(day ? 1.12 : .49);
    c.fillStyle=lift>0?(day?'#6c4a34':'#d3ad79'):(day?'#fff9e9':'#171410');
    c.beginPath();
    c.moveTo(centre-r,front);
    c.lineTo(centre-r*.21,front-height);
    c.lineTo(centre+r,front+.35*chop);
    c.lineTo(centre+r*.08,front+height*.62);
    c.fill();
  }
}

const designs=new Map();
const {sin,cos,PI}=Math;
export function etching(place) {
  if(designs.has(place))return designs.get(place);
  const sources=columns[place];
  const top=Math.min(...sources.map(s=>s[1]))-3;
  const height=Math.max(...sources.map(s=>s[2]))-top+4;
  const lines=[];
  for(const [x,start,end,spread,lunar] of sources){
    // Foreshortening packs the little pen marks together near shore.
    for(let i=0;i<(end-start)/3.4;i++){
      const q=i*3.4/(end-start);
      const y=start+(end-start)*(.6*q+.4*q*q);
      const salt=x+i*57.1;
      const offset=spread*sin(salt*12.41)*(.69+.3*cos(salt*8));
      const width=(3+4*q)*(1.17+.61*cos(salt*11.3));
      const slope=.42*sin(salt);
      const phase=2*PI*sin(salt*3.1);
      lines.push({x:x+offset,y:y-top,width,slope,phase,lunar,
        speed:1.93+.48*sin(salt*7.8),ink:(i%4===0?0:i%3===1?1:2),
        strength:(1-q**1.6)*(.73+.19*cos(salt*13.91))});
    }
  }
  const result={top,height,lines,cuts:wavefronts(place,top)};
  designs.set(place,result);
  return result;
}

// Two moored lights. Each quick pulse leaves broken red ink on the water.
// Draw in the existing reflection pass so this adds no timer or surface.
function buoy(c,x,y,t){
  const beat=(t+7)%6.8;
  const flash=beat<1.15?sin(PI*beat/1.15)**2:0;
  const rise=sin(2.6*t);
  c.save();
  c.translate(x+.84*cos(t*.91),y+.82*rise);
  c.save();
  c.rotate(.065*sin(t*2.6+.8));
  c.strokeStyle='#31251e';
  c.lineWidth=1.6;
  c.beginPath();
  c.moveTo(-5,0);c.lineTo(-3,-3);c.lineTo(3,-3);c.lineTo(5,0);
  c.moveTo(-2,-3);c.lineTo(0,-13);c.lineTo(2,-3);
  c.stroke();
  c.fillStyle='#c67850';
  c.fillRect(-4,-3,8,1.3);
  c.fillRect(-2,-7,4,.84);
  c.fillStyle='#ff8157';
  c.globalAlpha=.63+.37*flash;
  c.beginPath();c.arc(0,-13,1.55+flash*1.07,0,2*PI);c.fill();
  c.fillStyle='#ffe4a2';
  c.globalAlpha=flash;
  c.fillRect(-1.25,-14,2.5,2.1);
  c.restore();
  c.fillStyle='#ff895a';
  for(let i=0;i<13;i++){
    const q=sin(t*3.3-i*9.8);
    c.globalAlpha=(.26+.7*flash)*(1-i/13)*(.69+.31*q);
    c.fillRect(q*3-2,3+i*2.65,4+2.4*cos(i*7+t),1);
  }
  c.restore();
}

const light=['#775938','#fff7d8','#fffcf1'];
const dark=['#1d1917','#fbba66','#ffe3a5'];
export function ripple(c,place,t,day,moon=1) {
  const {height,lines,cuts}=etching(place);
  const palette=day?light:dark;
  c.clearRect(0,0,887,height);
  swell(c,cuts,t,day);
  for(const mark of lines) {
    const {x,y,width,phase,speed,slope,strength,ink,lunar}=mark;
    const wave=sin(phase+t*speed);
    if(wave<-.4)continue;
    const crest=(wave+.4)/1.4;
    // A longer swell carries adjacent flecks together. Preserve the
    // horizontal cut of the engraving as the wave travels across it.
    const swell=sin(.037*x+.125*y-1.58*t);
    const left=x+3.6*swell+2.4*cos(phase+t*speed*.79);
    const half=width*(.72+crest*.93+.16*swell);
    c.globalAlpha=strength*crest*(lunar&&!day?moon:1);
    c.fillStyle=palette[ink];
    c.beginPath();
    c.moveTo(left-half,y+.6*swell);
    c.lineTo(left-.47*half,y-.61);
    c.lineTo(left+.1*half,y-1.05-slope);
    c.lineTo(left+half,y+slope);
    c.lineTo(left+.32*half,y+.88);
    c.lineTo(left-.35*half,y+.37);
    c.fill();
  }
  c.globalAlpha=1;
  if(!day && place==='bridge')buoy(c,552,1169-etching(place).top,t);
  if(!day && place==='cypress')buoy(c,411,1124-etching(place).top,t+2);
}

function plate(print) {
  const place=print.dataset.place;
  const {top,height}=etching(place);
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d');
  if(!c)return null;
  canvas.className='wavelets';
  canvas.style.cssText='position:absolute;pointer-events:none;left:0;width:100%;top:'+
    100*top/1774+'%;height:'+100*height/1774+'%';
  const scale=Math.max(1,Math.min(3,Math.ceil(print.clientWidth*devicePixelRatio/887)));
  canvas.width=887*scale;
  canvas.height=height*scale;
  c.scale(scale,scale);
  print.insertBefore(canvas,print.querySelector('canvas[data-scene]'));
  return {place,c,print};
}

// Update both margins on a single low-frequency clock. After a quiet interval
// the fog settles, but the water keeps moving while the bay is visible.
export function tides(faces,wide,still) {
  const shell=document.querySelector('.site-shell');
  let prints=[],alarm,frame,activeUntil=0;
  function mist(item,day) {
    if(item.light===day)return;
    const request=Symbol();
    item.request=request;
    item.light=day;
    item.fog?.remove();
    item.fog=null;
    item.drift=null;
    import('./marine.js').then(async ({prepareFog,fogTop,fogHeight,marine,fogSeason})=>{
      await prepareFog(day);
      if(!prints.includes(item)||item.request!==request)return;
      const sheet=document.createElement('canvas');
      sheet.className='sea-fog';
      sheet.style.cssText='position:absolute;pointer-events:none;left:0;width:100%;top:'+
        100*fogTop/1774+'%;height:'+100*fogHeight/1774+'%';
      sheet.width=887;
      sheet.height=fogHeight;
      const c=sheet.getContext('2d');
      if(!c)return;
      item.print.insertBefore(sheet,item.c.canvas);
      item.fog=sheet;
      let minute,season;
      item.drift=t=>{
        const now=Date.now();
        const tick=Math.floor(now/60000);
        if(tick!==minute){
          minute=tick;
          season=fogSeason(now,pacific(now).minute);
        }
        marine(c,t,day,season);
      };
      item.drift(0);
      item.began=performance.now();
      sheet.animate?.([{opacity:0},{opacity:1}],{duration:2400,easing:'ease-out'});
    }).catch(()=>{});
  }
  function paint(now) {
    const day=document.documentElement.dataset.tone==='day';
    for(const item of prints) {
      const {c,print,place}=item;
      if(print.dataset.stock!==(day?'day':'night')||!print.isConnected)continue;
      if(place==='bridge'&&now<activeUntil){
        mist(item,day);
        item.drift?.(Math.max(0,now-item.began)/1000);
      }
      ripple(c,place,now/1000,day,Number(print.dataset.moon||0));
    }
    alarm=setTimeout(()=>{frame=requestAnimationFrame(paint);},now<activeUntil?105:155);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    clearTimeout(alarm);
    const index=['mind','soul','body'].indexOf(shell.dataset.section);
    const sleep=document.hidden||!wide.matches||still.matches||
      document.documentElement.hasAttribute('data-still')||
      document.querySelector('.article-page,.writing-page.reading:not([hidden])');
    const needed=sleep?[]:faces.filter(f=>f.index===index).map(f=>f.print);
    for(const item of prints)if(!needed.includes(item.print)){
      item.c.canvas.remove();
      item.fog?.remove();
    }
    prints=needed.map(p=>prints.find(o=>o.print===p)||plate(p)).filter(Boolean);
    if(!prints.length)return;
    activeUntil=performance.now()+85000;
    frame=requestAnimationFrame(paint);
  }
  function stir(){
    const now=performance.now();
    if(!prints.length)return;
    activeUntil=now+85000;
  }
  for(const event of ['visibilitychange','site:sectionchange','site:lighting'])document.addEventListener(event,refresh);
  for(const event of ['scroll','keydown','pointerdown'])window.addEventListener(event,stir,{passive:true});
  for(const media of [wide,still])media.addEventListener('change',refresh);
  const observer=new MutationObserver(refresh);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-still']});
  for(const page of document.querySelectorAll('.writing-page')){
    observer.observe(page,{attributes:true,attributeFilter:['class','hidden']});
  }
  refresh();
}
