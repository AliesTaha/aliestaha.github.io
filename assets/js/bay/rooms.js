import { pacific } from './hours.js';

// Keep the clock current after the promenade settles. A minute change
// then paints the new windows once, without restarting a fade.
let awakeUntil=0;
function wake(){ awakeUntil=performance.now()+85000; }
if(typeof window!=='undefined'){
  wake();
  for(const event of ['pointerdown','keydown','scroll','pageshow'])
    window.addEventListener(event,wake,{passive:true});
}

export function attending(room,minute,weekend) {
  if(room.always)return true;
  if((minute-room.check+1440)%1440<room.duration)return true;
  const t=minute<240?minute+1440:minute;
  if(weekend&&!room.home&&!room.weekend)return false;
  const start=room.start+(weekend?63:0);
  const end=room.end+(weekend?(room.home?39:-100):0);
  return t>=start&&t<end&&(t<room.out||t>=room.out+room.away);
}

function pane(c,{x,y,w,h,shade},level) {
  c.globalAlpha=1;
  if(level<.8) {
    c.globalAlpha=(1-level/.8)*(.81+.17*shade);
    c.fillStyle=shade<.43?'#2b231d':'#33271e';
    c.fillRect(x-.35,y-.45,w+.7,h+.9);
    if(h>=4) {
      c.fillStyle='#614633';
      c.fillRect(x,y+h-.52,w,.54);
    }
  } else {
    c.globalAlpha=(level-.8)*3.92;
    c.fillStyle=shade<.35?'#f6a24c':'#ffdc94';
    c.fillRect(x,y,w,h);
    if(w>=4&&h>=4) {
      c.fillStyle='#976438';
      c.fillRect(x+w*.49,y,.59,h);
      c.fillRect(x,y+h*.32,w,.42);
    }
  }
  c.globalAlpha=1;
}

// These are imagined hours for the people in the drawing. The same
// room keeps its hours when viewed from an adjacent section, or after
// a page reload. Each office suite shares a handful of neighbouring panes.
export function building(panes,levels,width,height,left=0,span=width) {
  const floorPlans=new Map();
  const installed=new WeakMap();
  function plan(place) {
    const floor=[];
    const list=panes[place];
    let seed=127+place.charCodeAt(1);
    const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
    const spread=()=>random()+random()-1;
    for(let n=0;n<list.length;n+=4) {
      const x=list[n],y=list[n+1],w=list[n+2],h=list[n+3];
      const home=place==='waterfront'?x>1680:place==='cypress'||place==='bridge'||
        (place==='pier'?x>694||y>960:x<72||x>554&&x<702);
      const nearby=floor.slice(-30).reverse().find(r=>
        r.home===home&&Math.abs(r.y-y)<2.4&&x>r.right&&x-r.right<7&&x-r.x<25);
      const pane={x,y,w,h,shade:random()};
      if(nearby) {
        nearby.panes.push(pane);
        nearby.right=x+w;
        continue;
      }
      // Specify a waking day starting at 04:00. Office cleaners arrive
      // early, the last few residents turn in after midnight.
      const shift=random();
      const always=shift<.096||(place==='clock'&&x===117&&y===593);
      const start=Math.round((home?402:455)+spread()*(home?84:120));
      const end=Math.round((home?1370:1140)+spread()*(home?132:199)+(shift>.84?136:0));
      floor.push({x,y,right:x+w,home,always,start,end,panes:[pane],
        weekend:random()>.69, shade:random(),
        out:Math.round((home?513:742)+spread()*63),
        away:Math.round((home?502:38)*random()),
        check:Math.floor(random()*1440), duration:3+Math.floor(random()*17)});
    }
    return floor;
  }

  function rooms(place) {
    if(!floorPlans.has(place))floorPlans.set(place,plan(place));
    return floorPlans.get(place);
  }

  function evening(c,place,minute,weekend=false,previous=null,ease=1) {
    const floor=rooms(place);
    c.clearRect(0,0,width,height);
    let count=0;
    for(const r of floor) {
      const now=attending(r,minute,weekend);
      const before=previous===null?now:attending(r,previous,weekend);
      const on=Number(before)+(now-before)*ease;
      const value=on*(.69+.31*r.shade);
      for(const light of r.panes)pane(c,light,value);
      if(now)count+=r.panes.length;
    }
    return count;
  }

  // Reuse the tower clock's minute tick. Only update the paper if a room
  // actually changes. A hidden page or a still illustration has no tween.
  function lightWindows(print,now,animate,place=print.dataset.place) {
    let state=installed.get(print);
    if(print.dataset.stock!=='night'||!place){
      if(state){
        cancelAnimationFrame(state.frame);
        state.c.canvas.remove();
        installed.delete(print);
      }
      return;
    }
    if(state&&document.documentElement.hasAttribute('data-still'))return;
    const {minute,weekend}=pacific(now);
    if(state&&state.minute===minute&&state.weekend===weekend)return;
    if(!state){
      const [top,bottom]=levels[place];
      const canvas=document.createElement('canvas');
      const c=canvas.getContext('2d');
      if(!c)return;
      canvas.className='rooms';
      canvas.style.cssText='position:absolute;left:'+100*left/width+'%;pointer-events:none;width:'+100*span/width+'%;height:'+
        100*(bottom-top)/height+'%;top:'+100*top/height+'%';
      canvas.width=span;
      canvas.height=bottom-top;
      c.translate(-left,-top);
      print.prepend(canvas);
      state={c,minute:null};
      installed.set(print,state);
    }
    const previous=state.minute;
    cancelAnimationFrame(state.frame);
    const tween=animate&&performance.now()<awakeUntil&&state.weekend===weekend&&previous+1===minute;
    state.minute=minute;
    state.weekend=weekend;
    if(!tween) {
      evening(state.c,place,minute,weekend);
      return;
    }
    const changed=rooms(place).filter(r=>attending(r,previous,weekend)!==attending(r,minute,weekend));
    if(!changed.length)return;
    const start=performance.now();
    let next=start;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    function step(time){
      const t=Math.max(0,Math.min(1,(time-start)/1250));
      if(!print.isConnected)return;
      const finish=t===1||document.hidden||reduce.matches||document.documentElement.hasAttribute('data-still');
      if(finish) {
        evening(state.c,place,minute,weekend);
        return;
      }
      if(time<next){
        state.frame=requestAnimationFrame(step);
        return;
      }
      next=time+60;
      for(const r of changed) {
        let v=t*t*(3-2*t);
        if(!attending(r,minute,weekend))v=1-v;
        for(const light of r.panes) {
          state.c.clearRect(light.x-1,light.y-1,light.w+2,light.h+2);
          pane(state.c,light,v*(.69+.31*r.shade));
        }
      }
      state.frame=requestAnimationFrame(step);
    }
    state.frame=requestAnimationFrame(step);
  }
  return { rooms, evening, lightWindows };
}
