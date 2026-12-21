import { choose } from './timetable.js';
import { tides } from './water.js';

// Keep first paint independent of characters and vessels. Even on a
// long visit the browser needs only the stories that pass this window.
const walk=name=>()=>import('./promenade.js').then(m=>m.walks.find(w=>w.name===name));
const scenes=[
  {name:'alone',place:'clock',load:walk('alone')},
  {name:'dog',place:'clock',load:walk('dog')},
  {name:'reader',place:'clock',load:walk('reader')},
  {name:'ferry',place:'bridge',load:()=>import('./ferry.js').then(m=>({
    name:'ferry',place:'bridge',...m.crossing,draw:m.ferry
  }))},
  {name:'sloop',place:'cypress',load:()=>import('./sloop.js').then(m=>m.passage)},
  {name:'gull',place:'cypress',load:()=>import('./gull.js').then(m=>m.landing)},
  {name:'cyclist',place:'clock',load:()=>import('./cyclist.js').then(m=>m.cyclist)},
  {name:'runner',place:'pier',load:()=>import('./runner.js').then(m=>m.runner)},
  {name:'couple',place:'clock',load:()=>import('./couple.js').then(m=>m.couple)},
  {name:'photographer',place:'clock',load:()=>import('./photographer.js').then(m=>m.photographer)},
  {name:'encounter',place:'pier',load:()=>import('./encounter.js').then(m=>m.encounter)},
  {name:'angler',place:'pier',load:()=>import('./angler.js').then(m=>m.angler)},
  {name:'engineer',place:'bridge',load:()=>import('./engineer.js').then(m=>m.engineer)},
  {name:'blossom',place:'bridge',load:()=>import('./blossom.js').then(m=>m.blossom)},
  {name:'meteor',place:'cypress',load:()=>import('./meteor.js').then(m=>m.meteor)},
  {name:'sealion',place:'cypress',load:()=>import('./sealion.js').then(m=>m.sealion)},
  {name:'arrival',place:'clock',load:()=>import('./arrival.js').then(m=>m.arrival)}
];
const width=887, lead=1600;

// The drawings allow time at the sides of each plate for a whole
// figure to clear the frame. These bounds are milliseconds of empty canvas.
const offstage={
  cyclist:[0,6400],runner:[220,20100],couple:[1200,Infinity],
  photographer:[150,25920],angler:[800,32350],engineer:[400,23300],
  sealion:[180,15950],arrival:[550,23950]
};
function idleTime(scene,ms){
  const blank=offstage[scene.name];
  if(blank){
    if(ms<blank[0])return blank[0]-ms;
    if(ms>=blank[1])return Math.max(0,scene.duration*1000-ms);
  }
  // A rounding remainder smaller than the playhead can advance would
  // otherwise keep waking the same frame at the end of a pause.
  const delay=(scene.rest?.(ms/1000)||0)*1000;
  return delay>.1?delay:0;
}

// One moving subject for both margins. Sleep between gestures. Pausing
// retains the playhead and releases the drawing surface from the page.
export function direct(faces,wide) {
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const shell=document.querySelector('.site-shell');
  tides(faces,wide,still);
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:absolute;left:0;width:100%;pointer-events:none';
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  const history=[];
  let selection,frame,alarm,prior,seatedAt,act,pending;
  let nextFrame=0,elapsed=0,delay=0,wake=0;
  let until=performance.now()+85000;

  function advance(){
    if(selection)history.push(selection.name);
    selection=act=pending=null;
    elapsed=0;
  }
  function fits(candidate,visible){
    const face=visible.find(f=>f.print.dataset.place===candidate.place);
    if(!face)return false;
    if(candidate.name==='blossom'){
      // Only where both flowers fit. Very wide windows crop the canopy.
      const margin=face.print.closest('.city-margin');
      const ratio=margin.clientWidth/margin.clientHeight;
      return ratio>=.225&&ratio<=.451&&!history.includes('blossom');
    }
    if(candidate.name==='meteor'){
      return document.documentElement.dataset.tone==='night'&&!history.includes('meteor');
    }
    // Keep the reader's bench and the gull's landing on the visible paper.
    if(candidate.name==='encounter'||candidate.name==='reader'){
      const margin=face.print.closest('.city-margin');
      return margin.clientWidth>=.20*margin.clientHeight;
    }
    if(candidate.place!=='bridge')return true;
    // The east edge fades into paper. In portrait the pier obscures
    // the ferry, and the engineer’s drawing hand can float by itself.
    const margin=face.print.closest('.city-margin');
    const threshold=candidate.name==='engineer' ? .285 : .195;
    return margin.clientWidth>=margin.clientHeight*threshold;
  }
  function select(visible){
    const names=scenes.filter(c=>fits(c,visible)).map(s=>s.name);
    const decision=choose(names,history);
    selection=scenes.find(s=>s.name===decision.name);
    delay=decision.wait;
  }
  function resume(){
    const slept=performance.now()>=until;
    until=performance.now()+85000;
    if(slept)refresh();
  }
  function tick(now) {
    // Hold the last drawn pose while the window is unattended.
    if(now>=until){prior=undefined;return;}
    if (now < nextFrame - 1) {
      frame=requestAnimationFrame(tick);
      return;
    }
    if (prior !== undefined) elapsed += Math.min(80,now-prior);
    nextFrame=Math.max(nextFrame+1000/30,now+1000/60);
    prior=now;
    act.draw(ctx,elapsed/1000,document.documentElement.dataset.tone==='day',act.name);
    if(elapsed>=act.duration*1000) {
      advance();
      canvas.remove();
      refresh();
      return;
    }
    const idle=idleTime(act,elapsed);
    if(idle>0) {
      seatedAt=performance.now();
      alarm=setTimeout(refresh,Math.ceil(idle));
    } else frame=requestAnimationFrame(tick);
  }
  function prepare(){
    if(pending)return;
    const ticket=pending=selection.load();
    ticket.then(scene=>{
      if(ticket!==pending)return;
      pending=null;
      act=scene;
      refresh();
    },()=>{
      if(ticket!==pending)return;
      // A single missing sketch should never stop the other scenes.
      advance();
      wake=0;
      alarm=setTimeout(refresh,30000);
    });
  }
  function refresh(){
    clearTimeout(alarm);
    cancelAnimationFrame(frame);
    if(seatedAt!==undefined) {
      elapsed+=Math.min(idleTime(act,elapsed),performance.now()-seatedAt);
      seatedAt=undefined;
    }
    prior=undefined;
    nextFrame=0;
    if(wake)delay=Math.max(0,wake-performance.now());
    wake=0;
    if(document.hidden||!wide.matches||still.matches||
       document.documentElement.hasAttribute('data-still')||
       document.querySelector('.article-page, .writing-page.reading:not([hidden])')) {
      canvas.remove();
      return;
    }
    const index=['mind','soul','body'].indexOf(shell.dataset.section);
    const visible=faces.filter(f=>f.index===index);
    if(performance.now()>=until)return;
    if(selection&&!fits(selection,visible)){
      canvas.remove();
      selection=act=pending=null;
      elapsed=0;
    }
    if(!selection)select(visible);
    const scene=visible.find(f=>f.print.dataset.place===selection?.place);
    if(!scene){
      canvas.remove();
      // The quietest hours can have no subjects in this view.
      alarm=setTimeout(refresh,60000);
      return;
    }
    if(delay>0||!act) {
      canvas.remove();
      wake=performance.now()+delay;
      if(!act && delay<=lead)prepare();
      else alarm=setTimeout(refresh,Math.ceil(act?delay:delay-lead));
      return;
    }
    const {top,height,name}=act;
    canvas.dataset.scene=name;
    canvas.style.top=top/1774*100+'%';
    canvas.style.height=height/1774*100+'%';
    if(canvas.parentElement!==scene.print)scene.print.append(canvas);
    const scale=Math.min(3,Math.max(1,Math.ceil(scene.print.clientWidth*devicePixelRatio/width)));
    if(canvas.width!==width*scale||canvas.height!==height*scale){
      canvas.width=width*scale;
      canvas.height=height*scale;
      ctx.scale(scale,scale);
    }
    frame=requestAnimationFrame(tick);
  }
  for(const event of ['scroll','keydown','pointerdown','pageshow','site:sectionchange']){
    window.addEventListener(event,resume,{passive:true});
  }
  for(const event of ['site:sectionchange','visibilitychange','site:lighting']){
    document.addEventListener(event,refresh);
  }
  window.addEventListener('resize',refresh);
  wide.addEventListener('change',refresh);
  still.addEventListener('change',refresh);
  const observer=new MutationObserver(list=>{
    if(list.some(e=>e.attributeName==='data-still'))until=performance.now()+85000;
    refresh();
  });
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-still']});
  for(const page of document.querySelectorAll('.writing-page')){
    observer.observe(page,{attributes:true,attributeFilter:['class','hidden']});
  }
  refresh();
}
