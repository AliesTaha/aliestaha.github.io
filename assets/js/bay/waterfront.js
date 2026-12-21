import { choose } from './timetable.js';
// A separate frieze for the narrow page. Keep the hands, the moon and
// the foreground on their own planes. All dimensions refer to the print.
const width=2172, height=724;
const lanterns=[[91,620,1125,1633,2087],[91,590,1112,1628,2085]];
const lamp='h10l4 10 16 22-6 4-6 29-7 6-1 44 9 22v8h-28v-8l9-22-1-44-7-6-6-29-6-4 16-22Z';
const openings=lanterns.map(row=>new Path2D('M0 434H2172V586H0Z '+row.map(x=>'M'+(x-5)+' 444'+lamp).join(' ')));

function layer(el,top,rows,left=0,cols=width){
  const canvas=document.createElement('canvas');
  canvas.width=cols;
  canvas.height=rows;
  canvas.style.cssText='left:'+100*left/width+'%;top:'+100*top/height+'%;width:'+100*cols/width+'%;height:'+100*rows/height+'%';
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.translate(-left,-top);
  el.append(canvas);
  return ctx;
}

const across=t=>-87+46*t;
const pace=1.46;
const walkX=(t,stride)=>width+42-t*stride*pace;

export function launch(c,seconds,day,sail){
  c.save();
  c.clip(openings[+day],'evenodd');
  sail(c,seconds,day,across(seconds),529);
  c.restore();
}

export function along(c,seconds,day,{walker,stride}){
  const x=walkX(seconds,stride);
  const near=Math.min(...lanterns[+day].map(p=>Math.abs(x-p)));
  c.save();
  c.translate(x,672);
  c.scale(-pace,pace);
  walker(c,seconds,day,Math.exp(-((near/49)**2)));
  c.restore();
}

function lantern(x,day){
  if(day)return 0;
  const near=Math.min(...lanterns[0].map(p=>Math.abs(x-p)));
  return Math.exp(-((near/49)**2));
}

// Keep the dog by the foot of the centre lamp during the pause.
// The two engraved editions differ slightly in the lamp positions.
const origin=day=>lanterns[+day][2]-547*pace;
export const passages={
  lookout:{
    load:()=>import('./lookout.js'),duration:31.04,strip:[512,177,0,128],
    left:(t,day,m)=>m.left(t),
    draw:(c,t,day,m)=>m.lookout(c,t,day,lantern)
  },
  migration:{
    load:()=>import('./migration.js'),duration:10.65,strip:[0,250,0,256],
    left:(t,day,m)=>m.left(t),
    draw:(c,t,day,m)=>m.migration(c,t,day)
  },
  pelican:{
    load:()=>import('./pelican.js'),duration:12.94,strip:[158,428,0,420],
    left:(t,day,m)=>m.left(t),
    draw:(c,t,day,m)=>m.pelican(c,t,day,openings[+day])
  },
  alone:{
    load:()=>import('./walker.js'),duration:28,strip:[528,156,0,104],
    left:(t,day,m)=>walkX(t,m.stride)-52,draw:along
  },
  ferry:{
    load:()=>import('./ferry.js'),duration:56,strip:[430,170,0,398],
    left:t=>across(t)-300,draw:(c,t,day,m)=>launch(c,t,day,m.sail)
  },
  dog:{
    load:()=>import('./companion.js'),duration:37,strip:[524,166,0,222],
    left:(t,day,m)=>origin(day)+m.stroll(t-5.8).x*pace-61,
    draw(c,t,day,m){
      c.translate(origin(day),674);
      c.scale(pace,pace);
      m.companions(c,t-5.8,day,x=>lantern(origin(day)+x*pace,day));
    }
  },
  cyclist:{
    load:()=>import('./cyclist.js'),duration:11,strip:[524,166,0,172],
    left:t=>(149*t-68)*pace-41,
    draw(c,t,day,m){
      c.translate(0,674);
      c.scale(pace,pace);
      m.onQuay(c,t,day,x=>lantern(x*pace,day));
    }
  }
};

// A short ladder of dry strokes, left of the centre lantern. The
// illuminated limb shifts the broken reflection as the moon waxes.
export function moonPath(c,{fraction,waxing}){
  if(fraction<.015)return;
  c.save();
  c.clip(openings[0],'evenodd');
  const centre=570+(waxing?1:-1)*19*(1-fraction);
  for(let i=0;i<59;i++){
    const depth=i/59;
    const y=456+125*depth;
    const drift=Math.sin(i*7.138)*Math.cos(i*1.3);
    const x=centre+drift*(12+26*depth);
    const half=(4+9*depth)*(1+.69*Math.cos(4.15*i))*Math.sqrt(fraction);
    c.globalAlpha=(.54+.32*Math.sin(2.28*i))*fraction*(1-.48*depth);
    c.fillStyle=i%3?'#f8dfaf':'#e2b373';
    c.beginPath();
    c.moveTo(x-half,y);
    c.lineTo(x+half*.17,y-.55);
    c.lineTo(x+half,y+.24);
    c.lineTo(x-half*.25,y+1.1+depth);
    c.fill();
  }
  c.restore();
}

// The far pier, cable tower, clock and arcade break into shorter strokes
// near the opposite shore. Keep the marks off the piers and lamp posts.
const reflections=[
  [221,478,17],[271,478,18],[690,462,25],[1308,458,17],
  [1383,458,18],[1476,458,25],[1554,458,16]
];
export function glitter(c,seconds,day,sun) {
  const {sin,cos}=Math;
  function column(x,start,spread,light=false){
    const ink=day?(light?'#b55319':'#8d4c24'):'#ffda94';
    for(let i=0;i<31;i++){
      const depth=i/31, seed=x*3.85+i*32.1;
      const y=start+(581-start)*depth*(.6+.4*depth);
      const swell=sin(.07*x-.21*y+seconds*2.37);
      const phase=cos(seed+seconds*(2.4+.33*sin(seed)));
      const centre=x+spread*(sin(seed*3)+.22*swell)*(.57+depth*.54);
      const half=(6+depth*9)*(1+.48*phase);
      const front=y+swell*1.55;
      c.globalAlpha=(.47+.43*phase)*(1-.69*depth)*(day&&!light ? .64 : 1);
      c.fillStyle=i%5===2?(day?'#fffdf6':'#211b16'):ink;
      c.beginPath();
      c.moveTo(centre-half,front);
      c.lineTo(centre-half*.23,front-1-depth);
      c.lineTo(centre+half,front+swell);
      c.lineTo(centre+half*.34,front+1.2);
      c.fill();
    }
  }
  for(const [x,y,width] of reflections)column(x,y,width);
  if(day&&sun)column(sun==='dawn'?494:986,460,27,true);
  c.globalAlpha=1;
}

export function openShore(el,narrow){
  const root=document.documentElement;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const shore=el.parentElement;
  let time=0, last, frame, next=0, clock,sky,stage,scene,job,subject;
  const history=[];
  let stock,active=false,hidden=true,until=0;
  let awakeUntil=performance.now()+85000;
  let tide,ebb;
  function shimmer(){
    if(!active)return;
    if(!tide){
      tide=layer(el,453,133,156,1460);
      if(!tide)return;
      tide.canvas.dataset.water='';
      el.prepend(tide.canvas);
    }
    tide.clearRect(156,453,1460,133);
    glitter(tide,performance.now()/1000,stock==='day',root.dataset.lowSun);
    ebb=setTimeout(shimmer,132);
  }
  function activity(){
    const asleep=awakeUntil<=performance.now();
    awakeUntil=performance.now()+85000;
    if(asleep)refresh();
  }
  let suite;
  function offices(){
    const visible=stock==='night'&&narrow.matches&&!hidden&&!document.hidden&&
      !still.matches&&!root.hasAttribute('data-still');
    if(!visible&&!suite)return;
    suite??=import('./offices.js');
    suite.then(({lightWindows})=>{
      lightWindows(el,new Date(),active,visible?'waterfront':null);
    }).catch(()=>{suite=null;});
  }
  el.addEventListener('bay:minute',offices);
  function nightSky(){
    if(stock!=='night')return;
    import('./almanac.js').then(({phase,moon,firmament})=>{
      if(stock!=='night')return;
      if(!el.querySelector('.firmament'))firmament(el,'waterfront');
      if(!sky){
        sky=layer(el,94,492,480,180);
        if(sky)el.prepend(sky.canvas);
      }
      if(!sky)return;
      const light=phase(Date.now());
      sky.clearRect(480,94,180,492);
      moonPath(sky,light);
      sky.save();
      sky.translate(570,148);
      sky.scale(.83,.83);
      moon(sky,light);
      sky.restore();
    }).catch(()=>{});
  }
  function paint(t){
    if(!active)return;
    if(t>=awakeUntil)return;
    if(t<next-1){frame=requestAnimationFrame(paint);return;}
    if(last!==undefined)time+=Math.max(0,Math.min(t-last,100))*.001;
    last=t;
    next=Math.max(next+1000/24,t+1000/60);
    const day=stock==='day';
    // Never invalidate 2,172 columns just to move a single shoe. A
    // narrow strip travels with its subject, including the full wake.
    const role=passages[subject];
    const left=role.left(time,day,scene);
    stage.canvas.style.transform='translateX('+left*100/stage.canvas.width+'%)';
    stage.save();
    stage.translate(-left,0);
    stage.clearRect(left,role.strip[0],stage.canvas.width,stage.canvas.height);
    role.draw(stage,time,day,scene);
    stage.restore();
    if(time>=role.duration){
      stage.canvas.remove();
      stage=null;
      scene=null;
      history.push(subject);
      subject=null;
      time=0;
      until=0;
      refresh();
    }else frame=requestAnimationFrame(paint);
  }
  function prepare(){
    if(job)return;
    job=passages[subject].load();
    job.then(module=>{
      scene=module;
      job=null;
      refresh();
    },()=>{
      job=null;
      history.push(subject);
      subject=null;
      until=0;
      refresh();
    });
  }
  function refresh(){
    cancelAnimationFrame(frame);
    clearTimeout(clock);
    clearTimeout(ebb);
    next=0;
    last=undefined;
    if(stock!==el.dataset.stock){
      stock=el.dataset.stock;
      el.querySelector('.firmament')?.remove();
      sky?.canvas.remove();
      sky=null;
      if(stock==='night')nightSky();
    }
    active=!!stock && narrow.matches && !hidden && !document.hidden &&
      !still.matches && !root.hasAttribute('data-still') &&
      !document.querySelector('.writing-page.reading:not([hidden])');
    offices();
    if(!active){
      tide?.canvas.remove();
      tide=null;
      stage?.canvas.remove();
      stage=null;
      return;
    }
    shimmer();
    if(performance.now()>=awakeUntil)return;
    if(!subject){
      const decision=choose(Object.keys(passages),history);
      subject=decision.name;
      until=performance.now()+decision.wait;
    }
    const wait=until-performance.now();
    if(wait>0){
      if(!scene&&wait<=1200)prepare();
      clock=setTimeout(refresh,Math.ceil(!scene&&wait>1200?wait-1200:wait));
      return;
    }
    if(!scene){prepare();return;}
    stage??=layer(el,...passages[subject].strip);
    if(!stage)return;
    stage.canvas.dataset.passage=subject;
    stage.canvas.style.willChange='transform';
    frame=requestAnimationFrame(paint);
  }
  const observer=new MutationObserver(list=>{
    if(list.some(e=>e.attributeName==='data-still'))awakeUntil=performance.now()+85000;
    refresh();
  });
  observer.observe(root,{attributes:true,attributeFilter:['data-still']});
  observer.observe(el,{attributes:true,attributeFilter:['data-stock']});
  for(const page of document.querySelectorAll('.writing-page')){
    observer.observe(page,{attributes:true,attributeFilter:['class','hidden']});
  }
  document.addEventListener('visibilitychange',refresh);
  for(const event of ['pointerdown','keydown','scroll','pageshow']){
    window.addEventListener(event,activity,{passive:true});
  }
  window.addEventListener('pageshow',refresh);
  narrow.addEventListener('change',refresh);
  still.addEventListener('change',refresh);
  if('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      hidden=!entry.isIntersecting;
      refresh();
    }).observe(shore);
  } else hidden=false;
  refresh();
}
