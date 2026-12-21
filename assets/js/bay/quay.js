// Walkway coordinates are metres. The board seams and lamp bases locate
// the spline. Sampling it by arc length keeps a metre a metre at the bend.
const eye=1.56, lens=655;
const controls=[
  [-2.73,2.23],[-1.51,4.56],[-1.91,6.7],[-1.76,10.55],
  [-1.48,17.3],[1.01,24.2],[6.19,29.65],
  [10.67,34.45],[17.3,38.33],[26.5,40.47]
];
const steps=[],N=80;
let length=0;
for(let n=0;n<controls.length-1;n+=3){
  const [a,b,c,d]=controls.slice(n,n+4);
  for(let j=n?1:0;j<=N;j++){
    const t=j/N,u=1-t;
    const v=i=>u*u*u*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i];
    const w=i=>u*u*(b[i]-a[i])+2*u*t*(c[i]-b[i])+t*t*(d[i]-c[i]);
    const x=v(0),z=v(1),a1=Math.atan2(w(0),w(1));
    const prev=steps[steps.length-1];
    if(prev)length+=Math.hypot(x-prev.x,z-prev.z);
    steps.push({x,z,a:a1,s:length});
  }
}
export const end=length;

export function course(s){
  let i=0,j=steps.length-1;
  while(j-i>1){
    const k=(i+j)>>1;
    if(steps[k].s<s)i=k;else j=k;
  }
  const a=steps[i],b=steps[j],t=(s-a.s)/(b.s-a.s);
  const angle=a.a+(b.a-a.a)*t;
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:0,f:Math.sin(angle),r:Math.cos(angle),s};
}

export function move(P,axis,side=0,forward=0,up=0){
  return {x:P.x+side*axis.r+forward*axis.f,z:P.z-side*axis.f+forward*axis.r,y:P.y+up};
}
export function shift(P,Q,t){
  return {x:P.x+(Q.x-P.x)*t,y:P.y+(Q.y-P.y)*t,z:P.z+(Q.z-P.z)*t};
}
export function turn(axis,a){
  return {f:axis.f*Math.cos(a)+axis.r*Math.sin(a),r:axis.r*Math.cos(a)-axis.f*Math.sin(a)};
}
export function view(P){
  const scale=lens/P.z;
  return {x:455+P.x*scale,y:1210+(eye-P.y)*scale,scale};
}
// Locate a joint in the plane defined by two fixed endpoints and a pole.
export function knee(A,B,axis,thigh,shin){
  const x=B.x-A.x,y=B.y-A.y,z=B.z-A.z,d=Math.hypot(x,y,z);
  const k=(d*d+thigh*thigh-shin*shin)/(2*d*d),q=(x*axis.f+z*axis.r)/(d*d);
  const px=axis.f-x*q,py=-y*q,pz=axis.r-z*q;
  const h=Math.sqrt(Math.max(0,thigh*thigh-d*d*k*k))/Math.hypot(px,py,pz);
  return {x:A.x+x*k+px*h,y:A.y+y*k+py*h,z:A.z+z*k+pz*h};
}

// Negative space around the palm, two umbels and the iron handrail.
// The last few metres of the boardwalk dip away behind the rail.
let foliage,iron;
export function border(c,x){
  if(x<335){
    if(!foliage)foliage=new Path2D('M41 860L42 1090L43 1280L45 1356Q47 1350 51 1366Q53 1352 56 1357L55 1368Q64 1358 69 1366L56 1370Q67 1368 70 1376L55 1374Q65 1379 64 1385L51 1381Q70 1393 72 1402L61 1395L53 1400L58 1420L64 1416L61 1428L79 1425L75 1435L85 1431L81 1441L92 1440L86 1451L95 1452L89 1458L99 1468L105 1462L108 1470L114 1466L114 1478L122 1469L126 1472L120 1485L129 1481L135 1473L136 1480L144 1473L141 1487L135 1490L144 1495L156 1486L148 1499L160 1498L150 1505L158 1511L145 1510L147 1520L159 1527L165 1512L170 1527L177 1516L181 1520L178 1536L192 1522L190 1533L203 1526L201 1537L213 1542L202 1547L216 1551L202 1556L217 1571L206 1570L211 1580L195 1571L195 1587L182 1575L171 1588L161 1581L143 1607L219 1700L254 1774H887V860Z');
    c.clip(foliage);
  }
  if(x>372){
    if(!iron){
      iron=new Path2D('M0 870H887V1229L861 1228.5Q800 1223 710 1223.5Q654 1223 600 1227Q540 1230 500 1237Q470 1242 450 1252Q421 1263 422 1278L410 1350L410 1774H0Z');
      // Continue past the cap between the stiles. The gaps narrow to
      // hairlines as the final run of railings swings away to the right.
      const stiles=[[434,1264],[443,1256],[455,1250],[466,1246],[480,1242],[495,1239],[511,1236],[529,1233],[549,1231],[565,1229],[583,1228],[600,1227],[618,1226],[635,1225]];
      for(let i=1;i<stiles.length;i++){
        const [ax,ay]=stiles[i-1],[bx,by]=stiles[i];
        const count=Math.round((bx-ax)/3.3);
        for(let n=1;n<count;n++){
          const t=n/count,d=(635-ax)/210;
          iron.rect(ax+(bx-ax)*t,ay+(by-ay)*t+5,1.18*d,14+17*d);
        }
      }
    }
    c.clip(iron);
  }
}
