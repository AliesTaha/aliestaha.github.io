import {tread,at,cut,oval,ease,frame,joint,link,tau} from './nib.js';
import {engrave,copper} from './copper.js';
import {walk,step} from './saunter.js';
import {border} from './quay.js';

const speed=43.6,stride=49,ramp=.9,base=.134;
const arrive=4.65,leave=29.1,launch=7.25,splash=7.97;
const scale=3.18,mark=382,floor=1443;
const front=(.246-base)*stride,back=-7.4;
const mix=(a,b,t)=>a+(b-a)*t;
const cue=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,d)=>cue(t,a,b)*cue(t,d,b);
const settle=Math.sqrt((base-.115)*stride*2*ramp/speed);
const reach=Math.sqrt((.5-base)*stride*2*ramp/speed);
const length=Math.max(0,(mark+180)/(speed*scale)+ramp/2);

function rest(t){
  for(const [a,b] of [[10.1,12.87],[15.35,18.5],[20.4,21.8],[25.78,26.65]]){
    if(t>=a&&t<b)return b-t;
  }
  return 0;
}

function distance(t){
  const v=t<arrive?t-arrive:t>leave?t-leave:0;
  const d=Math.abs(v);
  return Math.sign(v)*speed*(d<ramp?d*d/(2*ramp):d-ramp/2);
}

// Coordinates of the reel hand, angle of the butt, elastic bend, and look.
const cues=[
  [0,15,-47,-1.423,0,-.018],[5.1,15,-47,-1.423,0,-.018],
  [5.91,19,-55,-1.31,-.031,.116],[6.65,18,-66,-1.94,.17,-.076],
  [6.92,22,-64,-1.24,-.62,-.14],[7.12,24.45,-56,-.42,-.44,-.13],
  [launch,24,-53,-.285,-.135,-.116],[7.48,22,-52,-.29,.097,-.083],
  [7.72,21,-51,-.31,-.052,.012],[8.24,20,-51,-.315,.04,.12],
  [9.75,18,-50,-.33,.071,.16],[12.87,18,-50,-.33,.071,.16],
  [13.15,18,-50,-.33,.134,.18],[13.46,18,-50,-.33,.065,.19],
  [14.04,19,-51,-.43,.117,.22],[15.35,18,-50,-.336,.058,.17],
  [18.5,18,-50,-.336,.058,.17],[19.16,17,-49,-.328,.064,.27],
  [20.4,18,-50,-.33,.078,.175],[21.8,18,-50,-.33,.078,.175],
  [22.46,19,-53,-.53,.149,.12],[23.76,18,-54,-.68,.097,.04],
  [24.8,17,-54,-.82,.035,-.13],[25.78,15,-47,-1.423,0,-.018]
];
function cueAt(t){
  const i=cues.findIndex(v=>v[0]>=t);
  if(i<=0)return (i?cues[cues.length-1]:cues[0]).slice(1);
  const a=cues[i-1],b=cues[i];
  const dt=b[0]-a[0],u=(t-a[0])/dt;
  // Monotone Hermite velocities keep the rod flowing through a cast while
  // preserving the exact release point and the opposite bends on rebound.
  const tangent=(k,j)=>{
    const l=cues[k-1],m=cues[k],n=cues[k+1];
    if(!l||!n)return 0;
    const A=(m[j]-l[j])/(m[0]-l[0]),B=(n[j]-m[j])/(n[0]-m[0]);
    return A*B>0?2*A*B/(A+B):0;
  };
  return b.slice(1).map((v,j)=>mix(a[j+1],v,ease(u))+
    u*(1-u)*dt*((1-u)*tangent(i-1,j+1)-u*tangent(i,j+1)));
}
function rod(x,y,a,bend){
  const points=[{x,y}];
  for(let i=0;i<14;i++){
    const tip=a+bend*((i+.5)/14)**1.62;
    x+=6.45*Math.cos(tip);y+=6.45*Math.sin(tip);
    points.push({x,y});
  }
  return points;
}
function lineAt(t,tip,swing){
  if(t<launch||t>=24.98){
    const angle=swing-.4*pulse(t,6.45,7.12,launch);
    return {x:tip.x+14*Math.sin(angle),y:tip.y+14*Math.cos(angle)};
  }
  if(t<splash){
    const u=(t-launch)/(splash-launch);
    const [x,y,a,b]=cueAt(launch);
    const start=rod(x,y,a,b)[14];
    // The cast pays out until the float lands, with a ballistic drop in y.
    return {x:mix(start.x,141,u),y:mix(start.y+14,-20,u)-112*u*(1-u)};
  }
  const reel=cue(t,21.8,24.35),lift=cue(t,23.16,24.98);
  const dip=2.46*pulse(t,12.87,13.12,13.44)+1.05*pulse(t,13.42,13.58,13.96);
  return {x:mix(141-reel*17,tip.x,lift),y:mix(-20+dip,tip.y+14,lift)};
}

function legsAt(t,s,phase,yaw,weight){
  const v=t-arrive,w=t-leave;
  const settleIn=cue(v,-.48,.43),start=cue(w,0,.57);
  const still=settleIn*(1-start);
  const pose=walk(phase,stride,data=>{
    data.hip=mix(data.hip,-41.15+.47*weight,still);
    data.yaw*=1-still;
    if(v>-settle&&w<=0){
      const u=cue(v,-settle,.44),p=data.ankles[1];
      p.x=mix(p.x,back-s,u);
      p.y=mix(p.y,-3,u)-2.3*Math.sin(Math.PI*u);
      p.angle*=1-u;
    }else if(w>0&&w<reach){
      const k=w/reach,u=ease(k),angle=.64*Math.sin(Math.PI*u)-.16*u;
      data.ankles[1]={
        x:mix(back,step(0,stride).x+(.5-base)*stride,ease(k**1.42))-s,
        y:-3*Math.cos(angle)-(angle>0?6.1:-2.3)*Math.sin(angle)-3*Math.sin(Math.PI*u),
        angle
      };
    }
  });
  const q=Math.cos(yaw),r=Math.sin(yaw);
  const legs=pose.legs.map(({socket,ankle},i)=>{
    const turning=t>26.65&&t<28.89;
    const face=t>=28.89?-1:1;
    const side=(i?-1:1)*face;
    if(turning){
      const u=i?cue(t,26.65,27.7):cue(t,27.51,28.89);
      ankle.x=mix(i?back:front,i?-front:-back,u);
      ankle.y-=3.2*Math.sin(Math.PI*u);
    }else ankle.x*=face;
    const orientation=turning?Math.cos(Math.PI*(i?
      .66*cue(t,26.65,27.7)+.34*cue(t,27.7,28.65):
      .29*cue(t,26.9,27.56)+.71*cue(t,27.56,28.89))):q;
    socket.x=weight+socket.x*q+side*4.1*r;
    const k=joint(socket,ankle,19.9,19.6,orientation);
    return {socket,ankle,knee:k,side,orientation};
  });
  return {legs,hip:pose.hip};
}

export function fishing(t){
  const s=distance(t),phase=base+s/stride;
  const yaw=Math.PI*cue(t,26.77,28.65),q=Math.cos(yaw),r=Math.sin(yaw);
  const activity=1-cue(t,arrive-.7,arrive+.45)*cue(t,leave+.72,leave);
  const wave=Math.sin(tau*phase);
  const weight=-1.4*pulse(t,5.9,6.65,7.26)+1.9*pulse(t,6.77,7.21,9.1);
  const {hip,legs}=legsAt(t,s,phase,yaw,weight);
  const lean=-.078*pulse(t,5.91,6.65,7.12)+.129*pulse(t,6.9,7.28,9.13)+.042*pulse(t,18.5,19.26,20.4);
  const [x,y,a,bend,look]=cueAt(t);
  const sway=.036*activity*wave;
  const reel=tau*(.75*cue(t,13.72,15.35)+4.25*cue(t,21.8,24.98));
  const armX=x+.66*wave*activity,armY=y+(hip+41.15)*activity;
  const pole=rod(armX,armY,a+sway,bend);
  const tip=pole[14];
  const line=lineAt(t,tip,.18*activity*Math.cos(tau*phase));
  const angle=a+sway;
  const spindle={x:armX+1.1*Math.cos(angle)-4*Math.sin(angle),y:armY+1.1*Math.sin(angle)+4*Math.cos(angle)};
  const crank={x:spindle.x+2.1*Math.cos(reel),y:spindle.y+2.1*Math.sin(reel)};
  const arms=[1,-1].map(side=>{
    const seam={x:2.2+weight+20.5*Math.sin(lean)+.68*wave*activity*side,y:hip-20.5};
    const palm=side===1?{x:armX-1.72,y:armY+1.44}:
      {x:crank.x-1.66,y:crank.y+1.36};
    const elbow=joint(seam,palm,13.7,13.6,-1);
    const mapped=(point,d)=>({x:q*point.x+d*r,y:point.y-point.x*r*.13});
    return {side,seam:mapped(seam,side*8.2),elbow:mapped(elbow,side*9.5),wrist:mapped(palm,side*2.7),
      grip:mapped(side>0?pole[0]:crank,2.6),reach:Math.hypot(seam.x-palm.x,seam.y-palm.y)};
  });
  return {x:mark-Math.abs(s)*scale,hip,weight,legs,phase,yaw,arms,pole,tip,reel,line,look,angle,spindle,crank,lean};
}

export const angler={name:'angler',place:'pier',top:940,height:515,duration:leave+length,draw,rest};

function stroke(c,x,y,u,v,w,ink){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;
  if(!ink){c.stroke();return;}
  const saved=c.strokeStyle;c.strokeStyle=ink;c.stroke();c.strokeStyle=saved;
}

function boot(c,p,{socket,knee,ankle,orientation:q},near){
  const cloth=near?p.cloth:p.shade;
  at(c,ankle.x,ankle.y,ankle.angle*q,()=>{
    const n=Math.abs(q);
    if(q<0)c.scale(-1,1);
    // The welt curves around the projecting toe, back underneath the heel.
    c.beginPath();c.moveTo(-2.48,-1.9);c.quadraticCurveTo(.18,-3.36,2.3,-1.88);
    c.bezierCurveTo(2.51,-1.8,2.2,-1.5,2.32+.71*n,-.83);
    c.bezierCurveTo(2.12+1.6*n,.3,2.7+4.1*n,-.08,2.53+4.5*n,1.26);
    c.quadraticCurveTo(2.59+4.58*n,2.2,2.36+3.74*n,2.83);
    c.quadraticCurveTo(1.15+2*n,3.13,.72+.28*n,2.45);
    c.lineTo(.17,2.96);c.lineTo(-2.27,2.87);
    c.quadraticCurveTo(-3.12,1,-2.48,-1.9);c.closePath();
    c.fillStyle=p.shade;c.fill();c.lineWidth=.36;c.stroke();
    c.beginPath();c.moveTo(-2.54,1.35);
    c.quadraticCurveTo(.84,.88,2.5+4.5*n,1.4);
    c.moveTo(-2.3,2.12);c.quadraticCurveTo(.74,1.63,2.48+4.25*n,2.2);
    c.lineWidth=.24;c.stroke();
    cut(c,'M-2.3-.5Q-.5.2 .2 1M-2.5 .1L-1.1 1M-2.3 .8L-1.8 1M.2.5L1.4-.3M1 1L2 .4M-1.6-2Q-.2-1 2-1.2',.19);
    if(n>.05)at(c,2.3,-.7,0,()=>{
      c.scale(n,1);
      cut(c,'M0 1.3Q2-.2 3.5 1M.5 1.6L1.3 1M1.5 1.6L2 1.15M2.2 2.1L2.1 3M3 2.2V3.2M3.8 2.2L3.75 3',.19);
    });
  });
  link(c,knee,ankle,()=>{
    c.scale(1,Math.hypot(knee.x-ankle.x,knee.y-ankle.y)/19.6);
    engrave(c,'M-3.25-.6C-3.48 1-3.97 2-3.56 3Q-3.89 4-3.64 5.2Q-3.68 6.8-3.17 8.74L-3.48 10L-3.02 12Q.47 13.2 2.86 11.4L3.21 9.33Q3.83 8.34 3.34 7.12Q3.7 6.5 3.64 4.3Q3.2 1.6 3.59-.21L.8-1.4Z',cloth,.33,[
      [17,.205,[-4,1,-2,1,1,-1],[-3.3,12,-1.4,10.2,-.4,8]],
      [7,.17,[3.5,2.6,2,1.5,.7,.49],[4,6.6,3,4.8,1.7,4.1]],
      [7,.15,[-3,6,-1.3,8,1.2,8.4],[-3.2,9,-1,11,2.2,10]]
    ],p.ink);
    cut(c,'M-3.55 2.21Q-2.04 1.6-.9 2.44L2 3.1M-1.7 3Q.28 3.68 .7 3.54M-3.45 4.2Q-2.8 2.8-1 3.5M3.37 5.5Q1.5 5 .8 6M3.36 7.39Q2.1 6.69 1.55 6.87M-3 8.75Q-2.3 7.9 .6 8.48M-2 9.28Q-.13 8.68 1.6 9.16',.19);
    engrave(c,'M-3.14 10.5Q.1 10.95 3.11 10.36C2.94 12 2.59 14 2.76 15.42Q2.71 16.05 2.38 16.36Q2.87 17 2.42 18.64Q.57 19.86-2.42 18.8Q-2.79 17.81-2.38 17.06Q-2.94 16.62-2.67 16.03Z',p.shade,.33,[
      [15,.21,[-3.2,11.57,-1.5,11,1.8,10.5],[-2.82,19.4,-1,18.9,.55,17.41]],
      [7,.172,[3.1,12.5,1,12,.72,11.57],[2.62,17.66,1.52,16.9,.74,16.9]]
    ],p.ink);
    cut(c,'M-2.86 12Q0 12.65 2.88 11.92M-1.9 13.22L-1.53 15.6M1.28 12.8Q1.16 15 1.36 15.6M-2.38 16.3Q-.89 17.08 .44 16.65M2.43 16.32Q1.55 15.83.32 16.03M-2.4 17.73Q-.22 18.49 1.47 17.07M.7 18.1L2 17.7',.2);
    cut(c,'M-3.33 9.95Q-.9 10.91 3.29 10.06L3.18 11.38Q.3 12-3.25 11.34Z',.26,p.trim);
    cut(c,'M-3.08 10.62Q-.26 11.31 3.18 10.75M1.32 10.48V11.5M2 10.38V11.43',.18);
  });
  link(c,socket,knee,()=>{
    c.scale(1,Math.hypot(knee.x-socket.x,knee.y-socket.y)/19.9);
    engrave(c,'M-4.08-1.7Q-5.1-.09-4.55 3.3C-4.8 5.65-4.8 8.3-4.24 10.82Q-4.72 12-4.12 13L-4.18 14.66Q-4.46 15.33-3.81 16.45Q-4.48 17.6-3.81 18.61L-3.33 19.53Q-1.92 20.47 .35 20.37C1.9 20.7 3.62 21.2 3.86 19.65Q4.39 18.4 3.86 16.8L4.23 15.79Q4.12 14.8 4.04 14.09Q4.73 11.3 4.39 10.6Q4.93 6.3 4.41 3.24L4.05-.94Z',cloth,.35,[
      [32,.228,[-5,1.7,-3,1,1,-1],[-4.05,19.71,-2,19.4,1.42,15.2]],
      [9,.142,[-4.8,5,-2.3,7,1.56,7.3],[-4.28,10.8,-1.83,13,1.07,13.2]],
      [16,.171,[4.3,5.4,1.9,4.83,.15,3.65],[3.84,15.18,2.74,14.94,2.28,13.47]],
      [4,.207,[-3.24,18.67,-.1,18.47,2.75,17.7],[-3.4,20,-.05,20.14,2,19.19]]
    ],p.ink);
    cut(c,'M-3.29 4Q-3.65 8.9-2.78 11.66L-2.85 14M-4.31 5.5Q-4.57 8.95-3.69 11.55M3.8 6.5Q3.88 9.4 3.08 11.3L2.62 14.58M-4.11 12.7Q-2.75 11.8-.31 11.59M-3.7 14.57Q-3.17 13.74-1 13.47M-3.78 16.22Q-2.83 15.15 1.56 15.52M4 15.33Q1.66 14.42-.19 14.62M3.94 16.72Q2.37 17.17 .7 16.66M-3.97 18.05Q-2.51 17.27 1.73 18.05M-2 19.01Q-.41 18.71 1.78 19.08M2.31 19.48Q3.24 19.4 3.51 18.48',.225);
  });
}
function headdress(c,p,q,tilt){
  const a=Math.abs(q);
  at(c,q,-25,tilt*q,()=>{
    engrave(c,'M-2.6-7H2.42L2.06-3.3Q2.01-1.73 3.52-.12C2.7 1.26-.4 1.64-3.01.4Q-2.38-1.7-2.6-7Z',p.skin,.28,[
      [10,.183,[-3.1,-4,-1,-5,2,-5.1],[-2.9,.6,-1,.58,1.3,-1.27]]
    ],p.ink);
    engrave(c,'M-4.77-9.28C-5.68-7.18-4.46-7.54-5-6.14Q-4.98-5.64-4.67-5.29Q-4.89-4.52-4.24-4.18Q-4.87-3.29-3.71-2.96Q-3.39-2.38-2.8-2.63Q-2.04-1.98-1.53-2.42Q-.77-2-.19-2.42Q.14-1.85.93-2.41Q1.32-2 1.99-2.24Q2.88-2.01 3.22-2.78Q4.4-2.32 4.31-3.73Q5.11-4.16 4.55-5.62Q5.26-6.53 4.44-9.65Z',p.hair,.35,[
      [21,.22,[-5.67,-4.14,-4,-4.68,-4.54,-8.96],[3.57,-2.64,5.29,-3.56,4.6,-7.73]],
      [11,.143,[-5.2,-5,-3,-7,-1,-7.8],[-1.33,-2.19,1.43,-4.69,4,-4]]
    ],p.line);
    cut(c,'M-4.77-4.81Q-3.42-5.4-4.07-6.42M-4.18-3.23Q-2.56-3.81-2.84-5.47M-2.75-3.15Q-1-3.75-1.55-5.09M-1.44-2.59Q-.39-3.04-.12-4.09M-.48-6.22Q.18-7.2 1.28-6.9M1.44-4.52Q1.2-2.94.33-2.63M3.56-6.43Q3.8-4.88 2.07-4.46',.17,null,p.stitch);
    if(a>.075){
      c.save();
      c.translate(.7*q+(q<0?-1:1)*(1-a)*3.3,0);
      c.scale(q<0?-a:a,1);
      engrave(c,'M-.71-8.35Q2.49-10.76 5.12-8.38L5.25-7.66Q5.64-7.29 5.32-6.86Q5.38-6.25 6.49-5.47Q6.75-5.14 6.35-4.99L5.72-4.89L5.8-4.47Q6.16-4.02 5.76-3.76L5.78-3Q5.83-1.22 3.11-1.9Q1.26-2.12.74-3.77Q-.34-4-.56-5.33Z',p.skin,.29,[
        [7,.14,[.39,-6.86,1.24,-7.31,4.82,-7.59],[.4,-4.69,1.74,-4.68,2.91,-5.69]],
        [6,.124,[3.12,-5.68,3.49,-5.77,4.61,-6.14],[2.69,-4.05,3.2,-4.22,4.87,-5.02]]
      ],p.ink);
      cut(c,'M3.27-6.83Q4.06-7.41 5.23-7.1M3.94-6.36Q4.4-6.72 4.99-6.49M3.91-6.12Q4.48-5.88 4.99-6.18M5.1-5.9L5.32-5.43M5.37-4.97Q5.8-5.17 6.03-4.94M2.64-6.75L3.37-6.53M3.5-6.31L2.78-6.19',.176);
      oval(c,4.63,-6.34,.23,.21,.12,p.ink);
      engrave(c,'M.6-6.49Q1.57-5.91 1.75-4.79Q2.28-4.1 3.5-4.29Q4.08-4.83 4.67-4.34L5.88-4.22Q6.23-3.97 5.67-3.61L5.74-3.28Q6.83-2.61 5.89-1.54Q5.89-.63 4.73-.67Q4.17.12 3.4-.46Q2.86.07 2.42-.86Q.93-1.08.45-2.35Q-.37-3.47.1-4.71Z',p.hair,.29,[
        [14,.182,[.5,-5.9,1,-3.5,1.99,-1.24],[5.01,-4.45,6,-2.61,5.36,-.66]],
        [5,.117,[.36,-3.94,1.61,-3.13,4.44,-3.54],[.77,-1.54,2.67,-.74,4.58,-1.11]]
      ],p.line);
      cut(c,'M2.7-3.66Q3.96-4.95 5.87-3.97M3.83-3.54Q4.69-3.29 5.72-3.63M1.4-3.13Q1.66-2.17 2.4-1.88M3.24-2.62Q3.26-1.48 3.97-1M4.56-2.02L4.52-1.37',.169,null,p.stitch);
      cut(c,'M.86-5.31Q.99-6.42.24-6.78Q-.83-7.27-1.15-6.28Q-1.29-5.17-.28-4.52Q-.21-3.58.68-3.98L.94-4.54',.31,p.skin);
      cut(c,'M-.8-5.98Q-.02-7.24 .43-5.79Q-.3-5.69-.19-5.04L.34-4.77',.19);
      c.restore();
    }
    // Soft dent in the crown, plaited hatband, a small hand-tied fly.
    engrave(c,'M-5-8.22Q-4.03-10.44-4.06-12.36Q-3.39-14.04-1.59-13.6C.01-12.81 2.47-14.44 3.68-13.32Q4.3-12.82 4.18-11.93L4.89-8.44Z',p.cloth,.34,[
      [13,.184,[-4.69,-8.68,-4.26,-11.95,-2.88,-13.64],[-.54,-8.4,.83,-11.51,1.6,-13.06]],
      [5,.16,[-4.28,-11.37,-2.87,-12.59,-.42,-12.92],[-4.3,-9.09,-2.52,-10.93,.14,-10.99]],
      [6,.14,[4.2,-11.52,3.2,-11.77,2.9,-12.26],[4.66,-9.04,3.39,-9.16,2.58,-9.9]]
    ],p.ink);
    cut(c,'M-4.55-10.14Q.42-10.75 4.63-10.61L4.91-8.58Q.27-8.09-4.89-8.29Z',.24,p.hair);
    cut(c,'M-4.45-9.48Q.27-10.37 4.69-9.95M-3.61-9.13L-3.13-9.87M-2.59-9.1L-1.98-10M-1.41-9.34L-.65-10.03M.44-9.3L1.15-10.16M-3.31-12.83Q-1.21-12.12.11-12.43',.17,null,p.stitch);
    engrave(c,'M-7.46-7.8Q-5.31-9.57.12-9.16Q3.91-9.18 6.9-8.29Q7.9-7.89 7.08-7.47C5.67-7.19 2.41-7.99-.13-7.53Q-4.18-6.77-7.29-7.17Q-7.85-7.44-7.46-7.8Z',p.paper,.31,[
      [16,.164,[-7.51,-7.32,-6.89,-8.02,-6.44,-8.62],[.48,-7.43,1,-8.23,1.4,-9.42]]
    ],p.ink);
    cut(c,'M-6.93-7.64C-2.44-7.43-.84-8.76 6.75-7.98',.16);
    at(c,2.2*q,-9.51,-.68*q,()=>{
      cut(c,'M0 1Q-1.4-.84.71-4.11Q1.33-2.17 0 1Z',.243,p.trim);
      cut(c,'M-.54-.55L.59-1.27M.34-2.81L0 .8M-.1-1.71L-1.33-2.64M0-1.16L1.57-2.18M-1.1-.11L.66-.41',.16);
    });
  });
}
function creel(c,p,phase){
  at(c,0,0,.064*Math.cos(tau*phase),()=>{
    engrave(c,'M-5.3-2.34Q-.1-3.6 5.22-2.15Q6.01 1.58 5.27 5.52Q5.12 7.76 3.61 7.87Q.28 8.66-3.22 7.91Q-5.24 7.44-5.56 4.01Q-5.96.38-5.3-2.34Z',p.cloth,.36,[
      [13,.254,[-5.93,-1.93,-.41,-.44,5.44,-1.87],[-5.03,6.47,.33,8.17,5.19,6.45]],
      [12,.228,[-5.11,-2.65,-5.59,2.79,-4.5,7.5],[5.19,-2.03,5.8,3.69,4.47,8]],
      [9,.16,[-5.41,-1.15,-4.1,-1.06,-2.64,-2.79],[-4.59,7.54,-3.36,7.99,-1.27,5.88]]
    ],p.ink);
    cut(c,'M-5.58-.84Q-.17.73 5.53-.83M-5.61 4.66Q.38 6.67 5.52 4.72M-5.2 5.56Q-.8 7.01 5.37 5.51M-4.75 6.5Q0 8.41 4.94 6.41M-3.76-1.76Q-4.41 3-3.03 7.84M2.79-1.54Q3.48 2.6 2.91 7.95',.215);
    cut(c,'M-5.59-2.18C-4.04-4.4 3.29-4.27 5.4-2.29L5.56-1.33C1.75-.18-2.42-.43-5.64-1.35Z',.36,p.paper);
    cut(c,'M-4.98-2.07Q-.39-1.11 4.73-1.97M-4.33-2.78L-3.26-3.12M-3.11-2.52L-1.49-3.57M-2.11-2.31L.08-3.54M.42-2.54L1.83-3.39M1.89-2.63L2.81-3.06',.22);
    cut(c,'M-1.27-2.6H.96L1.04 1.72Q.14 2.64-1.21 1.84Z',.31,p.shade);
    cut(c,'M-1-1Q-.05-.78.94-1M-.87.44H.91M-.65 1.09H.81M-.69-2.3L-.6-.85',.19);
  });
}

function coat(c,p,data,q,r){
  const {hip,weight,look,phase}=data;
  at(c,weight,hip,data.lean,()=>{
    at(c,0,0,0,()=>{
      c.scale(1+.24*r,1);
      engrave(c,'M-4.27-24.1C-8.3-23.05-8.34-19.2-7.74-16.76Q-7.22-13.64-7.37-11.59C-7.5-9.5-7.98-9.1-7.55-7.99Q-7.18-7.46-7.86-6.19Q-8.64-4.2-7.85-2.48Q-8.55.18-8.13 2.13Q-5.2 4.2 2 3.55Q6.4 3.5 7.41 2.36L7.62.19L7.22-1.11Q8.1-1.91 7.55-3.6Q7.09-6.51 7.39-9.9C8.09-14.79 8.62-17.45 7.28-20.88Q6.66-23.3 4.02-24.17Q-1-25.46-4.27-24.1Z',p.paper,.367,[
        [38,.232,[-8.74,-18.21,-6,-21.61,-1.4,-24.43],[-8.34,2.68,-2.27,1.89,.42,-3.21]],
        [17,.188,[-7.58,-5.28,-5.65,-3.6,-3.61,-3.72],[-7.57,3.52,-4.1,5.24,.33,3.18]],
        [12,.152,[-7.11,-18,-4,-18.73,-1,-20.73],[-7.8,-11.07,-5.41,-10.43,-1.51,-13.12]],
        [18,.181,[7.34,-19.9,6.53,-20.69,5.28,-22.3],[7.36,-4.12,6.67,-4.74,5.45,-5.12]],
        [7,.216,[-5.5,-1.15,1,-1.77,3.32,-4.11],[-2.5,3.61,3,3.47,6.66,.82]]
      ],p.ink);
      cut(c,'M-7.88.84Q.5 3.74 7.31.86M-7.44-.32Q-4.17.96-2.69.1M-7.65-2.21Q-2.47-.69.96-2.98M-6.95-7.04Q-4.95-6.22-3.56-6.92M-6.41-8.5L-4.44-8.06M-6.67-18.55Q-.34-15.76 6.82-19.33M-6.79-19.09Q-.34-16.62 6.37-19.8M-.72-17.43Q-1.52-14.03-.74-10.74M.42-17.4L1.43-13.67M6.74-4.31Q6.26-2 4.44-1.72M6.57-2.47L5.66-1.12M4.18-15.22L3.11-10.47',.22);
      at(c,4.9*q,-9.24,0,()=>{
        cut(c,'M-2.52-3.05L1.65-3.37L2.28 3.57Q1.57 4.44-1.74 4.02Z',.29,p.cloth);
        cut(c,'M-2.37-2.24L-.22-1.52L1.62-2.77M-1.9-.67L-.12-1.25M-1.83.34L-.32-.31M-1.83 1.33L.18.32M-1.68 2.26L.39.94M-1.53 2.87L.52 1.63M-1.5 3.57L.61 2.31M1.17-1L1.63 3.4',.183);
        oval(c,-.1,-2.43,.32,.31,.11,p.trim);
      });
    });
    headdress(c,p,q,look-data.lean*.7);
    cut(c,'M-4.09-26.33Q-.37-25.68 3.6-26.02L4.48-23.19Q.48-21.78-5-23.52Z',.32,p.shade);
    cut(c,'M-4.07-24.24Q.72-23.04 4.11-23.95M-3.82-25.49L-2.94-24.11M-2.64-25.67L-1.55-23.95M-1.46-25.47L-.27-23.79M-.16-25.26L1-23.91M1.11-25.47L2.28-23.97M2.34-25.29L3.4-24.22',.174);
    const bag=-5.5*q+7*r;
    stroke(c,3*q-2*r,-22,bag,-5,1.83);
    stroke(c,3*q-2*r,-22,bag,-5,1.18,p.shade);
    const visible=ease((q+.74)/.81);
    if(visible>.01)at(c,bag,-4,-.65*data.lean,()=>{
      c.scale(visible,1);
      creel(c,p,phase);
    });
  });
}

function water(c,p,t,line){
  if(t<splash||t>24.2)return;
  at(c,line.x,-20,0,()=>{
    const impact=cue(t,splash,splash+1.5);
    const wake=pulse(t,12.87,13.28,14.52);
    const strain=pulse(t,21.8,23.4,24.2);
    const altitude=cue(t,24.2,23.1);
    c.globalAlpha=.84*altitude;
    cut(c,'M-6.2.1L-1 .4L5.6-.1M-4 1.4L2.3 1.2',.39);
    for(let i=0;i<3;i++){
      const k=cue(impact,0,.95);
      c.globalAlpha=altitude*Math.min(.77,.15+1-k+.6*wake+.55*strain);
      const width=3.4+i*3.9+3*k+4*wake+2*strain;
      oval(c,0,.3,width,width*.108,.33);
    }
    const d=(t-splash)/.41;
    if(d<1){
      c.globalAlpha=1-d;
      for(let k=0;k<6;k++){
        const x=(k%2?-1:1)*(5+k)*d;
        const y=-18*d*(1-d)*(1+.56*Math.cos(k*2.2));
        oval(c,x,y,.34,.53,.31,p.cloth);
      }
    }
  });
}

function tackle(c,p,t,data,q,r){
  const {pole,angle,tip,line,spindle,crank,reel}=data;
  const project=({x,y})=>({x:q*x+2.6*r,y:y-.13*r*x});
  const root=project(pole[0]),end=project(tip),float=project(line);
  const butt=project({x:pole[0].x-10*Math.cos(angle),y:pole[0].y-10*Math.sin(angle)});
  stroke(c,butt.x,butt.y,root.x,root.y,2.26);
  stroke(c,butt.x,butt.y,root.x,root.y,1.2,p.cloth);
  // The narrow outer cut keeps the tip legible against the distant pier.
  c.beginPath();
  c.moveTo(root.x,root.y);
  for(const point of pole){const v=project(point);c.lineTo(v.x,v.y);}
  c.lineWidth=1.47;c.strokeStyle=p.paper;c.stroke();c.strokeStyle=p.ink;
  for(let i=1;i<pole.length;i++){
    const a=project(pole[i-1]),b=project(pole[i]);
    const w=1.18-.046*i;
    stroke(c,a.x,a.y,b.x,b.y,w);
    if(i<10)stroke(c,a.x,a.y,b.x,b.y,w*.35,p.shade);
    if(i%3===2){
      const rot=Math.atan2(b.y-a.y,b.x-a.x);
      at(c,b.x,b.y,rot,()=>{
        cut(c,'M-.9-.5L-1 .4M-1.6-.5L-1.6 .4M-.9 .5L-.3 1.1L.1.3',.39);
      });
    }
  }
  const center=project(spindle),knob=project(crank);
  stroke(c,root.x,root.y,center.x,center.y,1.07);
  at(c,center.x,center.y,0,()=>{
    oval(c,0,0,2.72,2.72,.37,p.cloth);
    oval(c,0,0,1.65,1.65,.27,p.shade);
    at(c,0,0,reel*q,()=>{
      cut(c,'M0-1.5V1.5M-1.5 0H1.5',.27);
    });
  });
  stroke(c,center.x,center.y,knob.x,knob.y,.67);
  oval(c,knob.x,knob.y,.7,.72,.5,p.trim);
  // Slack line falls in a shallow curve. The float sits in the water
  // until the final turns of the handle have taken up the slack.
  c.beginPath();c.moveTo(end.x,end.y);
  const paid=cue(t,launch,splash)*cue(t,24.98,23.16);
  c.quadraticCurveTo(mix(end.x,float.x,.5)+.46+3.7*paid,mix(end.y,float.y,.5)+6*paid,float.x,float.y);
  c.lineWidth=.31;c.stroke();
  at(c,float.x,float.y,.15*paid,()=>{
    const bob=cue(t,splash,splash+.12)*cue(t,24.25,23.16);
    cut(c,'M0-3V-1.3',.49);
    oval(c,0,-.8,1.03,1.42,.45,p.trim);
    cut(c,'M-.94-.8Q0-.4 .94-.8',.43);
    if(bob<1){
      c.globalAlpha=1-bob;
      cut(c,'M0 .5L0 3Q-.4 4-1 3',.29);
    }
  });
}
function glove(c,p,a){
  at(c,a.wrist.x,a.wrist.y,Math.atan2(a.wrist.x-a.grip.x,a.grip.y-a.wrist.y),()=>{
    engrave(c,'M-1.74-1.94Q-1.77-.12-1.96.89L-2.13 2.16Q-2.36 2.88-1.63 3.24Q-1.47 3.86-.84 3.87Q-.52 4.37.19 4.08Q.92 4.34 1.39 3.56Q2.18 2.87 2.16 2.1Q2.86 1.66 2.36 1.05Q1.52.24 1.48-1.15Z',p.skin,.32,[
      [7,.166,[-2.37,.37,-1.48,.82,-.82,-.59],[-2.07,3.48,-.8,3.87,.41,2.82]],
      [5,.129,[.31,1.14,.76,1.6,2.29,1.1],[-.2,3.94,.71,3.58,1.73,3.07]]
    ],p.ink);
    cut(c,'M-1.55 3.34Q-1.35 2.58-1.04 2.23M-.92 3.83Q-.66 3.4-.38 2.49M.28 4.01L.69 2.97M1.74.61Q2.53 1.95.93 2.21Q.16 1.87.5 1.19M-.92.21L-.16 1.41',.193);
  });
}

function sleeve(c,p,{seam,elbow,wrist},near){
  const fill=near?p.cloth:p.shade;
  link(c,elbow,wrist,()=>{
    c.scale(1,Math.hypot(wrist.x-elbow.x,wrist.y-elbow.y)/13.6);
    engrave(c,'M-2.65-.84Q-3.54 1.73-3.34 3.13Q-3.55 4.92-2.94 6.12Q-3.19 7.14-2.51 8.12L-2.6 9.5L-2.24 10.47L-2.06 13.36Q-.04 14.13 2.21 13.18L2.23 10.41Q2.87 9.01 2.69 7.44Q3.28 5.29 3.13 3.98Q3.53.95 2.68-.96Z',fill,.34,[
      [19,.202,[-3.5,.86,-.64,.92,1.42,-.94],[-2.74,11.18,-.26,10.71,1.21,8.36]],
      [7,.155,[2.82,3.65,1.88,2.07,.22,2.38],[2.72,8.45,2.29,7.03,.98,6.44]],
      [6,.144,[-2.74,6.91,-1.25,8.88,.11,8.39],[-2.19,10.08,-.58,10.37,.23,10.73]]
    ],p.ink);
    cut(c,'M-3.14 3.46Q-2.24 2.37 .75 2.16M2.76 4.91Q1.92 4.32.12 4.89M-2.82 6.32Q-2.62 5.6-1.41 5.52M-2.77 7.39L-.69 6.46M-2.65 9.47Q-1.12 8.51.89 8.74M2.44 8.76Q1.65 9.07.82 9.84M-.36 5.55L1.72 6.32',.206);
    cut(c,'M-2.57 10.58Q-.16 11.2 2.51 10.21L2.32 13.02Q.07 13.85-2.29 13.25Z',.276,p.paper);
    cut(c,'M-1.94 10.98L-1.72 12.98M-1.4 11.39L-1.26 12.8M-.77 11.43L-.58 12.74M-.19 11.43L-.1 12.6M.57 11.12L.69 12.57M1.21 11.14L1.3 12.34M1.9 10.97L1.8 12.5',.16);
  });
  link(c,seam,elbow,()=>{
    c.scale(1,Math.hypot(seam.x-elbow.x,seam.y-elbow.y)/13.7);
    engrave(c,'M-3.41 1.92C-3.68-1.22-2.22-3.55.69-3.18C3.12-3 4.17-.22 3.88 2.49Q4.17 4.61 3.56 7.16L3.34 9.9Q3.91 10.68 3.35 11.89Q3.82 14.63 1.12 15.03Q-.73 15.78-2.24 14.65Q-3.06 14.17-2.82 12.84Q-3.47 11.51-3.31 10.23Q-3.82 8.95-3.65 7.21C-3.96 5.26-3.77 3.26-3.41 1.92Z',fill,.362,[
      [25,.205,[-3.7,.96,-3.38,-2.13,.03,-3.53],[-3.27,14.55,-.63,14.45,2.55,10.61]],
      [7,.17,[.42,-2.81,2.31,-2.51,3.33,-1.08],[1.53,2,3.19,2.95,3.98,5.77]],
      [9,.148,[-3.92,3.21,-2.71,4.73,-1.12,4.9],[-3.59,7.51,-1.69,9.42,-.28,9.02]],
      [8,.152,[-3.09,10.38,-1.59,10.42,.41,11.41],[-2.38,14.45,.07,15.12,2.04,14.31]]
    ],p.ink);
    cut(c,'M-2.84-1.09Q-.18-3.5 2-1.67M-.43-1.71Q1.03-1.36 1.68.19M2.49 1.15Q3.47 3.91 2.74 5.84M-3.51 5.07Q-3 3.82-1.16 3.29M-3.57 7.23Q-1.39 5.75.22 5.91M3.08 8.94Q.9 7.31.58 6.77M-2.69 10.19Q-.59 9.52 2.1 9.8M-2 11Q-.31 10.48.67 10.78M3.38 10.7Q2.03 11.06 1.23 11.85M-2.64 13.06Q-2.13 12.16-.65 12.43M-1.58 13.98Q-.01 13.31 2.16 13.54',.202);
  });
}

function draw(c,t,day){
  frame(c,angler,day);
  const p=copper(day);c.strokeStyle=p.ink;
  const data=fishing(t);
  const {x,legs,arms,yaw,line}=data;
  const q=Math.cos(yaw),r=Math.sin(yaw);
  if(x<162)border(c,0);
  c.translate(x,floor);c.scale(scale,scale);
  for(const {ankle,orientation} of legs){
    const a=ankle.angle*orientation,co=Math.cos(a),si=Math.sin(a);
    const n=Math.abs(orientation);
    // The two pivots match the heel and the welt in saunter.step.
    for(const d of [-2.3,.72+5.38*n]){
      const x=ankle.x+orientation*d*co-3*si;
      const y=ankle.y+orientation*d*si+3*co;
      const press=ease(1+y/2.08);
      tread(c,day,x+orientation*(d<0?1.08:-1.29*n),.06,d<0?2.48:2.74,1.82,press);
    }
  }
  water(c,p,t,line);
  for(const l of legs)if(l.side*q<0)boot(c,p,l,false);
  for(const l of legs)if(l.side*q>=0)boot(c,p,l,true);
  const close=a=>ease((q*a.side-.24)/.39);
  for(const a of arms)if(close(a)<1){
    glove(c,p,a);sleeve(c,p,a,false);
  }
  tackle(c,p,t,data,q,r);
  coat(c,p,data,q,r);
  for(const a of arms)if(close(a)){
    c.save();
    if(close(a)<1){
      // The bending elbow disappears around the curved side seam.
      const edge=11-21*close(a);
      c.beginPath();c.moveTo(a.side*edge,-68);c.lineTo(a.side*36,-68);
      c.lineTo(a.side*36,-32);c.lineTo(a.side*(edge+5),-32);
      c.quadraticCurveTo(a.side*(edge-1),-52,a.side*edge,-68);
      c.clip();
    }
    glove(c,p,a);sleeve(c,p,a,true);c.restore();
  }
  c.restore();
}
