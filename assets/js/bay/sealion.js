import {at,cut,oval,frame,ease,tau} from './nib.js';
import {engrave} from './copper.js';

const cue=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>cue(t,a,b)*cue(t,d,c);
const mix=(a,b,k)=>a+(b-a)*k;
const sea=[
  {ink:'#ebcd9d',line:'#ae865e',skin:'#3c2d23',dark:'#211a16',pad:'#725135',eye:'#130f0d',shine:'#ffedbf',wave:'#d5b07b',shade:'#181411'},
  {ink:'#57361f',line:'#815634',skin:'#c6a47e',dark:'#956641',pad:'#ecd3ad',eye:'#29170e',shine:'#fff4db',wave:'#94623d',shade:'#825b3f'}
];

// Position, height of the eye line and pitch. The younger animal surfaces
// in a nearer patch of water. Heights are local to each animal.
const wakes=[
  [[0,186,-47,-.57],[.48,209,-36,-.65],[1.17,251,6,-.26],
   [2.74,327,10,-.16],[3.41,363,15,-.25],[4.53,401,54,-.61],
   [5.08,423,62,-.49],[5.93,452,59,-.19],[6.98,478,51,.065],
   [7.85,478,52,.078],[8.53,464,57,-.245],[9.75,477,52,.033],
   [10.55,493,45,.25],[11.59,503,32,.33],[12.08,516,41,-.15],
   [12.71,556,19,.36],[13.38,622,-37,.95],[14.2,671,-72,1.16]],
  [[0,677,-49,-.28],[2.63,616,-46,-.62],[3.4,589,3,-.23],
   [4.82,563,15,-.16],[5.85,551,39,-.27],[6.95,541,62,-.33],
   [7.87,541,62,-.29],[8.64,562,59,-.49],[9.13,564,40,-.215],
   [9.65,550,18,.18],[10.2,489,-36,1.01],[11,432,-73,1.23]]
];

function along(keys,t,index){
  const i=keys.findIndex(row=>row[0]>t);
  if(i===-1)return keys[keys.length-1][index];
  if(i===0)return keys[0][index];
  const a=keys[i-1],b=keys[i];
  const dt=b[0]-a[0],k=(t-a[0])/dt;
  function tangent(n){
    if(!keys[n-1]||!keys[n+1])return 0;
    const lo=keys[n-1],mid=keys[n],hi=keys[n+1];
    const v0=(mid[index]-lo[index])/(mid[0]-lo[0]);
    const v1=(hi[index]-mid[index])/(hi[0]-mid[0]);
    return v0*v1>0?2*v0*v1/(v0+v1):0;
  }
  return mix(a[index],b[index],ease(k))+
    dt*k*(1-k)*((1-k)*tangent(i-1)-k*tangent(i));
}

export function surface(t,young){
  const index=+young,route=wakes[index],s=young?.829:1.047,dir=young?-1:1;
  const meet=pulse(t,5.94,6.96,7.90,8.69);
  const pitch=along(route,t,3)+.026*Math.sin(3.37*t+index)+.011*Math.cos(7.23*t+index);
  const floor=(young?1458:1449)+1.54*Math.sin(2.92*t+index)+.84*Math.cos(5.31*t+index);
  // A round nose is tangent to a common vertical at contact. Solve back
  // from both nose tips so the muzzles cannot pass through one another.
  const dx=30*Math.cos(pitch)+2.8*Math.sin(pitch)+3.1;
  const dy=30*Math.sin(pitch)-2.8*Math.cos(pitch);
  const x=mix(along(route,t,1),514+1.92*Math.sin(t*2.75)-dir*s*dx,meet);
  const bob=1.28*Math.sin(2.82*t+index)+.91*Math.cos(5.31*t+index);
  const y=mix(floor-s*(along(route,t,2)+bob),1396+.91*Math.cos(3.29*t)-s*dy,meet);
  const height=(floor-y)/s;
  const dive=young?9.65:12.78;
  const arch=pulse(t,dive-.21,dive+.32,dive+.47,dive+1.47);
  const rise=cue(height,7,60);
  const blink=young?pulse(t,5.57,5.68,5.73,5.94)+pulse(t,7.37,7.47,7.59,7.73):
    pulse(t,3.23,3.32,3.38,3.51)+pulse(t,7.09,7.24,7.31,7.5)+pulse(t,10.78,10.9,10.96,11.11);
  return {x,y,floor,dir,s,height,pitch,rise,arch,dive,meet,blink,young,
    contact:[x+dir*s*dx,y+s*dy]};
}

const origin=a=>a.x-a.s*a.dir*mix((38-15*a.rise+7*a.meet)*cue(a.height,-17,10),68,a.arch);
const depth=a=>Math.max(0,a.height+18,a.arch*23);

// Give each disturbance its own point of origin. Once the animal has
// moved on, its wake stays behind to spread across the water.
function wakesOf(young){
  const list=[];
  for(let t=young?2.68:.31;t<(young?10.79:13.98);t+=.53){
    const a=surface(t,young);
    list.push({x:origin(a),y:a.floor,t});
  }
  return list;
}
const wakesBehind=[wakesOf(false),wakesOf(true)];
function ripples(c,p,t,a){
  const {s,dir,floor,young,dive}=a;
  if(t<=(young?2.65:.28)||t>=dive+3.43)return;
  c.save();c.strokeStyle=p.wave;
  for(const ring of wakesBehind[+young]){
    const age=(t-ring.t)/2.24;
    if(age<=0||age>=1)continue;
    const rx=s*(23+107*age),ry=rx*.126;
    c.globalAlpha=cue(age,0,.13)*cue(age,1,.15)*.79;
    c.beginPath();
    for(let j=0;j<9;j++){
      const theta=j*tau/9+.046*Math.sin(ring.t*9+j*11+t*1.6);
      const v=(j%2?.27:.48)+.14*Math.cos(j*9.7+t*1.38);
      const x=ring.x,y=ring.y+.52*Math.sin(t*4.14+j*.33);
      c.moveTo(x+rx*Math.cos(theta),y+ry*Math.sin(theta));
      c.ellipse(x,y,rx,ry,0,theta,theta+v);
    }
    c.lineWidth=.79-.34*age;c.stroke();
  }
  c.restore();
  // Break the reflection into short facets so the water remains legible.
  const d=depth(a);
  if(!d)return;
  at(c,origin(a),floor,0,()=>{
    c.scale(s*dir,s);
    const k=cue(d,0,18);
    c.globalAlpha=.66*k;
    c.beginPath();
    for(let j=0;j<23;j++){
      const v=j/23,yy=2+v*d*.73;
      const dx=12*Math.sin(j*6.71+t*1.28)+v*31;
      const len=(29+11*Math.sin(39.1*j)+9*Math.sin(j*14.7+t))*(1-.55*v);
      c.moveTo(dx-len,yy);
      c.quadraticCurveTo(dx+1.2,yy+3.5,dx+len,yy-.72);
      c.quadraticCurveTo(dx,yy+1.01,dx-len,yy);
    }
    c.fillStyle=p.shade;c.fill();
    c.globalAlpha=.53*k;
    c.beginPath();
    for(let i=0;i<19;i++){
      const dx=(31+12*Math.sin(3.45*t+i*7))*(i%2?-1:1);
      const v=1+i*.05*d*.69,u=i*1.17;
      c.moveTo(dx+u,v);
      c.quadraticCurveTo(dx*.71+u,v+Math.sin(i*5+t*3),dx*.32+u,v+.83);
    }
    c.strokeStyle=p.wave;c.lineWidth=.59;c.stroke();
  });
}

function surfaceLine(c,p,t,a){
  const d=depth(a),{s,dir,floor,arch}=a;
  if(d<=0)return;
  at(c,origin(a),floor,0,()=>{
    c.scale(dir*s,s);
    const k=cue(d,0,17);
    c.globalAlpha=.85*k;
    c.beginPath();
    for(let i=0;i<24;i++){
      const x=-58+i*5+3.87*Math.sin(t*3.33+i*8.71);
      const y=.87*Math.sin(t*4.76+i*6.74)+.49*(i%4);
      const d=7.42+3.88*Math.sin(i*27.51);
      cutFur(c,[x-d,y],[x,y-1.5*Math.sin(i*.97)],[x+d,y-.21],.53);
    }
    c.fillStyle=p.wave;c.fill();
    cut(c,'M-65 .54Q-57-1-39 .08M-53 2.48L-33 1.8M32 1.18Q48 2.4 53 .55M22 3.71Q30 4.79 46 3.11M-27 5.45L-17 4.92M9 5.16L23 5.62',.67,null,p.ink);
    if(arch){
      c.globalAlpha=k*arch;
      cut(c,'M-81-1Q-67-5-55-.46L-42-2Q-39-.52-37-.92M-62 1L-51 .69M25 .12Q40-3 51-1Q58-3 67-3',.73,null,p.wave);
    }
  });
}

function droplets(young){
  const drops=[];
  // The wet whiskers leave the water first. Detach a bead at a time.
  for(const [t,x,y,r] of young?
    [[4.99,32,13,.93],[5.11,35,11,.67],[5.42,30,12,.62],[5.98,34,15,.56]]:
    [[3.45,32,13,.93],[3.57,35,11,.67],[3.82,31,12,.62],[4.09,38,10,.75],[4.57,34,14,.61]]){
    const a=surface(t,young),u=Math.cos(a.pitch),v=Math.sin(a.pitch);
    const dx=a.dir*a.s*(x*u-y*v),dy=a.s*(x*v+y*u);
    const vx=(a.x-surface(t-.05,young).x)*14;
    drops.push({t,x:a.x+dx,y:a.y+dy,vx,vy:8,floor:a.floor,r});
  }
  for(let i=0;i<14;i++){
    const t=(young?9.84:12.97)+.033*i;
    const a=surface(t,young);
    const dx=a.dir*(12-3.32*i+11.4*Math.cos(i*9.17));
    drops.push({t,x:a.x+dx,y:a.floor,vx:a.dir*(36+22*Math.sin(i*7.6)),
      vy:-94+36*Math.cos(i*5.87),floor:a.floor,r:.55+.21*Math.sin(i*4.59)});
  }
  for(const d of drops){
    d.land=(Math.sqrt(d.vy*d.vy+3960*(d.floor-d.y))-d.vy)/1980;
  }
  return drops;
}
const beads=[...droplets(false),...droplets(true)];
function spray(c,p,t){
  for(const d of beads){
    const dt=t-d.t;
    if(dt<0||dt>d.land+.28)continue;
    if(dt<=d.land){
      const x=d.x+dt*d.vx,y=d.y+dt*(d.vy+990*dt);
      oval(c,x,y,d.r,d.r*(1.11+.004*Math.abs(d.vy+1980*dt)),.51,p.wave,p.ink);
    }else{
      const k=(dt-d.land)/.28;
      c.globalAlpha=.85*(1-k);
      oval(c,d.x+d.vx*d.land,d.floor,1+8*k,.4+1.19*k,.55,null,p.wave);
      c.globalAlpha=1;
    }
  }
}

function head(c,p,t,a){
  const {blink,meet,young}=a;
  // Cranium and long, rounded muzzle. Leave the back of the neck open
  // so the short fur can continue into the moving shoulder.
  const crown=young?'M-20-9C-17-16.7-9-21.1 1.11-20.28Q11.77-19.96 15.42-14.31Q17.33-11.5 21.67-10.28':
    'M-20-9C-17-16-11-18 1-18Q9-18 13.91-14Q16.54-11.8 21.67-10.28';
  const outline=crown+' C24.78-9.15 29.98-8.74 31.12-6.82Q33.19-4.5 32.71-1.11L31.86 1.67Q31.68 5 28.79 6.41C25.8 11.1 21.52 12.53 16.08 12.72C10 13.22 6.03 11.4 .06 9.81Q-19.33 5.53-20-9Z';
  engrave(c,outline,p.skin,.03,[
    [36,.57,[-18.3,-11.7,-13.72,-18.68,-.98,-18.2],[-21.23,9.3,-10.67,11.36,-4.97,6.65]],
    [21,.39,[-22.5,-7.2,-12,-15.7,-8.1,-18.41],[-15.99,8.34,-5.67,1.22,-2.41,1.2]],
    [20,.42,[-12.6,3.63,-1,7.44,5.71,1.74],[-13.4,14.35,5.53,19.1,14.13,11.65]],
    [15,.41,[-.94,-18.18,10.25,-14.12,14.21,-9.76],[13.61,-13.81,14.41,-9.47,19.87,-8.43]],
    [9,.42,[7.24,-7.25,10.6,-7.11,13.34,-4.38],[7.36,-.3,11,1,15.35,.6]]
  ],p.ink);
  cut(c,crown+'C24.78-9.15 29.98-8.74 31.12-6.82Q33.19-4.5 32.71-1.11L31.86 1.67Q31.68 5 28.79 6.41C25.8 11.1 21.52 12.53 16.08 12.72',.82);
  cut(c,'M-12-14Q-8-16.8 .21-16.84M-10-13.11Q-4.4-15.03-.51-14.63M-12.81-10.9Q-8.18-13-4-12.74M-12.22-8Q-5.46-10.7-3.77-10.01M-16.9-4.17L-12.4-4.51M-4.15-7.8L-1-9.45M-2.39-2.61L1.11-1.46M-1.84-.59L4.03 1.07M-4 1.34Q1 4 5.29 2.32M-1 4.86Q5 6.57 8.99 2.97M-.5 7.33Q5.56 8.9 10.24 5.67M-1.2 9.11L5.65 8.84',.37,null,p.line);
  if(young)cut(c,'M-15.47-14.64C-11-18.4-4.05-19.8 1.19-19.43Q7.4-19.14 11.86-16.21M-11.99-16.22Q-5.28-18.04 2.6-18.49M-2.39-17.72Q7.71-17.74 12-14.69M-4.39-16.84Q.58-16.92 5-15.63M-3.48-15.23L1.67-14.94M-2.45-14.4L2.01-13.46',.48);
  else cut(c,'M-2.35-16.89Q6.61-16.27 11.52-12.44M-3.54-16.4Q3.98-15.51 8.01-13.12M-1.95-15.19L3.72-13.97M-2.47-14.5L1.56-13.51',.37);
  // Curved strokes crossing the shoulder below the ear.
  cut(c,'M-19.81-4.66Q-18.52 6.3-4.19 8.57M-19.12-4.81Q-17.02 6.7-6.87 7.13M-20.07-1.67Q-18.76 7.21-8.17 8.48M-19.89.31Q-18.49 8.25-6.57 9.82M-20.25 2.11Q-16.81 10.02-8.11 10.89M-19.07 5.97Q-15.61 11.95-7.44 12.53M-16.54 9.36Q-13.98 12.44-4.84 13.93M-7.33 7.73Q2.49 11.18 11.27 7.05M-8.02 8.31Q2.21 12.26 12.48 7.18M-8.54 9.03Q4.47 13.03 12.96 8.11M-9.03 9.88Q.06 13.88 12.65 9.55M-8.5 10.89Q2.91 14.38 13.87 10.37M-8.17 11.77Q1.12 15.31 11.73 11.47M-6.5 13Q1.58 15.95 8.31 13.04',.42,null,p.line);
  // Wet fur at the temple and under the chin.
  cut(c,'M-8-10Q-4.3-12.06.48-11.87M-5.34-10.64Q-.31-13.1 5.78-11.32M-5.16-9.33Q.18-11.6 3.26-11.35M-4.34-8.01L-2.91-8.96M-5.18-6.05L-2.5-7.65M-7.18-4.24L-3.71-5.51M-6.71-3.29L-3.04-4.35M-5.4-2.01L-2.95-2.38M-7.17-.97L-3.91-.78M-5.16.08L-2.41.28M-2.38 1.19Q2.08 3.97 6.93 2.18M-4.61 1.18Q1.41 5.02 5.99 3.73M-4.18 2.53Q2.61 6.05 8.22 3.56M-5.76 2.71Q1.83 6.79 6.92 4.95M-5.41 4.11Q2.61 8.77 8.08 5.61M-4.53 5.59Q4.99 9.6 10.43 6.26',.32,null,p.line);
  // Small external ear flap behind the eye.
  at(c,-10.4,-1.85,-.25,()=>{
    cut(c,'M.04.29Q-1.47.39-3-1.81Q-4.13-3.62-5.22-2.5C-5.88-.55-3.76 3.14-.67 2.01Q.36 1.63.32.83Z',.58,p.dark);
    cut(c,'M-4.24-1.72Q-2.63.81-.76 1M-3.49.4L-2.17 1.11',.41,null,p.shine);
  });
  // Brow, button eye and lower lid.
  at(c,young?6.5:5,young?-6.47:-5.44,-.06,()=>{
    cut(c,'M-6.63-2.86Q-1.93-7.35 3.47-4.51M-5.56-2.51Q-.24-6.47 4.33-3.05M-1-5.77Q2.31-6.46 6.14-3.75M-5.94 1.73Q-.55 5.33 4.54 2.01M-4.91 3.45Q.32 5.58 2.87 4.08',.42);
    const open=1-blink;
    at(c,0,.67*blink,0,()=>{
      c.scale(young?1.16:1,.06+(young?1.18:.98)*open);
      cut(c,'M-4.17.55Q-1.32-4.6 2.6-2.11Q4.32-.78 3.48 1.06Q-.32 4.76-4.17.55Z',.59,p.eye);
      oval(c,.25,-.06,2.4,2.47,.41,p.eye,p.line);
      oval(c,1.31,-1.16,.85,.75,.11,p.shine);
      oval(c,-1.01,.66,.32,.27,0,p.shine);
      cut(c,'M-2.07 1.24Q-.73 2.81 1.29 1.94',.35,null,p.line);
    });
    cut(c,'M-5.12.31Q-.65 5.44 3.67 1.64',.46);
  });
  // Soft pads, lower jaw and nose.
  engrave(c,'M8.48 3.16Q8.64-3.03 17.04-5.63Q22.43-7.04 28.93-4.09L31.47.84Q33 6.97 27.08 7.02Q23.69 6.2 20.87 5.99Q12.84 6.68 8.48 3.16Z',p.pad,.1,[
    [16,.39,[8.13,2.83,10.8,-2.4,14.08,-3.95],[20.76,6.15,24.47,4.92,25.66,1.24]],
    [7,.29,[11.12,-1.15,13.61,-3.01,18.11,-3.04],[14.02,2.9,17.77,1.43,24.29,1.23]]
  ],p.line);
  cut(c,'M6.14 4.35Q8.25 3.53 10.18 4.45Q15.09 7.36 21.32 5.95Q25.46 5.61 28.32 6.84M11.21 6.51Q18.43 9.01 22.62 7.14M14.99 9.31Q19.51 10.71 23.55 9.08M18.87 10.68L22.47 10.21M14.73-6.57Q20.32-8.83 26.55-6.83',.51);
  cut(c,'M23.95-6Q23.99-8.14 28.88-7.07Q33.12-6.1 33.1-2.8Q33.06-.54 30.35.13Q27.06-.83 23.95-6Z',.59,p.eye);
  cut(c,'M26.69-4.47Q28.81-4.81 30.84-1.63M29.9-.16L29.32 2.28M14.23-8.18L16.99-7.89',.56,null,p.line);
  cut(c,'M25.22-6.36Q28.16-6.8 30.55-5.65M31.48-4.84L31.94-4.34',.42,null,p.shine);
  cut(c,'M19.23-4.82Q22.58-5.67 25.83-4.66M19.76-3.95Q22.87-4.89 26.39-3.58M19.93-2.71Q24.18-4.33 27.97-2.51M22.25-2.46Q25.03-3.24 28.99-1.79M25.01-1.44L29.01-.73M27.52.17L28.6.47M29.82 2.31L30.57 4.74',.32,null,p.line);
  // Vibrissae give way where the noses meet.
  c.beginPath();
  for(let i=0;i<(young?12:14);i++){
    const x=14.6+((i*7)%13),y=-2.11+(i%6)*1.17;
    const length=(8.39+9.56*Math.sin(i*1.52)**2)*(1-.29*meet);
    c.moveTo(x,y);
    c.quadraticCurveTo(x+.75*length,y+Math.sin(i*3.75)*2.77,
      x+length,y+1.16+.68*i+4.4*meet+.43*Math.sin(4.7*t+i*.54));
  }
  c.strokeStyle=p.ink;c.lineWidth=.39;c.stroke();
  for(let i=0;i<8;i++)oval(c,16.52+((i*7)%10),-1.06+(i%5)*1.24,.42,.49,.12,p.dark,p.line);
}

// Both contours of the shoulder have independent control points. Sample
// the field between them for the direction of every short cut in the fur.
function cutFur(c,[x,y],[u,v],[s,t],size){
  const d=size/(Math.hypot(s-x,t-y)||1);
  const dx=d*(y-t),dy=d*(s-x);
  c.moveTo(x,y);
  c.quadraticCurveTo(u+dx,v+dy,s,t);
  c.quadraticCurveTo(u-dx,v-dy,x,y);
}
function neck(c,p,t,a){
  const {pitch,rise,height:h,meet,young}=a;
  const cs=Math.cos(pitch),sn=Math.sin(pitch);
  const rot=(x,y)=>[x*cs-y*sn,x*sn+y*cs];
  const nape=rot(-20,-9),chin=rot(16.08,12.72);
  const x=rise*(-12*meet+8*Math.sin(-pitch));
  const rear=[nape,rot(-29,5),[mix(-68,-25,rise)+x,mix(-8,h*.78,rise)],
    [mix(-121,-82,rise)+x,h+7]];
  const front=[chin,rot(10,13),[mix(4,22,rise)+x*.45,h*.68+8],
    [mix(-8,9,rise)+x,h+9]];
  // The diving shoulder is a continuation of this same contour. Once
  // the entire crown is below the water it rolls through in one arc.
  const roll=cue(t,a.dive-.18,a.dive+.29),below=roll*cue(h,-18,-29);
  const bend=(points,i,x,y,k=roll)=>{
    const v=points[i];
    points[i]=[mix(v[0],x,k),mix(v[1],y,k)];
  };
  if(roll){
    const lift=a.arch;
    bend(rear,0,-13,h+10,below);
    bend(rear,1,-33,h+12-(32+15*below)*lift);
    bend(rear,2,-86,h+11-43*lift);
    bend(rear,3,-134,h+13);
    bend(front,0,-9,h+19,below);
    bend(front,1,-50,h+20,below);
    bend(front,2,-81,h+17,below);
    bend(front,3,-123,h+13,below);
  }
  const fur=(u,v)=>{
    const a=rear,b=front;
    const u0=(1-v)**3,u1=3*(1-v)**2*v,u2=3*(1-v)*v*v,u3=v**3;
    const coord=i=>
      a[0][i]*u0+a[1][i]*u1+a[2][i]*u2+a[3][i]*u3+
      u*((b[0][i]-a[0][i])*u0+(b[1][i]-a[1][i])*u1+
        (b[2][i]-a[2][i])*u2+(b[3][i]-a[3][i])*u3);
    return [coord(0),coord(1)+u*(1-u)*rise*17*Math.sin(v*2.54)];
  };
  c.beginPath();
  c.moveTo(...rear[0]);
  c.bezierCurveTo(...rear[1],...rear[2],...rear[3]);
  c.lineTo(...front[3]);
  c.bezierCurveTo(...front[2],...front[1],...front[0]);
  c.fillStyle=p.skin;c.fill();
  c.lineWidth=.78;c.stroke();
  c.save();c.clip();
  c.beginPath();
  c.moveTo(...front[0]);c.lineTo(...front[3]);
  c.lineTo(...fur(.58,1.1));
  c.bezierCurveTo(...fur(.83,.79),...fur(.51,.29),...fur(.61,0));
  c.fillStyle=p.pad;c.globalAlpha=young?.6:.41;c.fill();c.globalAlpha=1;
  c.beginPath();
  for(let i=0;i<67;i++){
    const u=(i+.47*Math.sin(i*11.023))/66;
    for(let j=0;j<3;j++){
      const v=j*.329+.066*Math.sin(i*7.19+j*4.6);
      const len=.209+.11*Math.cos(j*3+i*4.13);
      const end=u-.08*Math.sin(u*3.17)+.019*Math.sin(i*5);
      cutFur(c,fur(u,v-.09),fur(mix(u,end,.52)-.012,v+len*.44),fur(end,v+len),
        .25+.26*Math.cos(i*31.04+j*18.9)**2);
    }
  }
  c.fillStyle=p.line;c.fill();
  c.beginPath();
  for(let i=0;i<55;i++){
    const v=(i+.33*Math.cos(i*7.53))/54,drift=.12*Math.sin(i*4.31);
    const f=v*v;
    const end=v+.19-.24*f+.026*Math.sin(i*4.32);
    cutFur(c,fur(-.07,v),fur(.05,v+.1*(1-f)),fur(.14+drift,end),.43);
    cutFur(c,fur(1.04,v),fur(.91,v+.09),fur(.74+drift,v+.18-.19*f),.38);
    if(i<33)cutFur(c,fur(.16+drift,v-.08),fur(.36,v+.08),fur(.51+drift,v+.13),.39);
  }
  c.fillStyle=p.ink;c.fill();
  c.beginPath();
  // Short patches of close parallel cuts break up the crosshatching.
  for(let i=0;i<23;i++){
    const v=(i*.379)%1,u=(i*.704)%1;
    for(let j=0;j<8;j++){
      const start=u+.013*j,end=start-.023-.08*u*(1-u);
      const y=v+.018*Math.sin(j*5.4+i*1.2);
      cutFur(c,fur(start,y),fur(mix(start,end,.5)-.014,y+.052),
        fur(end,y+.14+.061*Math.cos(j*4.73)),.37);
    }
  }
  c.fillStyle=p.line;c.fill();c.beginPath();
  for(let i=0;i<25;i++){
    const v=(i*.187)%1,drift=.064*Math.cos(i*1.77);
    const u=(i%2?.89:.07)+drift;
    cutFur(c,fur(u,v),fur(u-.014,v+.09),fur(u+.017,v+.16),.49);
  }
  if(roll){
    for(let i=0;i<19;i++){
      const u=.012+i*.015,v=.22+.29*Math.sin(i*4.14);
      cutFur(c,fur(u,v),fur(u-.03,v+.23),fur(u,v+.38),.34*roll);
    }
  }
  c.fillStyle=p.shine;c.fill();
  c.restore();
}

function animal(c,p,t,a){
  const {s,dir,height:h,pitch,arch}=a;
  if(h< -28&&!arch)return;
  at(c,a.x,a.y,0,()=>{
    c.scale(dir*s,s);
    // A torn waterline cutting the head as well as the shoulder.
    c.save();c.beginPath();c.moveTo(-179,-97);c.lineTo(-179,h);
    for(let i=-178;i<=70;i+=4){
      c.lineTo(i,h+.69*Math.sin(i*.34+t*6)+.33*Math.sin(i*.96+t*9));
    }
    c.lineTo(70,-97);c.closePath();c.clip();
    neck(c,p,t,a);
    if(h>-28){
      at(c,0,0,pitch,()=>head(c,p,t,a));
    }
    c.restore();
  });
}

function draw(c,t,day){
  frame(c,sealion,day);
  const p=sea[+day],pup=day?{...p,skin:'#d9bb97',line:'#936844',pad:'#f1ddc0'}:
    {...p,skin:'#493426',line:'#b0865b',pad:'#896341'};
  c.strokeStyle=p.ink;
  const older=surface(t,false),younger=surface(t,true);
  ripples(c,p,t,older);ripples(c,p,t,younger);
  animal(c,p,t,older);surfaceLine(c,p,t,older);
  animal(c,pup,t,younger);surfaceLine(c,p,t,younger);
  spray(c,p,t);
  // A few rings run behind the foot of the larger piling.
  c.globalCompositeOperation='destination-out';
  cut(c,'M479 1552Q483 1530 498 1528L528 1514L543 1514L547 1509L602 1504L619 1509L646 1510L650 1516Q639 1494 651 1484L671 1473L675 1420L689 1409H887V1555H479Z',0,'#000');
  c.restore();
}
export const sealion={name:'sealion',place:'cypress',top:1336,height:194,duration:16.4,draw};
