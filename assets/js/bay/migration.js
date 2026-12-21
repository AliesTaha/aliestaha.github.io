// A distant skein. The birds approach along the axis of the long print.
// The two prints have slightly different edges to the office tower.
const sky=[
  new Path2D('M0 0H1304V151Q1301 153 1299.2 165Q1293.35 192 1290.8 244H0Z'),
  new Path2D('M0 0H1300V150Q1295.5 152 1293.7 165Q1287.1 193 1284.3 244H0Z')
];
const {sin,cos,hypot,PI}=Math;
const lens=1800,vx=3.79,vz=6.5;
const heading=vx/hypot(vx,vz),cross=vz/hypot(vx,vz);
export const left=t=>Math.floor(1086+lens*(15.7-vx*t)/(123-vz*t))-52;
const ranks=[
  [0,0,0,.17,2.74,1],
  [3.74,.72,1.14,2.19,2.52,.965],
  [2.69,5.17,-.74,4.82,2.84,1.02]
];
const mix=(a,b,t)=>a+t*(b-a);
const clamp=t=>t<0?0:t>1?1:t*t*(3-2*t);
function goose(t,i){
  const [dx,dz,dy,phase,hz,span]=ranks[i];
  const size=span*1.47;
  const drift=t*1.22+phase;
  // Each bird holds its own glide, beginning just after its leader.
  const coast=clamp((t-2.02-.54*i)*1.87)*clamp((4.29+.58*i-t)*1.42);
  const energy=1-.92*coast;
  const beat=2*PI*hz*t+phase+.49*sin(1.87*t+phase);
  const x=15.7-vx*t+dx+.12*sin(drift);
  const z=123-vz*t+dz+.16*cos(.88*drift);
  const y=16.4+dy+.11*sin(.91*drift)+energy*.024*sin(beat-.8);
  const bank=.11*sin(.91*t+.4*phase)+.31*coast;
  const screenX=1086+lens*x/z,screenY=448-lens*y/z;
  const scale=size*lens/z;
  const project=(f,s,u)=>{
    const w=z-size*(cross*f+heading*s);
    return [lens*(x+size*(cross*s-heading*f))/w-lens*x/z,lens*y/z-lens*(y+size*u)/w];
  };
  // Keep the three segment lengths constant as the wing folds.
  function arm(side){
    let f=.095,s=.056,u=.057;
    function segment(length,sweep,rise){
      const r=length*cos(rise-side*bank);
      f+=r*sin(sweep);s+=r*cos(sweep);u+=length*sin(rise-side*bank);
      return project(f,side*s,u);
    }
    return [
      project(f,side*s,u),
      segment(.218,-.52+.25*energy*cos(beat),.14+.79*energy*sin(beat)),
      segment(.262,.51-.23*energy*cos(beat-.61),-.05+.94*energy*sin(beat-.38)),
      segment(.421,-.32-.4*energy*cos(beat-1.2),.037+1.05*energy*sin(beat-.92))
    ];
  }
  const [noseX,noseY]=project(1,0,.023);
  return {x:screenX,y:screenY,scale,beat,energy,wings:[arm(-1),arm(1)],nose:[noseX,noseY]};
}

const papers=[
  ['#c8a776','#96754a','#e5c386'],
  ['#563826','#83583b','#f3dfb9']
];
function spread(c,points,a,ink,pale,back=false){
  const [A,B,C,D]=points;
  const w=a.scale;
  const [nx,ny]=a.nose;
  const aft=(P,d,r=0)=>[P[0]-nx*d,P[1]-ny*d+w*r];
  const between=(P,Q,t)=>[mix(P[0],Q[0],t),mix(P[1],Q[1],t)];
  const trailing=a.energy*.032*cos(a.beat-.31);
  const hand=aft(C,.35,.053+trailing);
  c.fillStyle=ink;c.beginPath();c.moveTo(...A);
  c.quadraticCurveTo(...B,...C);
  c.quadraticCurveTo(...aft(between(C,D,.56),-.045,-.025),...D);
  for(let j=1;j<=4;j++){
    const t=j*.18;
    const end=between(D,hand,t);
    c.lineTo(...aft(end,-.053,-.016));
    c.quadraticCurveTo(...aft(end,.029,.011),...aft(end,.025,.034));
  }
  c.quadraticCurveTo(...hand,...aft(B,.31,.077+trailing));
  c.quadraticCurveTo(...aft(A,.4,.056),...aft(A,.15,.041));c.closePath();c.fill();
  c.lineWidth=.027*w;c.strokeStyle=ink;c.stroke();
  if(back)return;
  c.fillStyle=pale;c.beginPath();c.moveTo(...A);
  c.quadraticCurveTo(...B,...C);
  c.quadraticCurveTo(...aft(B,.19,.035),...aft(A,.21,.009));c.fill();
  c.beginPath();
  for(let j=1;j<6;j++){
    const Q=between(A,C,j/6);
    c.moveTo(...aft(Q,.08,.014));
    c.quadraticCurveTo(...aft(Q,.19,.022),...aft(Q,.26,.042));
    c.quadraticCurveTo(...aft(Q,.18,.048),...aft(Q,.08,.014));
  }
  c.fill();
}
function portray(c,a,day){
  const [ink,mid,paper]=papers[+day];
  c.save();c.translate(a.x,a.y);
  spread(c,a.wings[0],a,mid,mid,true);
  c.save();
  // The neck extends level, with the chin just ahead of the breast.
  const [nx,ny]=a.nose;
  c.rotate(Math.atan2(-ny,-nx));
  c.scale(hypot(nx,ny),a.scale);
  c.fillStyle=ink;c.beginPath();
  c.moveTo(-.88,-.057);
  c.lineTo(-.78,-.079);
  c.bezierCurveTo(-.76,-.16,-.63,-.146,-.61,-.084);
  c.quadraticCurveTo(-.45,-.052,-.24,-.083);
  c.quadraticCurveTo(-.08,-.139,.29,-.042);
  c.lineTo(.49,-.068);c.lineTo(.43,.035);c.lineTo(.22,.039);
  c.bezierCurveTo(-.06,.141,-.16,.108,-.28,.039);
  c.quadraticCurveTo(-.38,-.008,-.68,-.027);
  c.lineTo(-.78,-.051);c.closePath();c.fill();
  c.fillStyle=paper;c.beginPath();
  c.moveTo(-.737,-.069);c.quadraticCurveTo(-.675,-.059,-.653,-.106);
  c.lineTo(-.636,-.049);c.quadraticCurveTo(-.721,-.005,-.737,-.069);c.fill();
  c.beginPath();c.moveTo(-.19,.045);
  c.quadraticCurveTo(.11,.091,.27,.011);
  c.quadraticCurveTo(.037,.143,-.19,.045);c.fill();
  c.restore();
  spread(c,a.wings[1],a,ink,mid);c.restore();
}

export function migration(c,t,day){
  c.save();c.clip(sky[+day]);c.lineJoin='round';
  for(let i=ranks.length-1;i>=0;i--)portray(c,goose(t,i),day);
  c.restore();
}
