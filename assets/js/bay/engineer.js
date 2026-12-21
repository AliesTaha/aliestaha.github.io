import {at,cut,oval,joint,frame,ease,tau,link} from './nib.js';
import {engrave,copper} from './copper.js';
import {walk,step} from './saunter.js';

// The rail in this view is close enough to see a pencil touch the page.
const scale=6.08,mark=537,ground=1760;
const speed=42.5,ramp=.86,stride=48.2,base=.152;
const arrive=2.63,leave=20.46;
const start=Math.sqrt((base-.115)*stride*2*ramp/speed);
const finish=Math.sqrt((.5-base)*stride*2*ramp/speed);
const cue=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>cue(t,a,b)*cue(t,d,c);
const mix=(a,b,t)=>a+(b-a)*t;

// The order of the strokes on paper is also the path of the right hand.
// Lifts travel between independent strokes without leaving a trace.
const span=[
  [[-5.26,-2.5],[-5.09,-8.1],[-4.59,-8.21],[-4.53,-2.57]],
  [[-2.79,-2.6],[-2.71,-8.41],[-2.22,-8.47],[-2.07,-2.65]],
  [[-4.63,-7.98],[-2.7,-8.14]],
  [[-4.68,-7.8],[-2.67,-5.93],[-4.63,-5.87],[-2.66,-7.93]],
  [[-4.58,-5.55],[-2.6,-3.6],[-4.48,-3.55],[-2.63,-5.82]],
  [[-5.63,-4.56],[-2.36,-4.23],[5.39,-2.87]],
  [[-2.28,-8.47],[-1.3,-6.31],[-.18,-4.85],[1.12,-4.09],[2.4,-3.77],[5.31,-3.16]],
  [[-1.27,-6.18],[-1.21,-4.15]],
  [[.97,-4.12],[1.02,-3.62]],
  [[-5.28,-1.76],[.03,-2.05],[4.3,-1.84]]
];
const nib=[];
let last,inkTime=0;
for(const stroke of span){
  for(let i=0;i<stroke.length;i++){
    const point=stroke[i];
    if(last){
      // Time the pencil by projected distance, including the arch it
      // traces above the paper on the way to the next stroke.
      const du=point[0]-last[0],dv=point[1]-last[1];
      const length=Math.hypot(.84*du+.367*dv,-.166*du+.92*dv,i?0:3.15);
      const end=inkTime+.036+.066*length;
      nib.push({start:inkTime,end,draw:i>0,a:last,b:point});
      inkTime=end;
    }
    last=point;
  }
}
function trace(u){
  const v=u*inkTime;
  const line=nib.find(({end})=>end>=v)||nib[nib.length-1];
  const k=cue(v,line.start,line.end);
  return {u:mix(line.a[0],line.b[0],k),v:mix(line.a[1],line.b[1],k),lift:line.draw?0:1.25*Math.sin(k*Math.PI),time:v};
}

function rest(t){
  for(const [a,b] of [[3.27,4.25],[7.02,8.56],[12.45,13.52],[17.56,18.0],[20.04,leave]]){
    if(t>=a&&t<b)return b-t;
  }
  return 0;
}

function crossing(t){
  const v=t<arrive?t-arrive:t<=leave?0:t-leave;
  const d=Math.abs(v);
  const s=Math.sign(v)*speed*(d<ramp?d*d/(2*ramp):d-ramp/2);
  const phase=base+s/stride;
  const still=pulse(t,arrive-.54,arrive+.48,leave,leave+.61);
  const pose=walk(phase,stride,data=>{
    data.yaw*=1-still;
    data.hip=mix(data.hip,-41.58,still);
    if(t>arrive-start&&t<=leave){
      const k=cue(t,arrive-start,arrive+.4),foot=data.ankles[1];
      foot.x=mix(foot.x,-6.35-s,k);
      foot.y=mix(foot.y,-3,k)-2.76*Math.sin(Math.PI*k);
      foot.angle*=1-k;
    }else if(t>leave&&t<leave+finish){
      const k=(t-leave)/finish,u=ease(k),angle=.57*Math.sin(Math.PI*u)-.16*u;
      data.ankles[1]={
        x:mix(-6.35,step(0,stride).x+(.5-base)*stride,ease(k**1.42))-s,
        y:-3*Math.cos(angle)-(angle>0?6.1:-2.3)*Math.sin(angle)-2.72*Math.sin(Math.PI*u),
        angle
      };
    }
  });
  return {pose,still,phase,x:mark-s*scale};
}

// A rigid hinged book. Horizontal coordinates are measured from the gutter.
function edge(open){
  const a=Math.PI*(1-open);
  return {x:-.84*Math.cos(a)-.44*Math.sin(a),y:-.166*Math.cos(a)+.72*Math.sin(a)};
}
function onPage(book,u,v){
  const side=u>0?edge(book.open):edge(1);
  const x=u*side.x-.367*v,y=u*side.y+.92*v;
  return {x:book.x+x*Math.cos(book.roll)-y*Math.sin(book.roll),y:book.y+x*Math.sin(book.roll)+y*Math.cos(book.roll)};
}

export function study(t){
  const {pose,phase,x,still}=crossing(t);
  const {hip}=pose;
  const wave=Math.cos(tau*phase)*(1-still);
  const raise=pulse(t,4.25,5.75,18.82,20.04);
  const open=pulse(t,5.36,6.09,18.34,19.11);
  const down=pulse(t,4.4,5.45,6.14,6.87)+pulse(t,8.56,9.19,11.94,12.45)+pulse(t,13.52,14.03,16.99,17.56)+pulse(t,18.34,18.88,19.6,20.04);
  const back=pulse(t,2.13,3.27,19.28,20.04);
  const lean=.035+.065*down+.02*raise;
  const book={
    x:mix(1+3.5*wave,17.8,raise)+2.3*Math.sin(raise*Math.PI),
    y:hip+mix(.82,-8.96,raise),
    roll:mix(.89+.09*wave,-.044,raise),
    open
  };
  const page=onPage(book,-1.82,-.19);
  const support={x:page.x-2.26,y:page.y+1.86};
  const near={x:1.3+.98*wave+3.81*back+21*Math.sin(lean),y:hip-21.05+.35*back};
  const far={x:1.7-1.19*wave-3.34*back+21*Math.sin(lean),y:hip-21.1-1.37*back};
  const seam=nib.find(line=>line.a===span[4][3]).start/inkTime;
  const progress=seam*Math.max(0,Math.min(1,(t-9.19)/2.2))+(1-seam)*Math.max(0,Math.min(1,(t-14.03)/2.1));
  const mark=trace(progress);
  const paper=onPage(book,mark.u,mark.v);
  const drafting=pulse(t,8.56,9.19,11.39,11.94)+pulse(t,13.52,14.03,16.13,16.91);
  const measure=pulse(t,6.09,7.02,8.56,9.19);
  const steady=pulse(t,4.25,5.4,19.07,20.04);
  const lower=pulse(t,16.13,16.91,18,18.34);
  const aim={
    x:mix(8-3.7*wave,15+11.6*measure-5.1*lower,steady),
    y:hip+mix(.54,-12.7-15.8*measure+8.9*lower,steady)
  };
  const turn=pulse(t,4.45,4.98,6.09,6.86)+pulse(t,18,18.34,19.27,19.97);
  const corner=onPage(book,6.07,-4.28);
  const point={
    x:mix(mix(aim.x,paper.x,drafting),corner.x+1.38,turn),
    y:mix(mix(aim.y,paper.y-mark.lift,drafting),corner.y+.43,turn)
  };
  // Keep the pencil at his far hip until the closed book clears it.
  // Reach around the edge before opening the cover, then reverse this
  // order on the way down. Both depth passes agree at the handover.
  const reach=cue(book.x,9.31,16.22);
  point.x=mix(8-3.7*wave,point.x,reach);
  point.y=mix(hip+.54,point.y,reach);
  const angle=mix(2.23-.62*measure,2.48,drafting);
  const wrist={x:point.x-5.24,y:point.y+.8};
  const arms=[[near,support],[far,wrist]].map(([seam,wrist])=>({
    seam,wrist,elbow:joint(seam,wrist,13.8,13.1,-1)
  }));
  return {pose,phase,x,still,arms,book,point,angle,page,mark,back,lean,
    gaze:down*.55-.15*back-.085*measure};
}

export const engineer={name:'engineer',place:'bridge',top:1208,height:565,
  duration:leave+(mark+183)/(speed*scale)+ramp/2,draw,rest};

// A cut around the leaves keeps the shoes on the promenade behind them.
let leaves;
function hedge(c){
  if(!leaves)leaves=new Path2D('M0 1780H887V1774H619Q601 1732 557 1737L585 1725L579 1721L601 1711L585 1704L567 1711L562 1705L568 1692Q551 1691 544 1707L541 1682L526 1690L521 1701Q498 1710 486 1720L505 1691L523 1688L513 1681L531 1673L520 1662L507 1672Q498 1685 479 1697L485 1675L480 1663L491 1643L480 1640L464 1656L453 1673L451 1647L434 1651L426 1631L442 1622L429 1609L414 1615L416 1606L400 1611L386 1598L382 1616L377 1611L371 1626L359 1610L345 1611L330 1597L318 1602L306 1618L298 1608L285 1620L285 1605Q271 1604 255 1611L266 1594L284 1584L296 1588L305 1577L293 1561L279 1560L270 1576L233 1601L250 1584Q241 1578 225 1589L216 1570L236 1557L220 1545L203 1551L190 1530L176 1540L170 1557L157 1551L150 1565L135 1555L130 1573L111 1533L100 1528L88 1541Q100 1517 117 1502Q94 1496 74 1539Q69 1496 51 1462Q40 1441 45 1412Q16 1434 9 1489L0 1474Z');
  c.globalCompositeOperation='destination-out';c.fillStyle='#000';c.fill(leaves);
}
function leg(c,p,{socket,knee,ankle},near,planted){
  const tone=near?p.cloth:p.shade;
  if(!planted)at(c,ankle.x,ankle.y,ankle.angle,()=>{
    engrave(c,'M-2.63-1.62Q-2.39-2.58-1.77-1.89Q-1-1.37-.11-1.6Q1.32-2.03 1.8-1.72L2.42-1.37Q4.02.2 6.54.32Q7.38.32 7.29 1.31L6.11 2.83Q4.29 3.18 2.13 2.86L.79 2.43L.18 2.84L-2.23 2.9L-2.93 1.75Z',p.paper,.284,[
      [7,.192,[-2.77,-.63,-1.98,-.9,-1.57,-2],[-2.82,1.45,-.61,1.38,.42,-.96]],
      [6,.128,[1.59,.94,1.86,.29,2.23,-.62],[4.75,1.79,5.18,.84,6.21,.3]]
    ],p.line);
    cut(c,'M-2.75 1.19Q-1.19.71.39 1.11Q4.07 1.72 7.18 1.18M-2.48 1.83Q.48 1.65 1.65 2.09Q3.96 2.57 6.79 2.03M-.71-1.16L-1.21.74M1.82-1.24L1.19-.41M2.52-.94L1.86-.18M3.36-.69L2.55.06M4.24-.21L3.39.43M5.72.3L5.83 1.26',.169);
  });
  if(!planted)link(c,knee,ankle,()=>{
    c.scale(1,Math.hypot(knee.x-ankle.x,knee.y-ankle.y)/19.6);
    engrave(c,'M-3.52-.82C-3.72.63-3.43 1.03-3.63 1.94Q-4.27 3.26-3.86 4.88C-4.22 7.87-3.04 12.96-3.29 14.38Q-3.68 15.3-3.01 16.37Q-3.6 17.32-2.99 18.41Q-1.01 19.1 1.82 18.47L3 18.06Q3.4 16.56 2.94 15.78L3.19 14.01Q3.02 12.12 3.48 8.54Q4.24 4.1 3.43 2.81L3.47-.25Z',tone,.282,[
      [36,.191,[-3.9,2.04,-1.82,.76,.41,-1.6],[-3.25,18.03,-1.42,18.15,.31,15.4]],
      [17,.146,[-4.43,3.4,-1.06,4.6,.39,4.24],[-3.81,11.53,-1.72,13.36,1.58,12.63]],
      [19,.144,[4.06,3.86,2.85,2.13,1.63,2.9],[3.26,14.06,2.63,14,2.55,12.57]],
      [11,.163,[-3.21,13.13,-2.23,14.36,1.27,14.47],[-2.59,17.98,-1.07,18.55,1.33,18.01]]
    ],p.line);
    cut(c,'M-3.49 1.23Q-1.04 1.83 .98 1.08M-3.62 2.51Q-1 1.71 1.98 3.36M-3.02 3.68Q-.89 2.95 1.25 3.94M3.35 3.13L1.96 3.67M-3.12 4.6Q-3.63 9.26-2.54 13.16M-2.77 6.05Q-2.94 9.31-2.16 11.29M2.18 5.21L1.19 12.11M2.65 9.98L2.02 13.01M-3.08 14.93Q-2.31 13.73 .98 14.24M2.89 14.89Q1.04 15.21.2 16.06M-3.08 15.95L-.25 16.94M-2.71 17.31Q.21 18.22 2.74 16.67',.177);
  });
  link(c,socket,knee,()=>{
    c.scale(1,Math.hypot(knee.x-socket.x,knee.y-socket.y)/19.9);
    engrave(c,'M-4.17-1.29Q-5.21.79-4.67 4.67Q-4.91 6.17-4.42 7.64L-4.36 11.31C-4.05 14.03-4.29 14.5-3.63 15.5Q-4.41 16.95-3.95 17.57Q-4.09 18.89-3.56 19.96Q-2.48 20.8-.44 20.38Q.52 19.87 2.92 20.93C3.93 20.33 4.16 18.73 3.97 17.6L3.88 16.62Q4.36 16.02 4.01 14.83Q4.76 10.59 4.45 8.35L4.69 5.32Q5.12.36 4.32-1.08Z',tone,.304,[
      [41,.202,[-4.73,2.5,-2.35,2.45,1.36,-.57],[-4.21,20.09,-2.66,19.62,1.82,15.33]],
      [25,.164,[-5.26,1.22,-2.86,1.16,2.13,3.81],[-4.62,11.46,-2,14.56,.73,14.23]],
      [17,.154,[4.24,3.82,2.12,4.28,1.01,3.45],[4.5,12.52,2.95,11.71,2.46,10.67]],
      [8,.172,[-3.93,16.08,-1.71,15,2.39,16],[-3.91,19.67,-1.29,17.38,1.59,18.41]]
    ],p.line);
    cut(c,'M-4.01 2Q-3.85 8.71-3.28 12.94M-3.49 2.39Q-3.32 8.3-2.78 12.12M4.33 5.89L3.08 13.31M2.92 9.45L2.2 13.37M-4.11 12.17L-1.97 11.76M-3.53 14.88Q-1.61 13.59 1.36 14.47M-3.64 15.59Q-2.36 16.15.13 15.9M4.03 15.36Q2.64 15.99 1.48 15.35M3.85 16.7Q1.87 17.11.03 16.67M-3.41 17.42Q-2.01 16.83.16 17.64M-2.83 18.97Q-.96 18.03 1.05 18.35M2.83 17.74L1.65 19.16M-1.56 19.46L.56 19.88',.189);
  });
}

function cotton(c,p,{pose,lean,back,phase}){
  at(c,0,pose.hip,lean,()=>{
    c.scale(1+.245*back,1);
    engrave(c,'M-3.12-24.87C-6.55-24.13-8.18-22-8.03-18.01C-7.96-13.03-6.25-10.18-6.71-7.95C-7.51-6.19-7.43-5.01-7.04-4.3Q-7.72-2.93-6.89-2.37Q-7.59-1.8-7.29-.69L-7.72.68Q-8.07 1.17-7.42 1.95C-3.61 3.68 2.89 3.42 6.36 2.11Q7.44 1.78 6.87.74L6.31-.01Q6.96-.8 6.93-1.29Q6.16-2.99 6.85-4.37C6.91-5.82 6.35-6.61 6.19-9.12C6.32-12.38 7.81-14.96 7.41-18.35Q7.18-22.21 3.58-24.31Q.25-25.93-3.12-24.87Z',p.paper,.27,[
      [34,.168,[-8.14,-19.66,-6.71,-22.41,-1.65,-24.6],[-7.32,-5.6,-5.37,-5.92,1.22,-10.57]],
      [10,.112,[-8.71,-17.94,-6.31,-16.21,-4.28,-16.8],[-7.57,-10.19,-5.49,-9.02,-3.13,-9.68]],
      [18,.186,[-7.62,-5.21,-6.1,-5.69,-2.62,-7.91],[-8.41,1.57,-4.62,3.11,1.94,-2.2]],
      [6,.156,[-5.28,-1.08,-1.32,-.16,1.33,-1.24],[-6.45,1.17,-2.3,2.79,4.18,1.19]],
      [12,.135,[6.95,-10.95,4.81,-11.24,2.29,-13.03],[6.85,-4.21,5.55,-5.03,4.04,-7.23]],
      [15,.122,[7.06,-16.83,6.27,-16,4.51,-16.26],[6.38,-11.81,5.81,-11.45,4.63,-11.71]],
      [8,.117,[6.61,-5.57,4.36,-3.83,2.13,-3.21],[7.29,-2.84,5.98,-2.25,3.46,-1.32]],
      [9,.118,[1.81,-12.64,.14,-10.63,-4.86,-10.37],[3.33,-7.77,1.51,-5.37,-5.62,-5.63]],
      [8,.12,[6.91,-19.6,4.8,-17.7,.3,-16.85],[5.25,-16.36,2.84,-15.05,.44,-14.77]],
      [8,.15,[3.22,-23.62,1,-21.54,-3.14,-22.14],[4.15,-21.51,.53,-18.84,-3.43,-19.31]]
    ],p.line);
    cut(c,'M-5.78-22.7C-3.01-22.41-2.53-23.93.75-23.48M-4.24-21.63Q-2.7-22.49.82-22.39M-4.2-18.25Q-.64-20.33 3.49-19.62M-5.79-16.58Q-2.57-18.62.97-18.21M-4.08-14.82Q-2.34-14.81 .3-16.87M-7.45-13.65Q-6.67-11.41-5.32-10.11M-3.64-11.68Q-.9-13.43 1.62-13.14M-5.15-8.38Q-2.89-10.86 1.58-10.44M5.86-8.34Q4.75-8.94 2.62-11.31M-4.24-6.98Q-1.87-6.8 1.19-8.58M-6.68-5.44Q-3.37-5.36 2.17-7.12M-6.79-4.29Q-3.53-5.01-1.84-4.79M-6.5-2.7Q-4.42-3.09-1.2-2.18M-4.13-3.73Q-2.31-2.99 1.39-3.21M-7.46-.27C-3.77-1.34 1.16 3.37 6.14-1.91M-5.41-.65Q-2.72-.74-.89.29M-7.39 1.26Q-.14 3.53 6.36 1.23M4.42-.07Q5.56-.35 6.65-1.16M6.16-3.57Q5.14-2.71 4.46-3.08',.168,null,p.line);
    cut(c,'M-5.42-24Q-.98-21.89 4.82-23.64M-4.81-24.36Q-.51-22.77 4.35-24.01',.259);
  });
}

// Tight interlocking curls. Each arc is cut separately, but the whole crown
// is drawn as one plate. Ends are left open to preserve dark pockets.
let curls,lockMask;
function crown(c,p){
  if(!curls){
    const dark=new Path2D(),fine=new Path2D(),light=new Path2D();
    for(let j=0;j<10;j++){
      const n=[7,10,12,14,14,14,14,13,11,9][j];
      for(let i=0;i<n;i++){
        const angle=4.82*i+1.84*j,k=(i+.5)/n-.5;
        const x=k*n*.905-.1+.16*Math.sin(angle)+.09*Math.cos(5.83*i);
        const y=-14.95+.916*j+.157*Math.cos(angle)+((6-j)/6)*4.2*k*k;

        const r=.58+.155*Math.cos(angle+.4);
        const a=1.83+1.13*Math.sin(angle)+.33*Math.cos(1.16*j);
        dark.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));dark.arc(x,y,r,a,a+4.82);
        const b=a+.29;
        const path=(i*3+j)%4===0?light:fine;
        path.moveTo(x+r*.62*Math.cos(b),y+r*.62*Math.sin(b));
        path.arc(x,y,.62*r,b,b+3.95);
        if((i+j)%2===0){
          const b=a+.5;
          fine.moveTo(x+.25*Math.cos(b),y+.25*Math.sin(b));
          fine.arc(x,y,.25,b,b+2.39);
        }
      }
    }
    curls=[dark,fine,light];
  }
  c.save();
  for(let i=0;i<3;i++){
    c.strokeStyle=p.curl[i];
    c.lineWidth=[.131,.092,.117][i];c.stroke(curls[i]);
  }
  c.restore();
}
function portrait(c,p,{pose,lean,back,gaze},steady){
  at(c,23.7*Math.sin(lean),pose.hip-23.6,gaze,()=>{
    engrave(c,'M-2.83-7.52C-2.34-4.48-2.33-2.89-4.32-.56Q-1.88 1.01 1.63.56Q3.54.69 4.19-.22Q2.91-2.55 3.01-6.13Z',p.skin,.218,[
      [16,.173,[-3.17,-5,-.79,-6.68,.64,-6.67],[-3.78,-.18,-1.02,-.96,1.18,-2.71]],
      [9,.123,[-2.74,-5.68,-.48,-3.89,2.99,-5.21],[-2.27,-2.98,-.78,-.8,1.95,-.52]]
    ],p.ink);
    at(c,1.42-.24*back,-.33,0,()=>{
      engrave(c,'M-1.55-10.78Q1.79-13.6 4.37-11.65Q5.21-10.41 5.2-9.16Q5.75-8.8 5.23-8.26Q5.02-8 5.47-7.12L6.08-6.21Q6.37-5.54 5.46-5.52L5.39-5.13Q5.89-4.74 5.46-4.53Q5.64-4.33 5.24-3.98Q5.87-2.74 4.41-2.64Q1.12-2.68-.55-4.81Q-2.08-6.31-1.55-10.78Z',p.skin,.238,[
        [10,.135,[-.92,-6.29,.11,-8.18,3.46,-9.6],[-.22,-4.8,1.46,-5.15,2.73,-6.78]],
        [18,.126,[.06,-4.84,1.25,-3.76,1.82,-3.13],[4.62,-3.91,4.71,-3.49,5.06,-2.73]],
        [8,.119,[1.01,-4.37,2.44,-4.49,3.45,-5.14],[2.17,-2.94,4.04,-3.11,4.64,-3.68]]
      ],p.line);
      cut(c,'M3.25-8.29Q4.12-8.96 5.15-8.64M3.34-8.31L4.28-8.59M3.69-7.89Q4.21-8.21 4.99-7.94M3.88-7.91Q4.51-7.31 4.94-7.7M3.55-7.68L4.07-7.53M4.6-6.44L5.12-6.01M4.74-5.62Q5.04-5.94 5.33-5.63M4.26-4.79L5.41-4.79M4.67-4.16L5.26-4.17M3.21-5.21Q4.05-5.52 4.99-5.05M.03-6.26Q.03-5.01 1-4.48M.71-5.07L1.91-4.12M1.3-5.13L2.02-4.32M1.97-5.02L2.86-4.28M1.48-3.97Q2.53-3.13 3.19-3.28M3.29-3.12L4.68-3.01',.144);
      oval(c,4.57,-7.82,.181,.151,.079,p.ink);
      // Full crown, short at the nape, longer at the temples.
      const locks='M-4.91-7.27Q-6-7.53-5.67-8.54Q-6.63-9.19-6-10.07Q-6.63-10.75-5.83-11.55Q-6.04-12.43-5.24-12.77Q-5.72-13.72-4.57-13.82Q-4.1-14.83-3.38-14.52Q-3.1-15.54-2.11-15Q-1.69-15.92-.93-15.26Q-.35-15.96.48-15.42Q1.22-16.12 1.98-15.04Q2.96-15.52 3.43-14.38Q4.48-14.68 4.71-13.56Q5.67-13.63 5.42-12.38Q6.52-11.54 5.58-10.96Q5.98-10.01 4.88-9.82Q4.28-9.11 3.25-9.9Q2.48-8.68 1.39-9.52Q.92-8.58.51-8.92L.62-6.19Q-.02-6.12-.32-6.63L-1.58-7.37Q-1.82-5.24-3.01-5.69Q-3.46-4.96-4.09-5.89Q-5.14-5.81-4.91-7.27Z';
      if(!steady)engrave(c,locks,p.hair,.28,[
        [24,.177,[-6.66,-7.46,-5.21,-11.95,-3.57,-13.25],[2.86,-6.72,4.72,-10.12,5.13,-12.64]],
        [9,.158,[-4.86,-8.73,-4.21,-10.62,3.01,-13.66],[-5.32,-5.47,-3.34,-6.55,.35,-7.81]]
      ],p.line);
      if(!lockMask)lockMask=new Path2D(locks);
      if(!steady){c.save();c.clip(lockMask);crown(c,p);c.restore();}
      at(c,.66+1.65*back,-6.84,-.095,()=>{
        cut(c,'M.28 1.1Q.08 1.7-.48 1.38Q-.92 1.08-1.42-.23Q-2.09-2.06-.68-1.96Q.18-1.91.32-.62L.17.48Z',.216,p.skin);
        cut(c,'M-1.22-.97Q-.87-1.84-.33-1.25L-.24-.67Q-.87-.5-.65.22L-.24.68M-1.23-.27L-.84.18M-.76.92L-.36.96M-1.13-.51L-.71-.81',.137);
      });
    });
    cut(c,'M-3.54-.2Q.67-1.61 4.23-.36M-2.26-.75Q-1.33-2.39.04-3.47M-1.42-.93L-.32-2.44',.16);
  });
}

function arm(c,p,{seam,elbow,wrist},near){
  const skin=near?p.skin:p.cloth;
  link(c,elbow,wrist,()=>{
    engrave(c,'M-2.26-.41Q-2.71.45-2.69 2.76Q-2.92 4.72-2.37 6.35C-2.06 7.93-1.81 10.11-1.42 12.12L-1.56 13.31Q-.32 14.25 1.47 13.37L1.63 12.17Q2.14 8.79 2.48 7.01Q3.47 2.8 2.32-.23Q1-1.19-2.26-.41Z',skin,.246,[
      [26,.178,[-2.71,.96,-1.3,1.03,1.02,-.23],[-1.82,13.37,-.17,13.03,.55,10.96]],
      [12,.128,[-3.45,1.36,-2.26,3.76,1.37,4.44],[-2.71,6.74,-1.25,8.06,-.09,8.26]],
      [12,.132,[2.76,1.02,1.71,.12,.31,.24],[2.29,7.33,.91,7.05,.78,5.28]]
    ],p.line);
    cut(c,'M-2.05 1.05Q-.89 1.7-.47 4.37M-2.24 3.23Q-1.18 4.11-.71 5.96M-1.66 6.31Q-1.24 9.28-.77 9.71M1.4 1.06Q2 5.93 1.15 7.78M1.11 9.29Q.77 10.9 1.29 12.29M-1.41 11.85Q-.22 12.18 .85 11.85M-.36 9.3L-.06 11.54',.147,null,p.line);
    if(near){
      cut(c,'M-1.91 10.12Q.1 10.77 1.92 10.14L1.79 11.67Q-.3 12.21-1.91 11.62Z',.199,p.hair);
      cut(c,'M-1.53 10.69Q.05 11.03 1.44 10.67M.87 10.4V11.78M-1.08 10.31V11.71',.128,null,p.stitch);
    }
  });
  link(c,seam,elbow,()=>{
    engrave(c,'M-3.38 3.49Q-3.85 6.27-3.18 8.08C-2.99 10.53-2.61 11.9-2.45 13.15Q-2.13 15.48-.26 15.82Q1.5 15.67 2.08 14.24Q2.45 11.95 3.26 9.64Q4.06 7.34 3.43 4.01Z',skin,.258,[
      [24,.182,[-3.97,5.94,-1.49,4.27,1.1,3.95],[-2.38,15.26,-1.18,14.82,-.2,13.39]],
      [14,.156,[-3.39,7.46,-2.49,9.95,-1.22,10.01],[-2.59,13.56,-2.19,14.07,-.63,15.98]],
      [12,.142,[4.16,5.82,1.85,4.62,.01,5.86],[2.46,11.65,.53,10.98,.95,8.8]],
      [7,.147,[-1.99,13.2,-.47,14.35,1.77,13.55],[-1.37,15.51,-.13,16,1.36,15.16]]
    ],p.line);
    cut(c,'M-3 6.3Q-1.79 8.5-2.13 9.91M-2.63 8.61Q-1.8 11.41-1.7 12.08M2.31 6.84C1.71 8.22 1.9 10.37.65 11.61M.57 7.61Q.48 9.88-.45 10.37M-2.21 13.48Q-1.54 12.81-.46 13.58M-1.43 13.08Q-.72 12.72.03 13.19M.06 14.49L.78 14.1',.156,null,p.line);
    engrave(c,'M-4.55 1.28C-4.56-1.99-2.57-3.57-.2-3.91Q3.47-4.36 4.14-.78Q4.44.28 4.28 1.08Q4.34 2.46 4.15 3.17L4.51 5.38Q2.71 6.63-.38 6.27Q-3.11 5.76-4.37 6.23L-4.57 4.74Q-4.12 3.8-4.55 1.28Z',p.paper,.262,[
      [18,.177,[-4.64,-.67,-3.8,-3.53,.68,-4.19],[-4.82,5.73,-2.87,5.47,.56,1.48]],
      [10,.124,[-4.91,-.28,-2.88,1.84,-1.73,1.61],[-4.84,3.36,-3.29,4.88,-1.5,4.61]],
      [7,.118,[3.98,.23,3,-2.49,1.35,-3.36],[4.72,4.42,3.61,3.15,2.62,2.93]]
    ],p.line);
    cut(c,'M-4.35 4.99C-2.46 4.27.7 6.02 4.36 4.56M-4.18 5.46Q-1.89 5.04-.16 5.81M-4.19 1.75Q-2.87.48-1.53.39M-3.43-.18Q-1.67-2.78.94-2.62M-1.67-2.98Q1.65-3.59 2.58-1.06M1.93-.31Q3.12.79 3.35 2.16M-2.66 3.27L-.44 2M-2.58 3.99L-.99 3.63M2.54 3.47L3.65 4',.15,null,p.line);
  });
}

function book(c,p,{book,mark}){
  at(c,book.x,book.y,book.roll,()=>{
    function page(open,right){
      const e=edge(open),det=e.x*.92+e.y*.367;
      if(Math.abs(det)<.018)return;
      c.save();
      c.transform(e.x,e.y,-.367,.92,0,0);
      if(!right)c.scale(-1,1);
      cut(c,'M-.1-10.67L6.81-10.44Q7-10.4 7-10.13V-.11Q7 .68 6.35.65L-.04.44Z',.24,p.trim);
      cut(c,'M0-10.31L6.49-10.1L6.54-.27Q6.5.39 5.91.23L0 .06',.196,p.paper);
      cut(c,'M.01-10Q2.32-10.5 6.36-9.82V-.36Q2.6-.98.01-.46Z',.159,p.leaf);
      cut(c,'M.14-9.91L.42-.77M.48-9.84L.61-5.43M6.15-.23Q4.16-.57 2.19-.35M6.6-9.88V-.16',.116,null,p.line);
      if(right&&det>0){
        cut(c,'M0-10.62L6.7-10.35Q7-10.3 6.98-9.76L6.91.1Q6.9.65 6.22.6L0 .32Z',.23,p.shade);
        cut(c,'M.5-9.88L6.39-9.78V-.16L.53-.43ZM1-9.71V-.43M5.31-10.42V.52M5.76-10.39V.5M2.27-5.32L2.97-6.22L3.87-5.26L3.1-4.67Z',.156);
      }
      c.restore();
    }
    page(1,false);
    function sketch(right){
      if(!mark.time)return;
      const e=edge(right?book.open:1);
      if(right&&e.x*.92+e.y*.367>-.04)return;
      c.save();c.transform(e.x,e.y,-.367,.92,0,0);
      c.beginPath();c.rect(right?0:-6.1,-10.05,6.1,9.7);c.clip();
      c.beginPath();
      for(const stroke of nib){
        const {a,b,start,end,draw}=stroke;
        if(start>=mark.time)break;
        if(!draw)continue;
        const k=cue(mark.time,start,end);
        c.moveTo(...a);c.lineTo(mix(a[0],b[0],k),mix(a[1],b[1],k));
      }
      c.lineWidth=.18;c.strokeStyle=p.graphite;c.stroke();c.restore();
    }
    sketch(false);page(book.open,true);sketch(true);
    cut(c,'M-.02 .26Q1.03 1.21 1.55 1.27L1.44 1.02Q.73.53.47.17Z',.137,p.trim);
  });
}

function pencil(c,p,{point,angle}){
  const endX=point.x+1.77*(Math.cos(2.48)-Math.cos(angle)),endY=point.y+1.77*(Math.sin(angle)-Math.sin(2.48));
  at(c,endX,endY,-angle,()=>{
    cut(c,'M0 0L1.31-.29L7.26-.29L7.3.27H1.32Z',.155,p.trim);
    cut(c,'M.49 0H0M1.37-.2L1.28.21M1.44-.06L7.16-.07M6.54-.27V.25M6.81-.26V.26',.117,null,p.graphite);
  });
  // Right index finger rests above the nib, thumb just underneath.
  at(c,point.x,point.y,0,()=>{
    engrave(c,'M-6.18-.21Q-5.57-.49-5.41-1.14Q-5.19-2.31-4.63-2.51C-3.82-3.03-2.73-2.63-1.61-1.34Q-1.29-.97-1.88-.76Q-2.17-.5-2.79-1.08L-3.32-1.35Q-3.28-.79-2.62-.45L-1.58-.79Q-.85-1.11-.56-.67Q-.29-.19-.91.11L-1.57.51Q-2.15 1.53-2.71 1.31Q-3.53 1.96-4.69 1.54L-5.73 2.02Q-6.38 1.24-6.18-.21Z',p.skin,.213,[
      [9,.122,[-5.44,-1.07,-4.65,-.88,-3.48,-2.33],[-4.84,1.66,-3.82,.99,-3.26,.03]]
    ],p.line);
    cut(c,'M-4.42-2.08L-3.32-1.35M-4.93-1.17Q-4.12-.85-3.42-.31M-4.26-.51L-3.67-.01M-2.75-.42L-2.17.02M-1.25-.52L-.96-.27M-2.15-1.1L-1.79-1.3M-4.43 1.15Q-3.29 1.5-2.95.6M-3.02.16Q-2.37.48-1.57.38M-3.13.94Q-2.62.63-2.01.84M-3.04-2.23L-3.39-1.91',.143);
  });
}
function thumb(c,p,{page}){
  at(c,page.x,page.y,0,()=>{
    engrave(c,'M-2.87 3Q-3.6 1.97-3.27.64Q-2.32.88-1.7.42Q-.14-.17.94-1.23Q1.72-1.61 1.84-1.13Q1.85-.47.58.26Q1.42.88.85 1.38Q.71 1.87.14 1.99Q-.57 2.91-1.48 2.62Q-2.1 2.54-2.87 3Z',p.skin,.206,[
      [7,.129,[-2.74,1.14,-1.81,.67,-1.17,.19],[-2.19,3.3,-1.1,2.32,.44,1.56]]
    ],p.ink);
    cut(c,'M.53.32L-.24.61M.73 1.28L.09 1.51M1.19-1.16L1.5-.85M-.43.49L-.18 1.06M-.87 1.85L-.26 2.09M.28 1.83L-.3 1.87',.135);
  });
}

const tones=[
  {...copper(false),paper:'#473421',cloth:'#342a21',skin:'#553a25',hair:'#281909',curl:['#b98b52','#8d6338','#f4d39b'],line:'#c9a172',leaf:'#d6b786',graphite:'#46321d'},
  {...copper(true),paper:'#fffbf3',cloth:'#d8c0a4',shade:'#bb9c78',skin:'#f0d4b7',hair:'#76482d',curl:['#3f2818','#b18860','#dcab7b'],leaf:'#fffcf2',graphite:'#5b3921'}
];
function bookVisible(book){return book.x>10.26;}

// At the railing the shoes and shins stay planted. During the two
// drawing passages the waist and crown also hold still. Save those
// finished strips at device resolution, after the foliage has been cut.
const proofs=new WeakMap();
const strips=[[1552,221],[1492,60],[1250,88]];
function impression(c,t,day){
  if(t<3.27||t>leave){proofs.delete(c);return;}
  const m=c.getTransform(),k=m.a;
  if(!Number.isInteger(k)||k<1||k>3||m.b||m.c||m.d!==k||m.e||m.f||
     c.canvas.width!==887*k||c.canvas.height!==engineer.height*k)return;
  let sheet=proofs.get(c);
  if(!sheet){
    if(typeof document==='undefined')return;
    const ink=document.createElement('canvas').getContext('2d',c.getContextAttributes?.());
    if(!ink)return;
    sheet={ink};proofs.set(c,sheet);
  }
  if(sheet.day!==day||sheet.k!==k){
    sheet.ink.canvas.width=176*k;sheet.ink.canvas.height=369*k;
    sheet.day=day;sheet.k=k;sheet.count=0;
  }
  return sheet;
}
function transfer(c,sheet,count){
  const {ink,k}=sheet,x=432*k,w=176*k;
  c.save();c.resetTransform();
  for(let i=0,row=0;i<count;i++){
    const [top,height]=strips[i],y=(top-engineer.top)*k,h=height*k;
    if(i<sheet.count){
      c.clearRect(x,y,w,h);
      c.drawImage(ink.canvas,0,row,w,h,x,y,w,h);
    }else ink.drawImage(c.canvas,x,y,w,h,0,row,w,h);
    row+=h;
  }
  sheet.count=Math.max(sheet.count,count);
  c.restore();
}

function draw(c,t,day){
  const sheet=impression(c,t,day);
  const writing=t>=9.19&&t<=11.94||t>=14.03&&t<=16.99;
  const planted=sheet?.count>0,steady=writing&&sheet?.count===3;
  const p=tones[+day],data=study(t);
  frame(c,engineer,day);c.strokeStyle=p.ink;
  c.save();
  c.translate(data.x,ground);c.scale(-scale,scale);
  const {pose,arms}=data;
  if(!planted)cut(c,'M-11 .57Q-3-.09 13 .33M-8 1.03L9 1.19M-5 1.6L4 1.5',.28,null,'#54321d');
  const surface=bookVisible(data.book);
  if(!steady)leg(c,p,pose.legs[1],false,planted);
  if(surface)book(c,p,data);
  arm(c,p,arms[1],false);
  pencil(c,p,data);
  if(!steady)leg(c,p,pose.legs[0],true,planted);
  cotton(c,p,data);
  portrait(c,p,data,steady);
  at(c,0,pose.hip,data.lean,()=>{
    cut(c,'M-4.93-24.56Q.3-24.86 4.3-24.46L4.23-23.68Q-.13-23.85-4.34-23.89Z',.195,p.paper);
    cut(c,'M-3.86-24.24L-.52-24.33M-2.74-24.52L-2.3-24.09M-1.89-24.49L-1.47-24.04',.11,null,p.line);
  });
  if(!surface)book(c,p,data);
  arm(c,p,arms[0],true);
  thumb(c,p,data);
  c.restore();
  if(data.x<747)hedge(c);
  c.restore();
  if(sheet)transfer(c,sheet,writing?3:1);
}
