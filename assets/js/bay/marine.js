// Bank of sea fog. Multiple winds carry small flows of dry pen marks.
// The silhouette follows the tower at the west span. Truss openings stay
// clear so the far bank can be seen through the crossed members.
export const westSpan=new Path2D(
  'M0 500H201L190 714L0 620Z M0 921L166 951L179 965L175 1088H0Z '+
  'M372 500H887V1088H392L381 821Z '+
  'M234 517L269 572L269 591L234 640Z M333 515L299 572L299 590L339 634Z '+
  'M281 604L233 667L233 680L281 729H290L337 675V657L289 604Z '+
  'M232 699L268 741V754L261 763L231 748Z M341 699L301 742V750L343 793Z '+
  'M283 765L278 773L315 792L290 765Z '+
  'M228 912L266 952L266 965L227 1002Z M347 908L302 954V963L346 1009Z '+
  'M282 977L226 1031V1044H340V1030L289 977Z'
);

// Sample a normal section through a rolling fault in the bank. Eddies
// curl the leading edge and leave longer striations below it.
function* bank(c,day,seed,length,depth,variant) {
  let word=seed;
  const random=()=>((word=(Math.imul(word,1664525)+1013904223)>>>0)/4294967296);
  const {PI,sin,cos}=Math;
  const pale=day?'#fff9ec':'#f4dabc';
  const umber=day?'#815334':'#bb9270';
  c.lineCap='round';
  const lobes=[];
  for(let i=0;i<19;i++){
    const u=(i+random())/19;
    const size=.17+.62*random();
    const y=.55-.16*sin(u*PI*2.6+variant)-.035*sin(u*PI*8)-size*.07;
    lobes.push({u,y,size,spread:random()*.067+.039});
  }
  for(let i=0;i<35;i++){
    const a=lobes[Math.floor(random()*lobes.length)];
    lobes.push({u:a.u+.084*(random()-.5),y:a.y+random()*.23-.11,size:a.size*.54,spread:a.spread*.7});
  }
  for(let pass=0;pass<4;pass++){
    c.lineWidth=[3.1,1.5,.84,.64][pass];
    const ink=pass===2||pass===3?umber:pale;
    c.strokeStyle=ink;
    const samples=Math.round(length*depth/8200)*(pass===0?8:17);
    for(const {u,y,size,spread} of lobes){
      const taper=Math.max(0,sin(PI*u));
      c.globalAlpha=(day?[.18,.16,.095,.18]:[.062,.092,.126,.2])[pass]*taper**.72*size;
      c.beginPath();
      for(let j=0;j<samples;j++){
        const dx=random()+random()+random()-1.5;
        const dy=random()+random()+random()-1.5;
        const x=(u+dx*spread)*length;
        const v=y+dy*size*.27+.05*dx*dx+.014*sin(x*.04);
        if(x<0||x>=length||v<.05||v>.94)continue;
        const r=(.28+.72*random())*[22,14,8,4][pass];
        const climb=(-.22+random()*.14+.09*dx)*r;
        c.moveTo(x,v*depth);
        c.quadraticCurveTo(x+.34*r,v*depth+.48*climb-.6*random(),x+r,v*depth+climb);
      }
      c.stroke();
      yield;
    }
  }
}

const layers=[
  // height above the page, length, depth, travel, period, opacity
  [576,811,190,280,96,.82],
  [805,983,206,252,68,.72],
  [697,540,164,493,82,.45]
];
const material=new Map();
const workerScope=typeof document==='undefined';
function* prepare(day) {
  for(let i=0;i<layers.length;i++){
    const key=i+3*Number(day);
    if(material.has(key))continue;
    const [,w,h]=layers[i];
    const sheet=workerScope?new OffscreenCanvas(w,h):document.createElement('canvas');
    sheet.width=w;sheet.height=h;
    const c=sheet.getContext('2d');
    if(!c)return;
    yield* bank(c,day,45+i*37,w,h,i);
    material.set(key,sheet);
  }
}

// Rendering the marks is expensive. Transfer only three small ink
// layers, then release the worker. In browsers without transferable
// canvases, yield to layout and input after each short batch.
const waiting=new Map();
const finish=it=>{while(!it.next().done){}};
if(workerScope){
  self.onmessage=({data:day})=>{
    finish(prepare(day));
    const bits=[...material.values()].map(s=>s.transferToImageBitmap());
    self.postMessage(bits,bits);
  };
}
export function prepareFog(day){
  if(waiting.has(day))return waiting.get(day);
  const pending=new Promise(resolve=>{
    const later=()=>{
      const it=prepare(day);
      function batch(){
        const end=performance.now()+3;
        do {
          if(it.next().done){resolve();return;}
        } while(performance.now()<end);
        requestAnimationFrame(batch);
      }
      requestAnimationFrame(batch);
    };
    if(typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined'){
      later();
      return;
    }
    try{
      const w=new Worker(new URL('./marine.js',import.meta.url),{type:'module'});
      w.onmessage=({data})=>{
        data.forEach((sheet,i)=>material.set(i+3*Number(day),sheet));
        w.terminate();
        resolve();
      };
      w.onerror=event=>{event.preventDefault();w.terminate();later();};
      w.postMessage(day);
    }catch{later();}
  });
  waiting.set(day,pending);
  return pending;
}

export const fogTop=540,fogHeight=492;

// The same three etched banks, drawn higher and closer together on
// summer mornings. An artistic calendar, independent of weather services.
// The seasonal phase is continuous across midnight and the new year.
export function fogSeason(now,minute){
  const tau=2*Math.PI;
  const summer=.5+.5*Math.cos(tau*(now-Date.UTC(2026,6,18))/31556952000);
  const morning=.5+.5*Math.cos(tau*(minute-360)/1440);
  return summer*(.28+.72*morning);
}

export function marine(ctx,t,day,season=0){
  ctx.clearRect(0,0,887,fogHeight);
  ctx.save();
  ctx.translate(0,-fogTop);
  layers.forEach(([y,w,h,travel,period,opacity],i)=>{
    const patch=material.get(i+3*Number(day));
    if(!patch)return;
    const cycle=(t/period+[.45,.29,.36][i])%1;
    const x=[-72,147,-222][i]+travel*(cycle-.5);
    const lift=8*Math.sin(2*Math.PI*cycle);
    ctx.save();
    if(i<2)ctx.clip(westSpan,'evenodd');
    // The distant inks enter the openings in the truss. Keep the
    // only veil in front of the steel thinner than the two behind it.
    const depth=h+season*[44,64,16][i];
    const top=y+lift-season*[19,106,38][i];
    ctx.globalAlpha=(opacity+season*[.16,.22,.06][i])*(Math.sin(Math.PI*cycle)**1.4);
    ctx.drawImage(patch,x,top,w,depth);
    ctx.restore();
  });
  ctx.restore();
}
