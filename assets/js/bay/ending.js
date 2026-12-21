import { sail } from './ferry.js';

// A small tailpiece. The bridge and the far shore are printed once per
// size and lighting change. Only the boat and its reflections move.
function shore(c, day) {
  const ink = day ? '#61412a' : '#e2c596';
  const paper = day ? '#f3ede2' : '#231e19';
  const lamp = day ? ink : '#ffcb79';
  const { sin, cos } = Math;
  function line(path, width=1, alpha=.7, color=ink) {
    c.globalAlpha=alpha;
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke(new Path2D(path));
  }
  function dash(x,y,w,h,a,color=ink) {
    c.globalAlpha=a;
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  for (let i=0;i<900;i+=2) {
    const y=89-8*cos(i*.016)-3*sin(i*.043)-1.6*cos(i*.097)-sin(i*.283);
    line('M'+i+' '+y+'l-7 9',.86,.34);
    dash(i,y,2,.85,.45);
    dash(i,99+sin(i),2,.85,.56);
    if(i%10===0) dash(i,96+sin(i*4),1.8,1.8,.68,lamp);
  }
  // Piers and the tapering point of the Transamerica Pyramid.
  for(let i=0;i<27;i++){
    const x=607+10*i, y=[84,77,82,71,68,79,59,65,71,73,59,53,33,42,55,48,67,72,69,78,80,70,79,88,85,81,90][i];
    dash(x,y,12,98-y,1,paper);
    line('M'+x+' 97V'+y+'h9l3 2v'+(95-y),1,.58);
    dash(x+8,y,2,98-y,.36);
    for(let k=y+4;k<94;k+=4) for(let j=1;j<7;j+=3)
      dash(x+j,k,1.6,1.85,.23+.53*sin(k*j)**2,lamp);
  }
  const spire=new Path2D('M683 98L693 19L703 98Z');
  c.fillStyle=paper;
  c.globalAlpha=1;
  c.fill(spire);
  line(spire,1.4,.92);
  line('M693 19V97M685 71l-2 2v11M701 71l2 2v11',1,.8);
  for(let y=43;y<98;y+=3) dash(693,y,(y-19)/8,1.7,.65);
  // A stepped crown and a pair of roof aerials above the waterfront.
  line('M729 33v-4h6v4m-3-4v-8M760 48v-5h4v5m-2-5v-6M649 68v-5m2 5v-5',1,.75);
  // West span. Suspenders follow the cable's parabola.
  function cable(i) {
    if(i>29) return 68-46*((58-i)/29)**2;
    const u=(i<0?i+29:i)/29;
    return 22+138*u*(1-u);
  }
  for(let i=-29;i<=57;i++) {
    const x=101+i*6, y=cable(i), next=cable(i+1);
    line('M'+x+' '+y+'L'+(x+6)+' '+next+'M'+x+' '+y+'V68',1,.67);
    if(i%3===0)dash(x-1,y-1,2,2,.98,lamp);
    line('M'+x+' 68l3 6 3-6',.82,.7);
  }
  line('M0 68H450M0 74H450',1.6,.86);
  for(const x of [101,275]) {
    c.save();
    c.translate(x,0);
    line('M-8 99L-6 17h12l2 82M-6 21H6M-7 65H7M-9 97H9',2,.94);
    for(let i=0;i<5;i++) {
      const y=22+i*15;
      line('M-6 '+y+'l12 14h-12l12-14',1,.9);
    }
    dash(-11,94,22,6,.84);
    c.restore();
  }
  const bluff=new Path2D('M354 99L375 94L398 86L411 78L420 74L434 65L447 66L457 71L465 71L483 81L497 83L514 92L550 99Z');
  c.fillStyle=paper;
  c.globalAlpha=1;
  c.fill(bluff);
  line(bluff,1,.74);
  c.save();
  c.clip(bluff);
  for(let i=350;i<560;i+=2.3){
    line('M'+i+' 104l'+(13+4*sin(i))+' -40',.85,.23+.25*sin(i*.19)**2);
    line('M'+i+' 104l-28 -18',.63,.4);
  }
  c.restore();
  line('M392 92l21-9 12-2 19-11 9 2m-32 18 10-4 9 1 19-9 7 2M426 68v-8l4-4 5 4v5m-10-5h11m-6-4v-6',1,.76);
  for(let i=0;i<42;i++){
    const x=405+i*1.9,y=70+Math.abs(439-x)*.46;
    line('M'+x+' '+y+'l1 -'+(3+7*sin(i)**2)+'l2 8',1.35,.68);
  }
  for(const [x,y,s] of [[480,29,1],[510,21,.56],[539,36,.76]]) {
    c.save(); c.translate(x,y); c.scale(s,s);
    line('M-15 -4Q-4 -6 0 1Q6 -6 14 -4Q6 -4 0 3Q-7 -4 -15 -4',1.2,.9);
    c.restore();
  }
  for(let i=0;i<590;i++){
    const x=450+449*sin(i*23), depth=sin(i*7)**4;
    dash(x,101+depth*52,3+16*sin(i*.28)**2,1,(1-depth)*.43);
  }
}

export function mount(canvas,signal) {
  const c=canvas.getContext('2d');
  if(!c)return;
  const plate=document.createElement('canvas');
  const print=plate.getContext('2d');
  if(!print)return;
  const root=document.documentElement;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let frame,visible=false,last,day,time=0;
  function draw(){
    c.drawImage(plate,0,0,900,174);
    c.save();
    c.scale(.84,.84);
    sail(c,time,day,(243+time*19)/.84,126/.84);
    c.restore();
  }
  function travel(now) {
    if(!last || now-last>=39){
      if(last)time+=Math.min(now-last,100)/1000;
      last=now;
      c.clearRect(0,0,900,174);
      draw();
    }
    if(time<27)frame=requestAnimationFrame(travel);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    last=0;
    if(!visible || document.hidden)return;
    const scale=Math.min(3,Math.max(1,devicePixelRatio*canvas.clientWidth/900));
    const light=root.dataset.tone!=='night';
    if(light!==day || plate.width!==Math.round(900*scale)){
      day=light;
      plate.width=canvas.width=Math.round(900*scale);
      plate.height=canvas.height=Math.round(174*scale);
      for(const ctx of [print,c])ctx.scale(scale,scale);
      shore(print,day);
      draw();
    }
    if(!motion.matches && !root.hasAttribute('data-still') && time<27)
      frame=requestAnimationFrame(travel);
  }

  const view=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()});
  const size=new ResizeObserver(refresh);
  const still=new MutationObserver(refresh);
  view.observe(canvas);
  size.observe(canvas);
  still.observe(root,{attributes:true,attributeFilter:['data-still']});
  motion.addEventListener('change',refresh,{signal});
  document.addEventListener('visibilitychange',refresh,{signal});
  document.addEventListener('site:lighting',refresh,{signal});
  signal.addEventListener('abort',()=>{
    view.disconnect(); size.disconnect(); still.disconnect();
    cancelAnimationFrame(frame);
  });
}
