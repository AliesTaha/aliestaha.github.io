import { companions } from './companion.js';

const proof=document.getElementById('walk');
const canvas=proof.querySelector('canvas');
const ctx=canvas.getContext('2d');
const play=proof.querySelector('button');
const track=proof.querySelector('input');
const stamp=proof.querySelector('output');

// Distances use the same scale as the waterfront. The lamp stands at
// the dog's stopping point, behind both figures and the lead.
function lamp(day){
  ctx.save();
  ctx.translate(539,0);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.strokeStyle=day?'#694925':'#d8ae76';
  ctx.fillStyle=day?'#e8d7bc':'#382b21';
  function cut(d,weight=.48,fill=false){
    const path=new Path2D(d);
    if(fill)ctx.fill(path);
    ctx.lineWidth=weight;
    ctx.stroke(path);
  }
  cut('M-9 0v-2l3-1v-3l2-3v-12l2-4v-44l-2-2v-3h8v3l-2 2v44l2 4v12l2 3v3l3 1v2Z',.76,true);
  cut('M-8-2H8M-6-4H6M-6-6H6M-4-9H4M-4-20H4M-3-22H3M-3-24H3M-2-68h4m-6-4h8');
  for(let i=-3;i<=3;i++)cut('M'+i+' -10v-9',.28);
  cut('M-1-26v-40M0-26v-40M-5-74l-4-16h18L5-74ZM-10-90l7-7h6l7 7Zm8-7 2-5 2 5',.7,true);
  ctx.fillStyle=day?'#fcf4e3':'#f3c27c';
  cut('M-4-89h8l-2 14h-4Z',.6,true);
  cut('M-8-92H8M-6-94H6M-4-96H4M-7-89l3 13M6-89 4-77M-1-96l-3 5M2-96l3 5',.42);
  ctx.restore();
}
function draw(){
  const day=document.documentElement.dataset.tone!=='night';
  const seconds=Number(track.value)/100;
  ctx.setTransform(4,0,0,4,-334*4,110*4);
  ctx.clearRect(334,-110,360,120);
  ctx.strokeStyle=day?'#825939':'#cfb182';
  ctx.lineWidth=.45;
  ctx.beginPath();
  ctx.moveTo(341,1);ctx.lineTo(687,1);
  for(let i=0;i<168;i++){
    const x=340+2*i+Math.sin(7*i);
    const y=2.5+1.2*Math.sin(i*7.2)+1.3*Math.cos(i*.32);
    ctx.moveTo(x,y);ctx.lineTo(x+2.7,y-.4);
  }
  ctx.globalAlpha=.55;
  ctx.stroke();
  ctx.globalAlpha=1;
  lamp(day);
  companions(ctx,8.5+seconds,day,x=>day?0:Math.exp(-(((x-539)/42)**2)));
  const label=seconds.toFixed(1)+" s";
  if(stamp.value===label)return;
  stamp.value=label;
  track.setAttribute('aria-valuetext',seconds.toFixed(1)+' seconds');
}
let frame,start;
function stop(){
  cancelAnimationFrame(frame);
  frame=null;
  play.textContent=track.value===track.max?'Replay':'Watch the walk';
}
function tick(now){
  track.value=Math.round((now-start)/10);
  draw();
  if(track.value===track.max)stop();
  else frame=requestAnimationFrame(tick);
}
if(ctx){
  proof.hidden=false;
  draw();
  let fresh=true;
  play.addEventListener('click',()=>{
    if(frame!=null)return stop();
    if(fresh||track.value===track.max)track.value=0;
    fresh=false;
    start=performance.now()-Number(track.value)*10;
    play.textContent='Pause';
    frame=requestAnimationFrame(tick);
  });
  track.addEventListener('input',()=>{fresh=false;stop();draw();});
  document.addEventListener('site:lighting',draw);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{
    if(!e.isIntersecting)stop();
  }).observe(proof);
}
