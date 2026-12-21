import {at,cut,oval,link,joint,frame,light,pavement} from './nib.js';

// A market bicycle headed east. Axles, shell, grips and saddle all live in
// one frame. The distances below are in coordinates of the clock engraving.
const radius=15.65, pitch=47, speed=149, gear=1.8;
const shell={x:19,y:-12.65}, hip={x:11.8,y:-47.3};
const grips=[{x:41,y:-44.5},{x:44,y:-45}];
const lean=.615;

export function ride(distance){
  const wheel=distance/radius;
  const crank=wheel/gear;
  const back=lean+.017*Math.sin(crank*2-.55);
  const shoulder={x:hip.x+Math.cos(back)+22*Math.sin(back),y:hip.y+Math.sin(back)-22*Math.cos(back)};
  const arms=grips.map((grip,i)=>{
    const seam={x:shoulder.x+(i?1:-1),y:shoulder.y};
    return {seam,elbow:joint(seam,grip,14,14.6,-1),grip};
  });
  const legs=[crank,crank+Math.PI].map(a=>{
    const angle=.12-.24*Math.cos(a-.1);
    const pedal={x:shell.x+7.65*Math.cos(a),y:shell.y+7.65*Math.sin(a)};
    // Keep the ball of the foot directly on the pedal as the heel rises.
    const ankle={x:pedal.x-4.5*Math.cos(angle)+3*Math.sin(angle),y:pedal.y-4.5*Math.sin(angle)-3*Math.cos(angle)};
    return {angle,pedal,ankle,knee:joint(hip,ankle,20.2,20,1)};
  });
  return {wheel,crank,back,arms,legs};
}

function wheel(c,p,x,a){
  at(c,x,-radius,0,()=>{
    oval(c,0,0,15,15,2.52,null,p.paper);
    oval(c,0,0,15.5,15.5,.81);
    oval(c,0,0,14.28,14.28,.51,null,p.line);
    oval(c,0,0,1.38,1.38,.52,p.shade);
    at(c,0,0,a,()=>{
      c.globalAlpha=.73;
      cut(c,'M1.1-.3L14.25 0M.9.5L10.08 10.08M.3 1L0 14.25M-.5.9L-10.08 10.08M-1 .3L-14.25 0M-.9-.5L-10.08-10.08M-.3-1L0-14.25M.5-.9L10.08-10.08',.42,null,p.line);
      cut(c,'M9.6-9.4L8.6-8.4M-14-2Q-13-7-10-10M13.9 2L13 5',.53);
    });
  });
}

function bicycle(c,p,angle){
  wheel(c,p,0,angle);
  wheel(c,p,pitch,angle);
  // Mudguards, rear rack and double diamond.
  cut(c,'M-16-20C-12-37 12-36 16.2-19.3L16.5-13.4L15-13.4Q15-17 14-20M31-11Q29-21 35.4-27.2Q46-37 58-27.7',.65);
  cut(c,'M-15-21Q-12-28-6-30M33-21Q36-28 44-30M0-15.7L-11.6-34H9L0-15.7',.61);
  cut(c,'M-13.5-34Q-14-35.7-12-35.7H6L8-34ZM-9-35V-34M-7-35V-34',.57,p.shade);
  const frame='M0-15.65L12.5-37.3L39-36.9L40.4-31L19-12.65L0-15.65M10.6-43.6L19-12.65M38-42L44-20.8Q45-17.3 47-15.65';
  cut(c,frame,3.2,null,p.paper);
  cut(c,frame,2.14);
  cut(c,frame,.93,null,p.shade);
  // Saddle, seatpost clamp, handlebar and brass bell.
  cut(c,'M6.6-44Q5-46 10-45.4L17-44.1Q19-42 15-42.4L8-42Z',.7,p.shade);
  cut(c,'M8-42L10-40H12L15-42M9-39L13-40M36-35L39-34M37-33H40M15-25L18-26',.48);
  cut(c,'M38-42L43-44.7L41-44.5',2.1);
  cut(c,'M38-42L43-44.7L41-44.5',.9,null,p.shade);
  cut(c,'M43-44Q50-38 41-32M42-44Q29-44 35-35',.47);
  oval(c,38,-44,1.4,1.25,.55,p.trim);
  // Chain, sprocket and ring.
  cut(c,'M-1-17.95L19.2-16.9M-.3-13.3L18.8-8.4',.65);
  oval(c,0,-radius,2.25,2.25,.65,p.cloth);
  oval(c,0,-radius,.8,.8,.5,p.paper);
  at(c,shell.x,shell.y,angle/gear,()=>{
    oval(c,0,0,4.36,4.36,.74,p.shade);
    oval(c,0,0,3.24,3.24,.42);
    cut(c,'M0 3.3V-3.3M-3.3 0H3.3',.72);
  });
  // Wicker basket on a fork-mounted stay.
  cut(c,'M47-15.7L57-34M47-15.7L44-35',.6);
  cut(c,'M43-42L59-43L57-33.4H45Z',.79,p.cloth);
  cut(c,'M43-40.6L59-41.5M44-39L58-39.8M44-37.4L57-38.3M45-36L57.6-36.7M45-34.7L56-35.1M45-41L47-34M47-42L49-34M50-42L51-34M54-42L53.8-34M57-42L56-34',.43);
  cut(c,'M42-42.4L59-43.4',1.1);
  oval(c,58.6,-34,1.9,1.75,.69,p.shade);
  cut(c,'M59-35Q60-34 59-33',1.1,null,p.sun);
}

function bouquet(c,p,t){
  at(c,51,-42,.25+.048*Math.cos(t*8),()=>{
    cut(c,'M-2 1L-7-6L2-5L7-4L3 0Z',.54,p.paper);
    cut(c,'M-2-1L-4-4M0-1L-2-4M-3-6L-6-10M2-5L2-11M3-4L6-9M1-6L0-9',.5);
    cut(c,'M-4-5Q-9-5-9-8Q-5-8-4-5M4-5Q6-10 10-9Q8-5 4-5M0-7Q-3-8-3-12Q0-10 0-7',.5,p.shade);
    for(const [x,y] of [[-5,-9],[1,-11],[5.5,-9.3],[0,-7.2]]){
      at(c,x,y,x,()=>{
        cut(c,'M-1-1C-2-3 1-3 1-1C3-2 3 1 1 1C2 3-1 3-1 1C-3 2-3-2-1-1Z',.52,p.paper);
        oval(c,0,0,.78,.78,.37,p.trim);
      });
    }
  });
}

function pedal(c,p,leg,far){
  const {ankle,angle,pedal,knee}=leg;
  const fabric=far?p.shade:p.cloth;
  c.beginPath();c.moveTo(shell.x,shell.y);c.lineTo(pedal.x,pedal.y);
  c.lineWidth=1.8;c.stroke();
  c.lineWidth=.78;c.strokeStyle=p.shade;c.stroke();c.strokeStyle=p.ink;
  at(c,pedal.x,pedal.y,angle,()=>{
    cut(c,'M-2-.2H2V1.2H-2Z',.53,p.shade);
    cut(c,'M-.5.55H.5',.58);
  });
  at(c,ankle.x,ankle.y,angle,()=>{
    cut(c,'M-2.5-1.7L.5-1L1.8-1.5Q3.5.1 6 .3Q8 .6 8 2L7.4 3Q5 3.2 2 2.8L.2 2.4L-2.8 2.6Q-3.4 .6-2.5-1.7Z',.68,p.paper);
    cut(c,'M-2 1.5Q3 2 7.8 1.85M2-.7L1.5.5M3.4 0L3 .8M4.7.3L4.5 1M-2 0L.6 1',.4);
  });
  link(c,knee,ankle,()=>{
    cut(c,'M-2.4-.8Q-4 4-2.4 11L-1.6 20L2 20L2.5 14L3.1 4Q3.4-2-2.4-.8Z',.68,fabric);
    cut(c,'M-2.2 15H2L2.3 17.8H-2.5Z',.58,p.paper);
    cut(c,'M-2.6 6L0 3M-2.7 8L0 5M-2.1 9L1 6M-2 11L1 8M-1.6 12L0 11M-1.5 14L.1 12M.5 3L2 1M0 15L2 13',.38,null,p.line);
  });
  link(c,hip,knee,()=>{
    cut(c,'M-4-2Q-6 2-4.2 9L-3.1 16L-3.6 17L-2.8 19Q-2.2 24 3 21L3 18L3.4 16Q4.9 9 4.6 3Q5-6-4-2Z',.7,fabric);
    cut(c,'M-4 5L0 1M-4 7L0 3M-4 9L1 4M-3.5 10L.3 6M-3 11L0 8M-3 13L0 10M-2 14L0 12M-2 16L0 14M-2 17L.4 15M-2 19L1 17M1.8 6L1 12M-1 20L2 19',.4,null,p.line);
    cut(c,'M2.8 6Q3 12 2 15M-3 4L-2 9M-1 18L1 16M2 8L2.2 4',.47);
  });
}

function arm(c,p,{seam,elbow,grip},far){
  const cloth=far?p.shade:p.paper;
  at(c,grip.x,grip.y,0,()=>{
    cut(c,'M-3-.7Q0-3 2-1L2.7.7Q2.5 3 .2 1.8L-.7 1L-2 1Z',.66,p.skin);
    cut(c,'M.4-.1L1 .8M1.3-.3L1.9 1',.37);
  });
  link(c,elbow,grip,()=>{
    cut(c,'M-2.8-.4L-3 4L-2.4 11.8L-2 13.8L2 13.8L2.7 10L3 1Q2-2-2.8-.4Z',.7,cloth);
    cut(c,'M-2.3 1Q0 2 .6 3M-2 2.7L.6 5M-2 4.4L.6 6M-2 6L0 7.3M-2 8L0 9M-2 11Q0 12 2 11M-2 12Q0 13 2 12M-.6 9L1.3 8',.39);
  });
  link(c,seam,elbow,()=>{
    cut(c,'M-3 .3Q-3.5-3.8 .7-3Q4-3 3.6 3Q3 7 3 10L3.5 11L2 14.6Q-1 16-3 14L-3.4 10Q-4 4-3 .3Z',.71,cloth);
    cut(c,'M-2.6 1L1-2M-2.5 2.5L1.5-.6M-2.5 4L1 1M-2.6 6L.6 3M-2.4 8L0 5.6M-2.5 10L.2 7.5M-2.3 12L1 9M-1 14L1.2 11M1.4 3L2 7M1.6 14L3.2 12M-.7 13L1 13M1.3 2L2 .4',.41,null,p.line);
  });
}

function rider(c,p,back,t,sun){
  at(c,hip.x,hip.y,back,()=>{
    cut(c,'M-5-22Q-6.5-18-6-9L-7-4L-6 0Q0 3 6-.1L5-6Q7-10 7-17L5-23Q1-28-5-22Z',.83,p.paper);
    cut(c,'M-5-17L0-22M-5-15L1-21M-5-13L1-19M-5-11L0-16M-5-9L0-14M-5-7L0-12M-5-5L0-10M-5-3L0-8M-5-1L0-6M-3 .5L1-4M.3.5L4-3M4-7L4-13M-3-11L-2-16',.39,null,p.line);
    cut(c,'M-6-2Q-.5 0 5-2M-5-8L-3-6M-1-10L3-7L2-6L-2-9ZM-2-23Q0-24 2-23M5-15L4-11M-4-1L-2 .6M1-1.5L3 0',.49);
    // A weatherproof roll strapped to the small of the back.
    cut(c,'M-4-22L-6-18L-5-11L-7-7Q-12-6-12.6-10L-12-18Q-11-23-4-22Z',.71,p.cloth);
    cut(c,'M-12-18L-9-19L-10-10L-12-10M-11-16L-8-19M-11-14L-8-17M-11-12L-8-15M-11-10L-8-13M-7-9L-6-13M-6-21L-3-22M-11-20Q-9-21-8-20L-6-20M-11-8L-7-8M-12-17L-9-18',.44);
    at(c,1,-24,-back+.04+.03*Math.cos(6*t),()=>{
      cut(c,'M-2 1L0-6Q-2-11 2-13C6-16 11-11 10-8L11-6.4L10-6L9.4-3.7Q9-3 6.4-3.7L3 .8Z',.69,p.skin);
      cut(c,'M-.6-5Q-3-5-1.4-7Q-3-8 0-11L6-10L5-8Q3.4-9.4 3-7.6Q2.6-6.3 4-5.7L2-5Q2-3 0-3Q-1.5-3-.6-5Z',.6,p.shade);
      cut(c,'M7.8-8.4L9.1-8.5M8.3-7.7H8.8M8.3-5.2H9.6M4.3-7.8L4.6-7M1-8.5Q2-6 5.8-4M6.5-9L6-4M0-6L1-7M.6-5L2-6',.44);
      cut(c,'M-2.2-8Q-4-10 .6-14Q4-17 9-14Q11-13 11-11L13-10Q13-9 10-9.4Q4-10-1-7Z',.75,p.paper);
      cut(c,'M-1-10Q1-13 3.7-14M2-10.4Q3-12 6-14M5.5-11Q6-12 8-13M8-11L9-12',.81);
      cut(c,'M-2-9Q3.7-12 10-10.5M-1-11L0-12M7-13.5L8-13.8',.32);
      cut(c,'M-2-3L4-1L3 1.8L-4-.4Z',.7,p.cloth);
      cut(c,'M-2-1.6L3 .1',.44);
      if(sun>.02){
        c.globalAlpha=sun;
        cut(c,'M-1-12Q3-17 9-14',1.2,null,p.sun);
      }
    });
    if(sun>.02){c.globalAlpha=sun;cut(c,'M-12-18Q-11-23-6-22',1,null,p.sun);}
  });
}

// A different length of pavement on the phone, the same wheel radius.
export function onQuay(c,seconds,day,lightAt){
  const stock=frame(c,{height:0,top:0},day);
  const x=speed*seconds-68;
  c.translate(x,0);
  riderAndCycle(c,seconds,day,stock,lightAt(x+28));
}
function draw(c,seconds,day){
  const p=frame(c,cyclist,day), distance=speed*seconds;
  const x=distance-68;
  pavement(c,x);
  riderAndCycle(c,seconds,day,p,light(x+28));
}
function riderAndCycle(c,seconds,day,p,level){
  const {arms,legs,wheel,back}=ride(speed*seconds);
  const sun=day?0:level;
  // Fine paving scratches and two hard points where the tyres touch.
  cut(c,'M-12 1L20 .5M-3 1.7L39 1M10 2.4L56 1.3M44 2L59 1.9',.49,null,'#5a3927');
  oval(c,0,0,5,.75,0,'#372317');
  oval(c,pitch,0,5,.75,0,'#372317');
  pedal(c,p,legs[1],true);
  arm(c,p,arms[1],true);
  bouquet(c,p,seconds);
  bicycle(c,p,wheel);
  pedal(c,p,legs[0],false);
  rider(c,p,back,seconds,sun);
  arm(c,p,arms[0],false);
  c.restore();
}
export const cyclist={name:'cyclist',place:'clock',top:1383,height:100,duration:978/speed,draw};
