import {at,cut,oval,joint,link,frame,pavement,light,ease,tau} from './nib.js';
import {engrave,copper} from './copper.js';
import {walk,step} from './saunter.js';

const cue=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>cue(t,a,b)*cue(t,d,c);
const mix=(a,b,k)=>a+(b-a)*k;
const stop=10.65,leave=15.24,ramp=.99;
const pair=[
  {mark:497,ground:1473,scale:1.013,stride:49.2,arrive:stop,depart:leave,speed:54.2},
  {mark:535,ground:1477,scale:.926,stride:46.4,arrive:9.98,depart:leave+.06,speed:43}
];
const outbound=48,base=.145;
const convert=(a,q,r,w)=>({x:q*a.x+r*w,y:a.y-.084*a.x*r});
const gripX=-1.4;
const radius=1.65;
function travel(t,actor){
  // The last and first steps are shorter than the regular strides.
  const {arrive,depart,scale,speed}=actor;
  const v=t<arrive?t-arrive:t<depart?0:t-depart;
  const d=Math.abs(v),pace=(v<0?speed:outbound)/scale;
  return Math.sign(v)*pace*(d<ramp?d*d/(2*ramp):d-ramp/2);
}
function gait(t,s,actor,phase,q,r,weight){
  const {arrive,depart,scale,speed,stride}=actor;
  const v=t-arrive,w=t-depart;
  const land=Math.sqrt((base-.115)*stride*2*ramp*scale/speed);
  const push=Math.sqrt((.5-base)*stride*2*ramp*scale/outbound);
  const active=1-pulse(t,arrive-.46,arrive+.46,depart,depart+.68);
  const front=(.246-base)*stride;
  const pose=walk(phase,stride,g=>{
    g.hip=mix(-41.43+.23*weight*weight,g.hip,active);
    g.yaw*=active;
    if(v>-land&&w<=0){
      const k=cue(v,-land,.4),a=g.ankles[1];
      a.x=mix(a.x,-front-s,k);
      a.y=mix(a.y,-3,k)-2.5*Math.sin(Math.PI*k);
      a.angle*=1-k;
    }else if(w>0&&w<push){
      const k=w/push,u=ease(k),angle=.61*Math.sin(Math.PI*u)-.16*u;
      g.ankles[1]={x:mix(-front,step(0,stride).x+(.5-base)*stride,ease(k**1.41))-s,
        y:-3*Math.cos(angle)-(angle>0?6.1:-2.3)*Math.sin(angle)-2.76*Math.sin(Math.PI*u),angle};
    }
  });
  // While the torso turns the feet keep their own contact patches.
  // Shift weight onto one shoe, lift the other and put it down facing out.
  const facing=q<0?-1:1;
  const legs=pose.legs.map(({socket,ankle},i)=>{
    const side=(i?-1:1)*facing;
    const pivot=actor===pair[0]?1:side>0?cue(t,13.06,13.86):cue(t,13.86,14.69);
    const turn=-Math.cos(Math.PI*pivot);
    ankle.x*=facing;ankle.angle*=facing;
    if(pivot>0&&pivot<1)ankle.y-=2.45*Math.sin(Math.PI*pivot);
    socket.x=socket.x*q+weight+3.94*side*r;
    const knee=joint(socket,ankle,19.9,19.6,mix(turn,q,.76));
    return {socket,knee,ankle,turn};
  });
  return {legs,hip:pose.hip,active};
}

function luggage(t,x,scale){
  // Roll the case upright at the last step. The handle, wheels and
  // brass corners turn about the same axle. The wrist follows the grip.
  const rest=pulse(t,stop-.19,stop+.85,leave+.23,leave+1.44);
  const tilt=.499*(1-rest);
  const co=Math.cos(tilt),si=Math.sin(tilt);
  const handle={x:-11.35-1.95*rest,y:-37.16-1.62*rest-.57*Math.sin(rest*Math.PI)};
  // The telescoping handle slides into the case as he stands it up.
  const rise=(handle.y+radius-gripX*si)/co;
  const axle={x:handle.x-gripX*co+rise*si,y:-radius};
  const distance=x/scale+axle.x;
  return {axle,handle,rise,tilt,spin:distance/radius-tilt};
}

function pulling({hip,active,phase,bag}){
  const seam={x:.55-.34*active*Math.cos(tau*phase),y:hip-20.7};
  const wrist={x:bag.handle.x+.51,y:bag.handle.y-1.55};
  const elbow=joint(seam,wrist,13.78,13.21,-1);
  return {seam,elbow,wrist,angle:.2};
}

function atBrim({active,phase,look}){
  const lean=.055+.022*active;
  const pitch=lean+look+.015*active*Math.cos(tau*phase);
  return {
    x:1.08*Math.cos(lean)+24.21*Math.sin(lean)+8.36*Math.cos(pitch)+9.87*Math.sin(pitch),
    y:1.08*Math.sin(lean)-24.21*Math.cos(lean)+8.36*Math.sin(pitch)-9.87*Math.cos(pitch)
  };
}

function gesture(t,data,near,clasp){
  const {visitor,hip,x,ground,scale,active,phase,q,r,weight}=data;
  const swing=(near?-1:1)*Math.cos(tau*(phase-.036))*active;
  const seam={x:1.17-.97*swing,y:hip-21.2};
  const a=.33*swing-.07,b=a+.39;
  const wrist={x:seam.x+13.5*Math.sin(a)+13.3*Math.sin(b),y:seam.y+13.5*Math.cos(a)+13.3*Math.cos(b)};
  const speaking=visitor?!near:near;
  let angle=b,wave=0;
  if(speaking){
    // Her wrist turns twice above her shoulder. He answers at his brim.
    wave=visitor?pulse(t,8.48,9.34,9.88,10.94):pulse(t,7.93,8.82,9.38,10.67);
    const sway=visitor?0:Math.sin((t-8.53)*tau*1.76);
    const brim=atBrim(data);
    const reach=visitor?brim.x-4.52*Math.sin(3.8):17.2+1.32*sway;
    const height=visitor?brim.y-4.52*Math.cos(3.8):-33.4;
    wrist.x=mix(wrist.x,reach,wave)+5.84*Math.sin(wave*Math.PI);
    wrist.y=mix(wrist.y,hip+height,wave);
    angle=mix(angle,visitor?3.8:2.96+.31*sway,wave);
    const touch=pulse(t,10.29,11.4,12.5,13.03);
    if(touch)wrist.x=mix(wrist.x,(clasp.x-x)/(q*scale)-2.49,touch);
    wrist.y=mix(wrist.y,(clasp.y-ground)/scale,touch);
    angle=mix(angle,Math.PI/2,touch);
    if(visitor){
      // His free hand returns to the far side of the waistcoat.
      const pocket=pulse(t,12.5,13.16,leave,leave+.65);
      wrist.x=mix(wrist.x,2.06,pocket);
      wrist.y=mix(wrist.y,hip-5.61,pocket);
    }
  }
  const elbow=joint(seam,wrist,13.5,13.3,-1);
  const side=(near?1:-1)*(q<0?-1:1);
  const map=(p,width)=>{
    const world=convert(p,q,r,width*side);
    world.x+=weight;
    return world;
  };
  return {seam:map(seam,7.63),elbow:map(elbow,9.52),wrist:map(wrist,9.36),
    angle:q*angle,wave,reach:Math.hypot(seam.x-wrist.x,seam.y-wrist.y)};
}

export function homecoming(t){
  const clasp={x:516.2+.54*pulse(t,11.4,11.87,12.24,12.5),
    y:1426-2.12*pulse(t,11.4,11.87,12.24,12.5)};
  const figures=pair.map((actor,i)=>{
    const {mark,ground,scale,stride}=actor;
    const visitor=i===0;
    const yaw=visitor?0:Math.PI*(1-cue(t,13.04,14.66));
    const q=Math.cos(yaw),r=Math.sin(yaw);
    const weight=visitor?0:1.28*(pulse(t,13.59,13.98,14.19,14.66)-pulse(t,12.96,13.32,13.53,13.87));
    const s=travel(t,actor),phase=base+s/stride;
    const x=mark+(visitor?s:Math.abs(s))*scale;
    const {legs,hip,active}=gait(t,s,actor,phase,q,r,weight);
    const bag=visitor?luggage(t,x,scale):null;
    const look=visitor?.17*pulse(t,9.1,9.44,9.72,10.23)+.13*pulse(t,11.48,11.87,12.24,12.66):
      -.12*pulse(t,8.43,8.96,11.33,11.81)+.09*pulse(t,11.47,11.87,12.24,12.72);
    const data={visitor,phase,active,hip,legs,ground,scale,x,weight,q,r,bag,look};
    data.far=gesture(t,data,false,clasp);
    data.near=visitor?pulling(data):gesture(t,data,true,clasp);
    return data;
  });
  return {clasp,figures};
}

function rest(t){
  if(t>=11.87&&t<12.24)return 12.24-t;
  if(t>=14.69&&t<leave)return leave-t;
  return 0;
}

const papers=[
  {...copper(false),gold:'#e3af6c',strap:'#5e4028',linen:'#705039',light:'#ffdfa5'},
  {...copper(true),gold:'#926337',strap:'#b48b60',linen:'#eed8bb',light:'#fff2d8'}
];

function suitcase(c,p,{axle,tilt,spin,rise}){
  at(c,axle.x,axle.y,tilt,()=>{
    // Telescoping brass handle, leather elbow pads and two axle hubs.
    at(c,0,rise,0,()=>{
      cut(c,'M-3 17V1.4Q-3 0-1.7 0H-.5V17Z',.54,p.shade);
      cut(c,'M-2 16V1.74M-.58 5.17L-2.83 5.39',.39,null,p.gold);
      cut(c,'M-4.52.79Q-5-.72-3.57-.8L1.32-.79Q2.22-.39 1.81 1.12H-4.45Z',.55,p.strap);
    });
    for(const dx of [-14.4,0])at(c,dx,0,spin,()=>{
      oval(c,0,0,radius-.23,radius-.23,.46,p.shade);
      cut(c,'M-1.26 0H1.26M0-1.24V1.24',.33,null,p.line);
      oval(c,0,0,.53,.53,0,p.gold);
    });
    engrave(c,'M-16-.88L-16.1-23.39Q-16.11-26-13.89-26.2L-.62-26.31Q1.44-26.15 1.5-23.77L1.45-1.3Q1.2-.04-.15 0H-14.8Q-16.04-.07-16-.88Z',p.strap,.64,[
      [16,.45,[-15.7,-21.4,-13.1,-23,-11.22,-25.79],[-16.01,-.46,-12.32,-1.52,-10.09,-4.15]],
      [14,.35,[-10.15,-22.12,-7.98,-23.22,-6.01,-25.58],[-10.65,-1.42,-8.64,-2.21,-5.72,-5.11]],
      [14,.33,[-5.11,-21.04,-2.47,-23.21,.59,-25.03],[-5.44,-.14,-3.52,-1.56,1.52,-3.23]]
    ],p.line);
    cut(c,'M-13.8-24.72L-1.55-24.8Q-.05-24.72-.17-23.2V-2.9Q0-1.35-1.29-1.28H-13.38Q-14.79-1.22-14.68-2.94L-14.78-23.32Q-14.69-24.59-13.8-24.72Z',.35);
    for(const dx of [-12.5,-3.4])at(c,dx,0,0,()=>{
      cut(c,'M-.79-.06V-26.15H1.31L1.13-.06Z',.44,p.shade);
      cut(c,'M-1.08-19.4L1.62-19.5V-16.28H-1.02ZM-.73-18.3H1M.21-17.9V-16.5',.43,null,p.gold);
    });
    cut(c,'M-16-21.83V-24.2Q-16-26.14-13.82-26.1L-12.92-26.11Q-12.55-22.54-16-21.83ZM-16-4.2Q-12.7-3.71-12.41-.23H-15.04Q-16-.16-16-1.09ZM1.41-3.85Q-1.31-3.4-1.91-.26L.13-.21Q1.41-.18 1.42-1.18Z',.42,p.linen);
    // A tied-on label and a worn round sticker.
    oval(c,-7.7,-8.39,2.78,2.62,.43,p.linen);
    cut(c,'M-9.87-8.37L-8.17-9.37L-7.36-8.41L-6.51-9.16L-5.79-8.08M-9-7.47L-6.64-7.44',.35);
    cut(c,'M-3.24-26.11Q-1.8-25.9-2.53-23.62L-3.99-22.33M-3.47-22.34L-8.19-19L-6.3-16.33L-1.78-20.27Z',.47,p.paper);
    cut(c,'M-6.32-18.78L-4.21-20.5M-5.7-17.94L-4.39-19',.39);
  });
}

function shoe(c,p,{ankle,turn},boot){
  const k=Math.abs(turn);
  at(c,ankle.x,ankle.y,ankle.angle,()=>{
    if(turn<0)c.scale(-1,1);
    // Keep the heel and toe of the profile on the calculated roll points.
    const toe=2.3+3.8*k;
    c.beginPath();
    c.moveTo(-2.3,3);
    c.quadraticCurveTo(-3.15,.5,-2.16,boot?-4.7:-1.79);
    c.lineTo(2.07,boot?-4.43:-1.92);
    c.quadraticCurveTo(2.02,-.4,toe,-.24);
    c.quadraticCurveTo(toe+2.04,.31,toe,3);
    c.lineTo(toe*.71,3);c.quadraticCurveTo(1.3,2.23,-.17,3);c.closePath();
    c.fillStyle=p.shade;c.fill();c.lineWidth=.53;c.stroke();
    c.beginPath();c.moveTo(-2.45,1.79);c.quadraticCurveTo(1,2.03,toe+.5,1.63);
    c.moveTo(1.48,-.83);c.lineTo(1.07,.41);
    c.moveTo(2.71*k,-.54);c.lineTo(2.32*k,.81);
    c.lineWidth=.36;c.stroke();
    if(boot)cut(c,'M-1.92-3.51Q-.03-3.2 1.88-3.56M-1.11-2L.41-2.81M-.55-1.16L.95-1.98',.33);
  });
}

function leg(c,p,data,index){
  const item=data.legs[index],{socket,knee,ankle}=item,boot=!data.visitor;
  const cloth=boot?p.shade:index?p.cloth:p.linen;
  shoe(c,p,item,boot);
  link(c,knee,ankle,()=>{
    if(boot){
      engrave(c,'M-2.69-.96Q-3.27 3-2.32 9.32L-1.65 15.67Q-.07 16.21 1.96 15.34C2.27 10.25 3.39 5.57 2.78-.55Z',cloth,.51,[
        [11,.41,[-3,3.99,-1.37,3.03,.24,1.72],[-1.74,15.34,-.48,14.11,.37,13.16]]
      ],p.line);
    }else{
      engrave(c,'M-3.5-.32Q-3.92 2.93-3.16 8Q-2.86 12.43-3.42 16.06L-3.1 18.41Q-.32 19.85 3.52 18.78L2.73 16.64Q3.08 13.67 2.79 10.14Q3.66 4.73 3.27-.82Z',cloth,.55,[
        [15,.48,[-3.71,4.09,-1.07,2.55,1.91,.14],[-3.03,17.66,-1.23,16.56,.91,14.67]],
        [5,.37,[2.31,3.61,1.34,7.21,1.47,12.63],[3.26,6.38,2.39,10.87,2.12,14.12]]
      ],p.line);
      cut(c,'M-3.27 16.82Q-.04 18.26 3.22 17.49M.19 15.44L2.55 16.29M1.48 3.17L2.41 .89M-2.24 3.28L-.49 2.21',.33);
    }
  });
  link(c,socket,knee,()=>{
    engrave(c,'M-3.99-2.5C-5.78 3.21-4.04 11.85-3.61 15.93L-3.25 19.07Q-1.83 21.66 3.24 20.15L3.47 17.32C3.86 11.57 5.43 3.22 4.29-1.9Z',cloth,.56,[
      [15,.49,[-4.63,5.07,-1.55,3.53,1.63,.33],[-3.39,19.86,-1.05,18.73,.94,16.61]]
    ],p.line);
    cut(c,'M-2.53 18.25L.56 17.85M.64 18.95L2.77 18.48M1.15 15.77L2.06 8.41',.37);
  });
}

function sleeve(c,p,{seam,elbow,wrist},field){
  link(c,elbow,wrist,()=>{
    c.scale(1,Math.hypot(wrist.x-elbow.x,wrist.y-elbow.y)/13);
    engrave(c,'M-3.18.46Q-3.51 3.71-2.66 7.38L-2.24 12.85Q-.22 13.79 2.1 13.06C2.22 8.56 3.82 3.16 3.02-.52Q.12-2.16-3.18.46Z',field,.54,[
      [11,.43,[-3.11,2.62,-1.43,1.95,1.69,.24],[-2.38,11.07,-.99,10.35,.96,8.84]]
    ],p.line);
    cut(c,'M-2.36 11.58Q-.67 12.41 2.19 11.86M.12 10.74L1.87 9.84M-2.92 1.74L-.44 2.1M-1.75 3.87L1.43 2.62',.36);
  });
  link(c,seam,elbow,()=>{
    c.scale(1,Math.hypot(seam.x-elbow.x,seam.y-elbow.y)/13);
    engrave(c,'M-3.4.21Q-3.19-3.89 .62-3.47C4.62-3.05 4.12 2.27 3.85 5.92L3.41 9.73L3.67 12.43C2.57 14.66-2.91 14.67-3.25 13.23Q-3.98 6.81-3.4.21Z',field,.58,[
      [13,.45,[-3.7,2.65,-.31,1.03,1.66,-2.82],[-3.43,12.96,-1.05,11.58,1.05,9.57]]
    ],p.line);
    cut(c,'M-2.65-.15Q-1.86-2.27.57-2.32M2.52 1.41L2.46 4.58M.78 11.15L3.24 9.78M-2.56 12.65L.22 12.11M1.22 12.42L3.11 11.81',.37);
  });
}

function palm(c,p,a,pulling=false,open=false){
  if(pulling){
    at(c,a.wrist.x,a.wrist.y,0,()=>{
      cut(c,'M-1.71-.56Q-3.19.72-2.73 2.73Q-2.19 3.71-1.06 3.06Q.41 3.63 1.35 2.62C2.95 2.71 2.63.24 1.45-.47Z',.49,p.skin);
      cut(c,'M-1.62 1.43L-1.45 2.85M-.48 1.67L-.35 3.01M.57 1.56L.78 2.74M.52.29L1.63 1.41',.32);
    });
    return;
  }
  at(c,a.wrist.x,a.wrist.y,-a.angle,()=>{
    cut(c,'M-1.41-.19C-1.52 1.41-2.31 3.53-.88 4.51Q.17 5.18 1.23 3.94L1.76 2.65Q3.09 2 2.13 1.26L1.48-.26Z',.47,p.skin);
    if(open&&a.wave>.01){
      const u=cue(a.wave,.12,.91);
      c.beginPath();
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.66;
        c.moveTo(x,3.16+.26*Math.cos(i*3.7));
        c.lineTo(x*(1+.59*u),3.62+u*(2.35-.43*Math.abs(i-1.4)));
      }
      c.moveTo(1.22,1.66);c.lineTo(1.51+1.74*u,2.25+.58*u);
      c.lineWidth=.91;c.stroke();c.lineWidth=.4;c.strokeStyle=p.skin;c.stroke();
      c.strokeStyle=p.ink;
    }
    cut(c,'M-.66 2.56L-.87 4.12M.51 2.54L.34 3.91M1.62 2.77L.33 1.56',.3);
  });
}

function traveller(c,p,d,sun){
  at(c,0,d.hip,.055+.022*d.active,()=>{
    engrave(c,'M-3.16-25.2Q-7.28-22.85-6.9-18.54L-6.22-10.66L-8.17 3.61Q-1.63 5.64 6.96 4.74L6.2-.64Q6.13-7.61 7.54-15.24Q8.19-21.49 4.02-24.48Z',p.cloth,.67,[
      [24,.46,[-7.35,-18.96,-3.82,-20.68,.82,-24.91],[-8.11,3.74,-4.93,2.64,-1.26,-.63]],
      [15,.36,[.13,-14.72,2.62,-15.43,6.14,-18.57],[-1.71,4.67,1.12,3.44,5.41,.37]]
    ],p.line);
    cut(c,'M-5.68-12.99L-2.63-15.43M-6.87 1.91Q-2.77 3.6 5.4 3.24M-6.73-.8L-5.28-7.05M.74-22.41L4.51-14.93L3.84-.68M.4-6.2L3.9-7.87M-6.91-7.6L-3.62-6.91M-6.9-7.78Q-5.14-11.89-.57-8.68M5.66-13.72L6.32-16.21M4.82-12.39V-11.64M4.71-8.15V-7.49M4.64-3.26V-2.71',.4);
    cut(c,'M-.54-25.08L2.16-26.31L5.64-23.13L4.62-15.83Z',.49,p.linen);
    cut(c,'M4.68-24.16L3.26-23.13L4.33-21.97L4.08-18.89L4.77-17.33L5.49-21.33Z',.38,p.strap);
    cut(c,'M-.66-25.26L-3.26-23.16L-.21-20.97L-1.49-19.22L4.6-14.03Z',.46,p.shade);
    at(c,1.08,-24.21,d.look+.015*d.active*Math.cos(tau*d.phase),()=>{
      cut(c,'M-2.78.71L-2.41-5.39Q-3.78-11.4 2.67-12.18Q6.53-11.51 6.14-8.35L6.38-7.42L7.74-5.91L6.46-5.46L6.13-3.08Q5.14-2.32 2.96-3.13L2.49.39Z',.54,p.skin);
      cut(c,'M-2.51-3Q-4.27-3.66-4.37-9.38L4.36-10.02Q4.23-8.68 2.74-7.92L2.41-5.76L1.28-6.67Q.08-7.41.14-5.67L.51-4.38L-.69-3.31Z',.48,p.hair);
      cut(c,'M-3.48-6.97L-1.21-8.62M-3.09-5.34L-.51-7.94M-2.49-4.05L-.77-5.72M.83-5.72Q1.38-6.56 1.81-5.07M3.28-7.82Q4.63-8.69 5.43-7.87M4.06-7.04Q4.99-7.67 5.58-7.24M3.91-5.81Q4.74-5.17 6.51-5.03M3.76-4.78Q4.96-4.01 5.73-4.33M3.09-3.18L1.49-3.59M-1.36-1.91L1.63-3.19M-.44-1.29L1.52-2.35',.35);
      oval(c,5.04,-7.15,.34,.32,0,p.ink);
      cut(c,'M-3.66-6.26L-2.26-7.64M-2.46-6.41L-.69-8.08M-1.61-6.08L.66-8.41M-1.66-5.17L-.3-6.51M-2.7-3.95L-1.33-5.16M-2.22-3.47L-.64-4.96M-.75-1.13L.01-1.79M3.31-3.61L4.06-3.47M2.37-6.68L3.21-7.85M3.58-6.28L4.3-6.67M5.93-5.53L6.59-5.42',.27,null,p.line);
      cut(c,'M3.34-5.79Q4.26-5.32 5.27-5.48Q6.08-5.41 6.79-4.87Q5.57-4.64 4.79-4.97Q3.52-4.85 3.34-5.79Z',.29,p.hair);
      engrave(c,'M-4.39-10.16Q-4.71-14.21-3.28-14.36Q-.89-13.73.25-14.42Q3.56-15.32 5.02-13.95L6.36-9.8Q-.28-9.63-4.39-10.16Z',p.strap,.54,[
        [8,.41,[-4.56,-11.71,-3.51,-12.71,-2.13,-14.36],[2.34,-11.34,3.47,-12.37,4.13,-14.4]]
      ],p.line);
      cut(c,'M-4.45-11.01Q1.79-10.54 6.02-11.53L6.27-9.74L-4.49-9.33Z',.42,p.shade);
      cut(c,'M-6.66-9.23Q.21-8.86 8.21-10.33L9.37-9.7Q4.12-7.82-5.09-8.31Z',.52,p.cloth);
      if(sun>0){c.globalAlpha=sun;cut(c,'M-4.22-12.03Q-4.34-14.47-2.89-14.21M.96-14.4Q3.4-15.09 4.74-13.88M4.11-9.4L8.39-10.12',.83,null,p.light);}
    });
  });
}

function companion(c,p,d,sun){
  const {q,r,phase,active}=d;
  const motion=Math.sin(phase*tau)*active;
  const k=Math.abs(q);
  at(c,d.weight,d.hip,q*.021,()=>{
    // Broadening the yoke and placing the back pleat at the centre
    // gives the coat a back as well as two separate side views.
    at(c,0,0,.029*motion*q,()=>{
      c.scale(1+.27*r,1);
      engrave(c,'M-3.1-25.39Q-7.59-22.03-6.62-14.82L-5.84-9.25C-6.02-.48-8.33 4.12-10.59 9.34Q-3.51 12.14 10.16 10.02C8.82 6.31 6.02-1.42 5.83-9.36Q7.69-19.85 4.36-24.61Z',p.linen,.64,[
        [15,.42,[-6.68,-17.95,-3.76,-20.26,1.07,-23.86],[-6.13,-5.12,-1.99,-6.92,2.67,-10.36]],
        [14,.44,[-10.52,9.66,-7.47,1.98,-6.38,-8.71],[-2.2,10.95,-3.54,2.61,-2.81,-8.53]],
        [10,.38,[8.4,7.81,6.76,3.47,5.32,-4.23],[3.91,10.79,5.14,1.31,3.71,-6.62]]
      ],p.line);
      cut(c,'M-9.56 8.3Q-1.02 10.03 9.49 8.57M-6.48-8.46Q-.45-7.27 6.1-8.61L6.14-10.42Q.89-9.16-6.29-10.48ZM-3.4-19.56Q.17-18.25 4.64-19.68',.45);
      at(c,4.43*q,-9,0,()=>{
        cut(c,'M-1.33-1.25L1.26-1.41L1.1.8L-1.18.97ZM.09-.14V-.49M-.15 1.06L-.05 9.97M-.1 10.04L-1.69 17.84M.22 10.1L1.59 17.93',.44);
      });
    });
    at(c,1.12*q,-24.42,q*(d.look+.017*motion),()=>{
      if(q<0)c.scale(-1,1);
      // In three quarter view the temple disappears behind the hair.
      c.save();c.scale(.65+.35*k,1);
      cut(c,'M-2.51 1.41L-2.61-4.57C-5.32-11.67 1.94-14.11 5.53-9.82L5.89-7.66L7.01-6.23L6.06-5.73L5.92-3.83Q5.07-2.82 2.39-3.57L2.08.84Z',.48,p.skin);
      cut(c,'M3.54-7.68Q4.37-8.22 5.16-7.73M4.11-7.12L5.01-7.24M3.87-4.56Q4.72-4.17 5.74-4.82M1.56-4.31L2.53-3.77',.33);
      oval(c,4.8,-7.09,.26,.24,0,p.ink);
      c.restore();
      const u=cue(k,.07,.97);
      const edge=7.41-5.48*u;
      c.beginPath();c.moveTo(0,-13.61);
      c.bezierCurveTo(-4.97,-13.61,-6.89,-11.77,-6.94,-8.46);
      c.bezierCurveTo(-7.05,-5.53,-5.84,-1.41,-.61*u,-1.41);
      c.bezierCurveTo(5.84-3.89*u,-1.41-1.97*u,edge,-5.53,edge,-7.68);
      c.quadraticCurveTo(edge+.73*u,-9.36,6.94-.77*u,-8.46);
      c.bezierCurveTo(6.89,-11.77,4.97,-13.61,0,-13.61);
      c.fillStyle=p.hair;c.fill();c.lineWidth=.54;c.stroke();
      c.save();c.clip();c.beginPath();
      for(let i=-9;i<=9;i++){
        const x=i*.79;
        c.moveTo(x,-14.24);
        c.bezierCurveTo(x-1.82*u,-10.69,x+1.37*u,-6.71,.38*x-5.94*u,-2.96);
      }
      c.lineWidth=.32;c.strokeStyle=p.line;c.stroke();
      c.beginPath();
      for(let i=0;i<5;i++){
        c.moveTo(-6.84,-11.74+i*.57);
        c.quadraticCurveTo(0,-14.33+i*.57,6.81,-11.74+i*.57);
      }
      c.lineWidth=.22;c.strokeStyle=p.ink;c.stroke();c.restore();
      const bead=cue(k,.47,.68);
      if(bead)oval(c,1.61,-4.69,.59*bead,.74*bead,.33*bead,p.light);
      at(c,-5.88*k,-4.69,.26*motion,()=>{
        oval(c,0,0,3.23,2.97,.49,p.hair);
        c.beginPath();
        for(let i=0;i<7;i++){
          const y=-1.86+i*.67,x=2.64-.23*Math.abs(i-3);
          c.moveTo(-x,y+.53*u);
          c.quadraticCurveTo(-.17*u,y-1.51,x,y-.53*u);
        }
        c.lineWidth=.32;c.strokeStyle=p.line;c.stroke();
        cut(c,'M-1.51 2.57Q.11 1.54 1.47 2.44L2.13 4.43L-.14 3.03L-2.27 4.03Z',.36,p.gold);
      });
      cut(c,'M-4.53-1.41Q-.81-.15 3.91-1.47L4.69.54L3.44 2.21Q.1 3.26-4.97.99Z',.58,p.strap);
      cut(c,'M-3.89-.05Q-1.47 1.08 3.46-.24M-.96 1.46L2.23.97',.33);
      if(sun>0){c.globalAlpha=sun;cut(c,'M-3.96-11.64Q-.21-15.33 4.88-12.41',.73,null,p.light);}
    });
  });
}

function person(c,p,d,day){
  const {visitor,near,far,bag,x,ground,scale,legs,q}=d;
  const sun=day?0:light(x);
  c.save();pavement(c,x);c.translate(0,ground-1475);c.scale(scale,scale);
  cut(c,'M-17 .65Q-6-.61 14 .23M-13 1.21L7 1.42M-5 1.91L3 1.9',.44,null,'#523421');
  if(visitor)cut(c,'M-46 .52L-8 .39M-33 1.36L-21 1.23',.45,null,'#4d352a');
  for(const {ankle,turn} of legs){
    const a=ankle.angle*turn,pivot=a>0?6.1:-2.3;
    c.globalAlpha=cue(-ankle.y-pivot*Math.sin(a)-3*Math.cos(a),3,0);
    oval(c,ankle.x+2*turn,0,4,.57,0,'#513722');
  }
  c.globalAlpha=1;
  leg(c,p,d,1);leg(c,p,d,0);
  const field=visitor?p.linen:p.strap;
  palm(c,p,far);sleeve(c,p,far,p.cloth);
  const cross=cue(Math.abs(q),.16,.77);
  if(cross<1){palm(c,p,near);sleeve(c,p,near,p.cloth);}
  if(visitor)traveller(c,p,d,sun);else companion(c,p,d,sun);
  if(bag)suitcase(c,p,bag);
  if(cross){
    c.save();
    if(cross<1){
      // The shoulder passes behind the yoke as she turns.
      const dir=q<0?-1:1;
      const edge=dir*(12-25*cross);
      c.beginPath();
      c.moveTo(edge,-79);c.lineTo(dir*36,-79);c.lineTo(dir*36,-28);c.lineTo(edge,-28);
      c.quadraticCurveTo(edge-3*dir,-55,edge,-79);c.clip();
    }
    palm(c,p,near,visitor,!visitor);sleeve(c,p,near,field);c.restore();
  }
  c.restore();
}

function draw(c,t,day){
  frame(c,arrival,day);
  const p=papers[+day];c.strokeStyle=p.ink;
  const {figures}=homecoming(t);
  for(const d of figures)person(c,p,d,day);
  c.restore();
}
export const arrival={name:'arrival',place:'clock',top:1378,height:114,duration:24.49,draw,rest};
