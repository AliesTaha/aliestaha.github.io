import {at,cut,oval,ease,tau,frame,joint} from './nib.js';
import {border,move,shift,knee,view} from './quay.js';
import {engrave} from './copper.js';

const {sin,cos,hypot,atan2,PI}=Math;
const cue=(t,a,b)=>ease((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>cue(t,a,b)*cue(t,d,c);
const mix=(a,b,t)=>a+(b-a)*t;
const heading=a=>({f:cos(a),r:-sin(a)});
const screen=p=>view({x:p.x/100,y:p.y/100,z:p.z/100});
const arrive=6.38,away=13.72,round=15.78;
const pin={x:530.65,y:1341.15};
const lamp=[
  {ink:'#edcfa4',fine:'#644f38',shadow:'#352a21',dark:'#191614',back:'#241e1b',mid:'#756049',cream:'#bea076',pale:'#e4c699',gold:'#e2a560',shine:'#fff0c4'},
  {ink:'#5e3a25',fine:'#916b4f',shadow:'#a77d5c',dark:'#412b1e',back:'#67442d',mid:'#be9d7b',cream:'#ede2d1',pale:'#fffaf1',gold:'#ac652b',shine:'#fffef7'}
];

// Pier coordinates in centimetres. The dog turns through a half circle
// towards the viewer. The feet on the outside take longer steps.
function path(t){
  const run=u=>u<0?0:94*(u<.69?u*u/1.38:u-.345);
  const yaw=PI*cue(t,away,round);
  const x=-35.5-run(arrive-t)+20.7*sin(yaw)-run(t-round+.21);
  const z=295-20.7*(1-cos(yaw));
  return {x,z,y:0,yaw,...heading(yaw)};
}
const feet=[];
for(const fore of [false,true])for(const side of [-1,1]){
  const reach=fore?23:-26,spread=side*(fore?7.5:8.7);
  const lag=(side>0?.5:0)+(fore?.25:0);
  const landings=[];
  const plant=(time,track)=>{
    const axis=path(track);
    const rest=cue(track,arrive-.28,arrive)*cue(track,away+.25,away);
    const stagger=(fore?side:-side)*3.8*rest;
    const pad=move(axis,axis,spread,reach+stagger);
    landings.push({time,pad,yaw:axis.yaw});
  };
  for(let i=-14;i<=0;i++){
    const t=arrive+.05+(i-lag)*.59;
    plant(t,i?t+.179:arrive);
  }
  for(let i=0;i<5;i++){
    const t=away+.025+(i+lag)*.422;
    plant(t,t+.127);
  }
  for(let i=0;i<9;i++){
    const t=away+.025+5*.422+(i+lag)*.59;
    plant(t,t+.179);
  }
  feet.push({fore,side,landings});
}

function stride({landings,fore,side},t){
  const n=landings.findIndex(v=>v.time>t);
  const a=landings[n<0?landings.length-1:Math.max(0,n-1)],b=landings[n]||a;
  // A long pause carries no step phase. Lift only for the final swing.
  const start=Math.max(b.time-.239,mix(a.time,b.time,.595));
  const u=a===b?0:Math.min(1,Math.max(0,(t-start)/(b.time-start)));
  const shiftTime=ease(u);
  const pad=shift(a.pad,b.pad,shiftTime);
  const yaw=mix(a.yaw,b.yaw,shiftTime);
  const lift=fore&&side>0?pulse(t,7.27,7.67,9.42,9.93):0;
  const arc=sin(u*PI)**2;
  pad.y=(fore?7.8:6.4)*arc+15.8*lift;
  pad.x+=10.08*lift;
  const roll=arc*(.62+.35*sin(u*tau))+.83*lift;
  return {fore,side,pad,yaw,roll,air:u>0||lift>0};
}

export function watch(t){
  const axis=path(t);
  const walking=1-pulse(t,arrive-.69,arrive+.04,away,away+.4);
  const gait=t<away?(t-arrive-.05)/.59:t<away+2.135?(t-away-.025)/.422:5+(t-away-2.135)/.59;
  const weight=sin(tau*(gait-.04))*1.45*walking;
  const alert=pulse(t,6.72,7.31,14.18,15.08);
  const lean=pulse(t,7.08,7.56,9.39,9.9);
  const sniff=pulse(t,3.66,4.52,6.65,7.1);
  const spring=sin(2*tau*(gait-.11))*walking;
  const body=move(axis,axis,weight-1.45*lean,1.21*alert-1.76*lean);
  const hip=move(body,axis,0,-23.4,41.9-.62*spring);
  const shoulder=move(body,axis,0,21.5,36.6+.64*spring+1.18*alert-2.04*sniff);
  const legs=feet.map(track=>{
    const pose=stride(track,t);
    const {fore,side,pad,yaw,roll}=pose;
    const root=move(fore?shoulder:hip,axis,side*(fore?8.1:8.7));
    const height=fore?7.8:13.8,back=fore?-2.7:-6.35;
    const ankle=move(pad,heading(yaw),0,back*cos(roll)-height*sin(roll)*.28,
      2.2+(height-2.2)*cos(roll)-back*sin(roll)*.42);
    const pole=fore?{f:-axis.f,r:-axis.r}:axis;
    const elbow=knee(root,ankle,pole,fore?16.6:19.6,fore?19.4:20.1);
    return {...pose,root,elbow,ankle};
  });
  const lift=pulse(t,13.03,13.78,14.06,15.18);
  const turn=cue(t,13.22,15.26);
  const tip=pulse(t,8.61,9.08,9.52,10.02);
  const headYaw=PI*turn-.36*alert+.12*tip+.025*walking*sin(gait*tau);
  const pitch=-.09-.63*sniff+.52*alert+.48*lift+.094*tip+
      .029*walking*sin(2*tau*gait)+.048*sniff*sin(16*t);
  const curl=.21*tip-.065*pulse(t,11.14,11.52,11.78,12.16);
  const rise=.32+.62*alert-1.04*sniff+.36*lift+.042*walking*cos(gait*tau);
  const skull=move(move(shoulder,axis,0,3.1,6.5),heading(headYaw),0,22.7*cos(rise),22.7*sin(rise));
  const ear=pulse(t,6.45,6.75,13.68,14.43);
  const flick=pulse(t,6.48,6.63,6.65,6.87)+pulse(t,9.84,10.09,10.11,10.36);
  const blink=pulse(t,7.57,7.635,7.662,7.754)+pulse(t,12.71,12.78,12.79,12.89);
  return {axis,hip,shoulder,legs,walking,alert,sniff,skull,headYaw,pitch,curl,ear,flick,blink,gait};
}

function finish(c,fill,width=.48,stroke=c.strokeStyle){
  if(fill){c.fillStyle=fill;c.fill();}
  if(width){
    const pen=c.strokeStyle;
    c.lineWidth=width;c.strokeStyle=stroke;c.stroke();c.strokeStyle=pen;
  }
}
function place(c,P,angle,draw){
  const {x,y,scale}=screen(P);
  at(c,x,y,angle,()=>{c.scale(scale/100,scale/100);draw();});
}
// The transverse width is measured at the middle of a bone. Only
// the distance between projected joints contracts as it turns away.
function along(c,A,B,draw){
  const a=screen(A),b=screen(B),u=.005*(a.scale+b.scale);
  at(c,a.x,a.y,atan2(a.x-b.x,b.y-a.y),()=>{
    c.scale(u,u);
    draw(hypot(a.x-b.x,a.y-b.y)/u);
  });
}

function ground(c,p,d){
  const foot=screen(d.axis),a=screen(move(d.axis,d.axis,0,17));
  const tilt=atan2(a.y-foot.y,a.x-foot.x);
  place(c,d.axis,tilt,()=>{
    const w=hypot(foot.x-a.x,foot.y-a.y)/foot.scale*100;
    c.globalAlpha=.56;
    c.beginPath();
    for(let i=0;i<13;i++){
      const h=i/6-1,y=h*5,wid=(w+9)*(1-.61*h*h);
      c.moveTo(-wid+1.6*cos(i*5),y);
      c.quadraticCurveTo(-7,y-.3,wid+2.7*sin(i*4),y+.1);
    }
    finish(c,null,.24,p.shadow);
  });
  for(const {pad} of d.legs){
    const press=cue(pad.y,6,0);
    if(press<=0)continue;
    place(c,{...pad,y:0},0,()=>{
      c.globalAlpha=.75*press;
      cut(c,'M-5 .77Q-1 -.1 5 .35M-3.9 1.42L2.4 .98M-2 1.8L.7 1.66',.39,null,p.dark);
    });
  }
}

function plume(c,p,d,t){
  const {axis,hip,walking,alert}=d;
  const lift=pulse(t,6.61,7.21,7.42,7.91)+pulse(t,9.44,9.84,10.06,10.46);
  const set=[];
  for(let i=0;i<=19;i++){
    const u=i/19;
    const sway=lift*sin(9.9*t-1.96*u)+.24*walking*sin(tau*d.gait-1.39*u);
    const above=3-38*u+16*u*u+9*u*u*u+u*(5*alert+3*sway+3*lift);
    const a=screen(move(hip,axis,19*sway*u,-4-32*u+5*sin(3.4*u)-4.6*lift*u,above));
    set.push(a);
  }
  const edges=set.map((m,i)=>{
    const a=set[Math.max(0,i-1)],b=set[Math.min(i+1,19)];
    const angle=atan2(b.y-a.y,b.x-a.x);
    const u=i/19,w=(3.5+2.98*sin(u*3.47)-2.34*u**5)*m.scale/100;
    return (v,q=0)=>[m.x-w*v*sin(angle)+q*cos(angle),m.y+w*v*cos(angle)+q*sin(angle)];
  });
  c.beginPath();c.moveTo(...edges[0](1));
  for(let i=1;i<19;i++){
    c.quadraticCurveTo(...edges[i](.94),...edges[i](1.02,1.4));
    c.quadraticCurveTo(...edges[i](.82,-2.13),...edges[i](.99,-1.39));
  }
  c.lineTo(...edges[19](0,2.7));
  for(let i=19;i>0;i--){
    c.quadraticCurveTo(...edges[i](-1.08),...edges[i](-.94,-1.62));
    c.lineTo(...edges[i](-.78,1.13));
  }
  c.closePath();finish(c,p.back,.91);
  c.save();c.clip();
  c.beginPath();c.moveTo(...edges[14](1.5));
  for(let i=0;i<=22;i++){
    const v=1.36-i*.124,j=13+Math.round(.91*sin(12.2*i)+.34*cos(i));
    c.quadraticCurveTo(...edges[j](v,2.3),...edges[j](v-.15,-3.6+2.95*sin(4.8*i)));
  }
  c.lineTo(...edges[19](-2,6));c.lineTo(...edges[19](2,6));
  c.closePath();finish(c,p.cream,0);
  fibres(c,p.mid,42,(u,v,g)=>{
    const k=1+Math.round(4.37+3.91*g),q=2*u-1;
    return [edges[k](q),edges[k+3](q-.15),edges[k+6](q*.97,v*2.1),.64];
  });
  fibres(c,p.fine,34,(u,v,g)=>{
    const q=2*u-1,k=12+Math.round(1.76*g);
    return [edges[k](q,v*2.3),edges[15](q*.97-.1),edges[18](q*.85,2.53*g),.41];
  });
  fibres(c,p.dark,21,(u,v,g)=>{
    const q=2*u-1;
    return [edges[11](q),edges[13](q-.11),edges[14](q,4.72*g+2.43*v),.51];
  });
  c.restore();
}

// Two opposed curves leave a tapered sliver. Space the slivers irregularly
// to follow a lock of fur without giving it a uniform wire outline.
function thread(c,a,b,d,w){
  const dx=a[1]-d[1],dy=d[0]-a[0],k=w/(hypot(dx,dy)||1);
  c.moveTo(...a);
  c.quadraticCurveTo(b[0]+k*dx,b[1]+k*dy,...d);
  c.quadraticCurveTo(b[0]-k*dx,b[1]-k*dy,...a);
  c.closePath();
}
function fibres(c,ink,n,guide){
  c.beginPath();
  for(let i=0;i<n;i++){
    const u=i/(n-1);
    const [a,b,d,w]=guide(u,sin(35.73*i),cos(17.36*i));
    thread(c,a,b,d,w*(.81+.26*sin(18.52*i)));
  }
  finish(c,ink,0);
}

function tint(a,b,t){
  if(!t)return a;
  if(t===1)return b;
  const channel=i=>Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t));
  return 'rgb('+channel(1)+','+channel(3)+','+channel(5)+')';
}

function limb(c,p,l,close){
  const {fore,root,elbow,ankle,pad,yaw,roll}=l;
  const fur=tint(p.mid,p.cream,close),fleece=tint(p.dark,p.back,close);
  const tip=move(pad,heading(yaw),0,-.54,2.14);
  const profile=cos(yaw);
  const rootPx=screen(root);
  place(c,root,0,()=>{
    const pts=[root,elbow,ankle,tip].map(P=>{
      const {x,y,scale}=screen(P);
      return {x:(x-rootPx.x)*100/rootPx.scale,y:(y-rootPx.y)*100/rootPx.scale,k:scale/rootPx.scale};
    });
    const widths=fore?[5.58,3.61,1.97,2.41]:[8.68,4.82,2.22,2.38];
    const bone=(a,b,h,u)=>{
      const A=pts[a],B=pts[b],x=mix(A.x,B.x,h),y=mix(A.y,B.y,h);
      const k=widths[a]*A.k*(1-h)+widths[b]*B.k*h;
      const vx=B.x-A.x,vy=B.y-A.y,d=hypot(vx,vy)||1;
      return [x+u*k*vy/d,y-u*k*vx/d];
    };
    const bend=(i,u)=>{
      const a=bone(i-1,i,1,u),b=bone(i,i+1,0,u);
      return [mix(a[0],b[0],.5),mix(a[1],b[1],.5)];
    };
    c.beginPath();
    c.moveTo(...bone(0,1,-.07,-1));
    c.quadraticCurveTo(...bone(0,1,.19,-1.37),...bone(0,1,.51,-1.16));
    for(let i=0;i<6;i++){
      const h=.54+i*.055;
      c.lineTo(...bone(0,1,h,-1.05));
      c.lineTo(...bone(0,1,h+.08,-1.17-.09*sin(i*2.36)));
    }
    c.quadraticCurveTo(...bend(1,-1.42),...bone(1,2,.19,-.98));
    c.quadraticCurveTo(...bone(1,2,.68,-.75),...bone(1,2,.91,-1));
    c.quadraticCurveTo(...bend(2,-1.49),...bone(2,3,.19,-1.02));
    c.quadraticCurveTo(...bone(2,3,.67,-.72),...bone(2,3,1,-1));
    c.quadraticCurveTo(pts[3].x,pts[3].y+2.14,...bone(2,3,1,1));
    c.quadraticCurveTo(...bone(2,3,.43,.77),...bone(2,3,.19,.99));
    c.quadraticCurveTo(...bend(2,1.3),...bone(1,2,.83,1.01));
    c.quadraticCurveTo(...bone(1,2,.34,.9),...bone(1,2,.17,1.08));
    c.quadraticCurveTo(...bend(1,1.22),...bone(0,1,.78,1.12));
    c.bezierCurveTo(...bone(0,1,.51,1.12),...bone(0,1,.12,1.22),...bone(0,1,-.07,1));
    finish(c,fleece,.41);
    c.save();c.clip();
    c.beginPath();
    const sock=fore?.21:.57;
    c.moveTo(-64,pts[1].y);
    for(let i=0;i<19;i++)c.lineTo(...bone(1,2,sock+.064*sin(8.32*i)+.038*cos(3.26*i),i/6-1.5));
    c.lineTo(68,pts[1].y+8);c.lineTo(68,69);c.lineTo(-64,69);c.closePath();
    finish(c,fur,0);
    fibres(c,tint(p.fine,p.mid,close),32,(u,v,g)=>[
      bone(0,1,-.14+.14*v,u*1.91-.97),
      bone(0,1,.38+.04*g,u*2.08-1.14),
      bone(0,1,.76+.14*g,u*1.52-.97),.31
    ]);
    fibres(c,p.cream,11,(u,v,g)=>[
      bone(0,1,.23+.09*v,u*.44+.51),
      bone(0,1,.47,u*.68+.34),
      bone(0,1,.79+.22*g,u*.46-.07),.27
    ]);
    fibres(c,p.fine,16,(u,v,g)=>[
      bone(1,2,.04+.12*v,u*1.91-1),
      bone(1,2,.31,u*1.59-.93),
      bone(1,2,.73+.17*g,u*1.05-.67),.27
    ]);
    fibres(c,p.dark,7,(u,v,g)=>[
      bone(2,3,-.21+.32*v,u*.86-1.1),
      bone(2,3,.43,u*.61-.89),
      bone(2,3,.9+.05*g,u*.71-.83),.21
    ]);
    c.restore();
  });
  const angle=roll*profile+sin(yaw)*.08;
  place(c,pad,angle,()=>{
    if(profile<0)c.scale(-1,1);
    const w=3.08+1.61*Math.abs(profile);
    c.beginPath();
    c.moveTo(-2.45,-3.62);
    c.quadraticCurveTo(-3.98,-1.04,-3.11,-.36);
    c.quadraticCurveTo(-1.31,.53,w-.34,-.31);
    c.quadraticCurveTo(w+1.23,-.99,w-.52,-2.85);
    c.quadraticCurveTo(w-1.58,-4.02,1.26,-4.12);
    finish(c,fur,.39);
    cut(c,'M-.45 .1Q-.77-1.51 .21-1.97M1.81 .05Q1.94-1.24 2.36-1.56M-2.34-1.31L-1.65-2.56',.29,null,p.dark);
    cut(c,'M-.15-3L1.1-2.42M-.7-2.86L-.21-2.27M-2.54-2.45L-1.95-3.42',.23,null,p.fine);
  });
}

function saddle(c,p,d){
  const {hip,shoulder,axis}=d;
  along(c,hip,move(shoulder,axis,0,0,4.45),len=>{
    const facing=2*cue(axis.f,-.48,.48)-1;
    const side=(s,t,offset=0)=>{
      const top=(1+s*facing)*.5;
      const depth=mix(13.14-3.89*sin(t*3.43),12.14+1.42*t-.88*sin(t*5.43),top);
      return [s*(depth+offset),len*t];
    };
    c.beginPath();c.moveTo(...side(-1,0));
    c.bezierCurveTo(-13.28,-15.8,11.89,-15.8,...side(1,0));
    for(const s of [1,-1]){
      if(s<0)c.bezierCurveTo(13.33,len+15.3,-13.67,len+15.5,...side(-1,1));
      for(let i=0;i<24;i++){
        const u=i/24,t=s>0?u:1-u;
        const v=sin(i*23.65),h=cos(i*9.7);
        const wool=(.73-.57*s*facing)*(.3+.57*u)+.25;
        const r=t+s/24;
        c.quadraticCurveTo(...side(s,t+s/39,.38*h),...side(s,r,.12*v));
        c.quadraticCurveTo(...side(s,r+.018,.54*wool),...side(s,r-.056,wool*(.85+.56*v)));
      }
    }
    c.closePath();finish(c,p.back,.39);
    c.save();c.clip();
    for(const s of [-1,1]){
      const top=(1+s*facing)*.5;
      fibres(c,tint(p.dark,p.mid,top),77,(u,v,g)=>{
        const t=u*1.25-.08;
        return [side(s,t,-2.87+2.2*v),side(s,t-.094,-1.48+v),side(s,t-.23+.033*g,.93*g),.38];
      });
      fibres(c,p.mid,63,(u,v,g)=>[
        side(s,u*1.24,-1.42+1.96*v),
        side(s,u*1.24-.07,-3.73+1.71*v),
        side(s,u*1.24-.14+.052*g,-5.71+3.58*v),.22
      ]);
      fibres(c,p.dark,71,(u,v,g)=>[
        side(s,u*1.21,-6.14+3.06*v),
        side(s,u*1.21-.12,-7.48+3.2*v),
        side(s,u*1.21-.29+.07*g,-7.88+3.37*v),.43
      ]);
    }
    fibres(c,p.mid,86,(u,v,g)=>{
      const x=6.46*v,y=len*(u*1.33-.065);
      return [[x,y],[x-1.67+g,y-4.72],[x-1.46,y-8.4+1.93*g],.28];
    });
    c.restore();
  });
}

// A curved run of darker cuts rounds the outer haunch. Its projected
// width narrows as the leg passes behind the barrel of the chest.
function haunch(c,p,leg,facing){
  if(facing<=.06)return;
  along(c,leg.root,leg.elbow,len=>{
    const k=cue(facing,.06,.71);
    c.scale((leg.side>0?1:-1)*k,1);
    c.beginPath();
    c.moveTo(-6.79,-1.17);
    c.bezierCurveTo(-3.68,-9.42,6.84,-8.25,7.33,-1.43);
    c.quadraticCurveTo(10.18,.13*len,4.59,.77*len);
    c.quadraticCurveTo(1.81,.95*len,-2.39,.84*len);
    c.quadraticCurveTo(-10.04,.43*len,-6.79,-1.17);
    finish(c,p.back,0);
    fibres(c,p.mid,34,(u,v,g)=>{
      const x=11.48*u-5.74;
      return [[x,-4.85+1.72*v],[1.21*x+1.49,.22*len],[.64*x,.67*len+3.82*g],.33];
    });
    fibres(c,p.dark,26,(u,v,g)=>{
      const x=10.87*u-5.01;
      return [[x,-3.93+1.43*g],[1.34*x,.38*len],[.62*x,.77*len+2.46*v],.41];
    });
    c.beginPath();
    c.moveTo(5.36,-4.87);c.quadraticCurveTo(10.69,1.74,5.13,.73*len);
    finish(c,null,.33);
  });
}

function bib(c,p,d){
  const base=move(d.shoulder,d.axis,0,1.4,2.1);
  const A=screen(base),B=screen(d.skull),plumb=atan2(B.x-A.x,B.y-A.y);
  along(c,base,d.skull,len=>{
    const side=(s,u,v=0)=>[s*(8.68+4.06*sin(PI*cue(u,-.12,.89))+v),mix(-4.42,len+.46,u)];
    c.beginPath();c.moveTo(...side(-1,0));
    c.bezierCurveTo(-6.72,-8.34,-1.77,-9.31,.75,-9.18);
    c.quadraticCurveTo(5.07,-9.26,9.76,-4.5);
    for(const s of [1,-1]){
      if(s<0)c.quadraticCurveTo(.4,len+7.34,-9.11,len+.48);
      for(let i=0;i<17;i++){
        const u=(s>0?i:17-i)/17,v=sin(34.74*i),a=cos(3.56*i);
        c.quadraticCurveTo(...side(s,u+.04,.24),...side(s,u,.32*v));
        c.quadraticCurveTo(...side(s,u-.047,.28),...side(s,u-.116+.056*a,1.27+.81*v));
      }
    }
    c.closePath();finish(c,p.cream,.42);
    c.save();c.clip();
    for(const s of [-1,1]){
      fibres(c,p.fine,41,(u,v,g)=>[
        side(s,u+.2,-5.17-3.1*v),side(s,u+.04,-2.63+1.53*v),side(s,u-.13,.22+g),.32
      ]);
      fibres(c,p.pale,38,(u,v,g)=>[
        side(s,u+.05,-5.18+2.91*g),side(s,u-.06,-3.65+2.2*g),side(s,u-.21+.08*v,-1.08+1.76*g),.69
      ]);
      fibres(c,p.fine,30,(u,v,g)=>[
        side(s,u-.16,-1.37+1.82*v),side(s,u-.07,-2.66+1.28*v),side(s,u+.1,-4.85+3.86*v),.26
      ]);
    }
    fibres(c,p.fine,52,(u,v,g)=>{
      const x=8.99*v;
      return [[x*.83,.66*len+5.2*g],[x*.91,.27*len+4*g],[x,.19*len-8.46+3*g],.27];
    });
    fibres(c,p.fine,38,(u,v,g)=>{
      const x=u*20-10;
      return [[x,-.08*len+4.2*g],[x*.93,-4.6+1.33*v],[x*.78,-9.63+.96*g],.34];
    });
    at(c,0,len-10.68,0,()=>{
      cut(c,'M-14 1Q-2-3.57 15 .56L15-1.94Q1-6.69-14-1.4Z',.39,p.dark);
      cut(c,'M-12-.77Q0-5.19 11-1.37',.26,null,p.gold);
      cut(c,'M-3.44-1.4L-3.83-3.98L1.22-4.17L1.38-1.69ZM-4.22-2.67L-1.22-2.77',.32,null,p.cream);
      const x=-7.21*d.axis.f;
      at(c,x,-2.23+.007*x*x,plumb+.18*sin(d.gait*tau)*d.walking,()=>{
        oval(c,0,1,.74,1.49,.34,p.cream);
        oval(c,0,3.46,1.76,1.93,.39,p.gold);
        cut(c,'M-.99 3.42Q-.8 2.37 .34 2.27M-.66 3.69L-.37 2.99',.27,null,p.shine);
      });
    });
    c.restore();
  });
}

function portrait(c,p,d){
  const {skull,headYaw:yaw,pitch,curl,ear,flick,blink,walking,gait}=d;
  // Fore-aft, vertical and lateral offsets in the turning skull.
  const axis=heading(yaw);
  function point(x,h=0,s=0){
    const u=h*cos(curl)-s*sin(curl);
    return move(skull,axis,s*cos(curl)+h*sin(curl),x*cos(pitch)-u*sin(pitch),x*sin(pitch)+u*cos(pitch));
  }
  const center=screen(skull),above=screen(point(0,7));
  const tilt=atan2(above.x-center.x,center.y-above.y);
  const profile=cos(yaw),front=sin(yaw);
  function pinna(side){
    const rear=cue(profile*side,.44,-.44);
    const float=walking*(1.52*cos(tau*(gait+.14*side)));
    const twitch=side===1?flick:.23*flick;
    const base=point(mix(-5.66,1.04,rear),6.1,6.72*side);
    const tip=point(mix(-10.21,1.3,rear)+3.82*ear-2.65*twitch+float,14.16+4.08*ear+1.19*twitch+float,
      (10.86-2.93*ear+1.58*twitch)*side);
    along(c,base,tip,len=>{
      c.scale(-side,1);
      c.beginPath();
      c.moveTo(-3.79,-1.53);
      c.bezierCurveTo(-5.11,.14,-3.87,len*.61,-1.11,len-.69);
      c.quadraticCurveTo(.02,len+1.38,1.64,len-.35);
      c.bezierCurveTo(3.07,len*.67,5.17,.5,3.23,-1.6);
      c.quadraticCurveTo(.2,-3.78,-3.79,-1.53);
      finish(c,tint(p.back,p.dark,rear),.43);
      c.beginPath();c.moveTo(-2.91,.79);
      c.quadraticCurveTo(-2.27,len*.66,.12,len-.82);
      c.quadraticCurveTo(3.15,len*.33,1.84,.23);
      c.quadraticCurveTo(.41,1.16,-2.91,.79);
      finish(c,p.mid,.27);
      c.beginPath();
      for(let i=0;i<8;i++){
        c.moveTo(-2.93+i*.74,-1+.42*cos(i*4.6));
        c.quadraticCurveTo(-2+.55*i,len*.31,-.1+.86*cos(i),len-.61-1.4*sin(i*2.2));
      }
      finish(c,null,.28,p.dark);
      c.beginPath();c.moveTo(-2.89,len*.72);
      c.quadraticCurveTo(-.33,len+1.82,1.29,len-.3);
      c.quadraticCurveTo(.93,len-1.66,-2.37,len-2.89+ear);
      finish(c,p.dark,.23);
    });
  }
  for(const side of [-1,1])pinna(side);
  place(c,skull,tilt,()=>{
    engrave(c,'M-8.6-4.21Q-7.59-9.52-1.06-9.52C5.32-10.16 8.03-6.47 8.81-3.1Q10.57-.13 9.42 3.88L10.45 5.39L8.51 5.31L9.67 7.02L7.48 6.95L7.91 8.54Q5.14 8.06 4.36 8.66Q.13 11.59-4.8 8.15L-8.13 8.75L-7.56 7L-10.26 7.37L-9.13 5.32L-10.54 4.86L-9.45 3.67Q-10.87-.14-8.6-4.21Z',p.back,.46,[
      [22,.31,[-10,1,-9,3,-7.1,7.7],[-6.7,-11,-4.6,-4,-3.1,-2.5]],
      [25,.3,[10,1,9,3,7.1,7.7],[5.8,-10,4.6,-4,2.9,-2]],
      [14,.28,[-8,5,-5,9,-.4,10],[9,1,6,5,3,9]]
    ],p.mid);
    for(const s of [-1,1]){
      fibres(c,p.mid,22,(u,v,g)=>{
        const x=3.08+u*4.41;
        return [[s*(x-1.2),-7.92+2.49*u+.8*v],[s*(x+1.77),-5.2+2.16*g],[s*(x+1.62),-2.3+3.52*u+1.67*v],.29];
      });
      fibres(c,p.mid,19,(u,v,g)=>{
        const x=8.58-u*4.64;
        return [[s*x,-2+.76*g],[s*(x+.76),1.05+.54*v],[s*(x+1.09),3.42+1.85*g],.21];
      });
    }
    // The blaze wraps round the brow and meets the pale muzzle.
    const x=profile*8.79;
    c.beginPath();c.moveTo(.14*x-1.1,-9.37);
    c.quadraticCurveTo(.77*x-1.9,-7.03,x-1.54,.36);
    c.quadraticCurveTo(x-2.93,1.96,x-3.95,4.43);
    c.lineTo(x+1.25,5.1);c.lineTo(x+1.64,.22);
    c.quadraticCurveTo(.78*x+1.51,-7.45,.14*x+.42,-9.29);
    finish(c,p.cream,0);
  });
  const nose=point(16.21,-2.41),tip=screen(nose);
  // Use the projected nose as the apex. The two lip curves have equal
  // lengths when facing the viewer and separate smoothly in profile.
  place(c,skull,tilt,()=>{
    const dx=100*(tip.x-center.x)/center.scale,dy=100*(tip.y-center.y)/center.scale;
    const mx=dx*cos(tilt)+dy*sin(tilt),y=dy*cos(tilt)-dx*sin(tilt);
    const x=Math.abs(mx),u=cue(x,0,14.5);
    if(mx<0)c.scale(-1,1);
    const q=(f,s)=>mix(f,s,u);
    const high=y-1.05,chin=q(7.73,y+3.68);
    c.beginPath();c.moveTo(x,high);
    c.bezierCurveTo(q(-3,x-6.21),q(high-.56,high-.06),q(-4.92,2.08),q(high+1.82,-2.8),q(-5.1,.86),q(2.05,1.47));
    c.bezierCurveTo(q(-5.64,-.28),q(5.75,3.87),q(-3.34,2.06),q(chin,7.88),q(0,5.84),q(chin,8.02));
    c.bezierCurveTo(q(3.34,x-5.43),q(chin,7.66),q(5.64,x+1.02),q(5.75,y+3.2),q(5.1,x+1.22),q(2.05,y+.34));
    c.bezierCurveTo(q(4.92,x+1.01),q(high+1.82,y-.33),q(3,x+.48),q(high-.56,high+.47),x,high);
    finish(c,p.pale,.28);
    c.beginPath();c.moveTo(q(-4.44,2.77),q(3.37,4.51));
    c.quadraticCurveTo(q(-3.78,6.4),q(5.48,6.57),x,y+1.14);
    c.quadraticCurveTo(q(3.78,x+.24),q(5.48,y+1.12),q(4.44,x+.61),q(3.37,y+1));
    c.quadraticCurveTo(q(3.86,x+.43),q(6.44,y+1.34),x,y+1.84);
    c.quadraticCurveTo(q(-3.86,7.15),q(6.44,7.32),q(-4.44,2.77),q(3.37,4.51));
    finish(c,p.dark,.27,p.dark);
    for(const s of [-1,1])fibres(c,p.fine,10,(r,v,g)=>{
      const b=s<0?1:q(1,0);
      const z=q(0,5.14)+s*b*(1.63+2.86*r),h=q(6.52,7.42)-r*1.73;
      return [[z,h-1.88+.64*g],[z+s*b*.74,h-.84+.23*v],[z+s*b*1.06,h+.74*g],b*.21];
    });
  });
  for(const side of [-1,1]){
    const face=side*profile+.55*front+.11;
    if(face<0)continue;
    place(c,point(4.66,3.41,5.65*side),tilt,()=>{
      c.scale(side*cue(face,0,.31),1);
      cut(c,'M-2.02-1.88Q.29-3.41 2.79-1.17Q.94-1.96-.36-1.19Z',.25,p.mid,p.dark);
      cut(c,'M-2.29-.66Q-.25-2.23 2.07-.18Q.08 2.13-2.29-.66Z',.31,p.dark,p.dark);
      oval(c,.45,-.09,1.04,1.04*(1-blink),0,p.gold);
      oval(c,.61,-.22,.73,.81*(1-blink),0,p.dark);
      oval(c,.9,-.61,.36,.32*(1-blink),0,p.shine);
      if(blink>0){
        c.globalAlpha=blink;
        cut(c,'M-2.39-1.49H2.48V1.1H-2.4Z',0,p.back);
        cut(c,'M-2-.24Q-.28 .8 2.31-.12',.43,null,p.dark);
      }
      cut(c,'M-2.53 .64Q-1.65 1.34 .15 1.64M-2.91 1.35L-1.29 2.15',.22,null,p.mid);
    });
    place(c,point(11.09,-2.87,3.3*side),tilt,()=>{
      for(const [x,y] of [[.3,-.44],[-1.07,.35],[1.46,.48]])oval(c,x,y,.22,.2,0,p.dark);
    });
  }
  place(c,nose,tilt,()=>{
    cut(c,'M-2.63-.28Q-2.99-2.01-.91-2.23Q2.61-2.61 2.84-.62Q3.09 .94 1.23 1.81Q-.16 2.53-1.36 1.67Q-2.6 1.03-2.63-.28Z',.36,p.dark);
    cut(c,'M-1.95-.96Q-1.41-1.72-.09-1.62M.39-1.61L1.02-1.48M.03 .61L.04 1.46',.33,null,p.cream);
    cut(c,'M-1.97 .17Q-1.59-.26-1.04 .48M1.27 .33Q1.5-.35 2 .03',.36,null,p.fine);
  });
}

// Cut the foreground only once after inking the figure. Reuse the
// boardwalk contour, reversing its visible area with an even-odd fill.
let foliage;
function leaves(c){
  if(!foliage){
    foliage=new Path2D();
    foliage.rect(0,860,887,914);
    border({clip:path=>foliage.addPath(path)},0);
  }
  c.globalCompositeOperation='destination-out';
  c.fillStyle='#000';
  c.fill(foliage,'evenodd');
}

function dog(c,p,t){
  if(t<3||t>17.67)return;
  const d=watch(t);
  c.save();
  ground(c,p,d);
  plume(c,p,d,t);
  const legs=d.legs.slice().sort((a,b)=>b.root.z-a.root.z);
  const light=l=>cue(l.side*d.axis.f-(l.fore?.48:-.48)*d.axis.r,-.48,.48);
  for(const leg of legs)if(!leg.fore)limb(c,p,leg,light(leg));
  saddle(c,p,d);
  for(const leg of legs)if(!leg.fore)haunch(c,p,leg,leg.side*d.axis.f);
  for(const leg of legs)if(leg.fore)limb(c,p,leg,light(leg));
  bib(c,p,d);
  portrait(c,p,d);
  if(t<6.16||t>15.43)leaves(c);
  c.restore();
}
// The brass ball is 14.6 drawing units across. Each foot has its own
// contact point on the arc. The knees yield only after those toes land.
const touch=3.06,launch=12.97,unit=655/355;
const sides=[-1,1];
const cap=x=>7.3-Math.sqrt(Math.max(0,7.3*7.3-x*x));
export function flight(t){
  const inbound=Math.max(0,touch-t),out=Math.max(0,t-launch);
  const pass=253*(inbound<.86?inbound*inbound/1.72:inbound-.43);
  const reach=out*(108+74*out);
  const push=5.46*cue(t,launch-.18,launch);
  const x=pin.x+pass-reach-push;
  const z=355+.224*pass-.084*reach;
  const s=655/z;
  const lower=pulse(t,touch-.74,touch,launch,launch+.46);
  const brace=pulse(t,touch-.15,touch,touch+.02,touch+.55)+pulse(t,launch-.35,launch-.05,launch,launch+.25);
  const squat=4.32*pulse(t,touch,touch+.16,touch+.2,touch+.63)+4.66*pulse(t,launch-.69,launch-.34,launch-.28,launch-.038);
  const look=pulse(t,5.84,6.23,8.38,8.96)+.67*pulse(t,9.31,9.57,10.03,10.41)+.34*pulse(t,11.36,11.54,11.89,12.36);
  const call=pulse(t,6.36,6.49,6.54,6.71);
  const blink=pulse(t,8.42,8.5,8.54,8.61)+pulse(t,11.16,11.23,11.25,11.31);
  const spread=1-cue(t,touch+.07,touch+.69)+cue(t,launch-.57,launch-.08);
  const beat=t<touch+1.2?(t-touch+.21)*tau*2.45:(t-launch+.128)*tau*2.31;
  const work=spread*(1-pulse(t,.08,.81,1.67,2.04)-cue(t,launch+1.58,launch+2.18));
  const bank=spread*(.23*sin(2.37*t)*pulse(t,0,.34,1.71,2.38)+.15*cue(t,launch+.75,launch+1.97));
  const pitch=.26*pulse(t,2.17,2.91,3.07,3.72)+.29*pulse(t,12.43,12.93,13.17,13.98)-.082*look;
  const level=19.41-squat+1.08*brace-.46*look;
  const approach=175*cue(inbound,0,3.25);
  const climb=132*(1-Math.exp(-1.22*out))+15.4*out;
  const y=pin.y-level*s-approach-climb+1.87*work*sin(beat-.4)*(1-lower);
  const yaw=PI-.16-.074*look-.146*spread-.139*cue(t,13.31,14.37);
  const body={x:(x-455)/s,y:156-(y-1210)/s,z};
  const feet=sides.map(side=>{
    const dx=side*2.41;
    return {side,x:x+mix((11.7+side*1.21)*s,dx+push,lower),y:y+mix(5.76*s,level*s+cap(dx),lower)};
  });
  return {x,y,s,z,body,yaw,pitch,feet,blink,lower,squat,look,call,spread,beat,work,bank};
}

// Humerus, forearm and outer primaries rotate in sequence. In the
// folded wing the wrist comes back alongside the front of the breast.
export function feathers(a,side){
  const {body,beat,bank,spread:q,work,yaw,pitch}=a;
  const axis=heading(yaw);
  const at=(P,d,f,h)=>move(P,axis,d*side,f*cos(pitch)-h*sin(pitch),f*sin(pitch)+h*cos(pitch));
  const bone=(P,r,angle,elevation)=>at(P,r*cos(angle)*cos(elevation),r*sin(angle)*cos(elevation),r*sin(elevation));
  const shoulder=at(body,5.4,4.3,4.67);
  const elbow=bone(shoulder,16.7,mix(-1.5,-.35,q),mix(-.13,.27,q)+.78*work*sin(beat)+side*bank);
  const wrist=bone(elbow,17.9,mix(1.49,.43,q),mix(.08,.19,q)+.99*work*sin(beat-.61)+side*bank);
  const hand=bone(wrist,36.8,mix(-1.52,-.38,q),mix(-.092,.11,q)+1.06*work*sin(beat-1.06)+side*bank);
  return {shoulder,elbow,wrist,hand};
}

// A feather keeps a little thickness when it turns edge on.
function vane(c,p,A,B,width,fill,arc,primary=false){
  const [x,y]=A,[tx,ty]=B;
  const d=hypot(tx-x,ty-y)||1,u=(ty-y)/d,v=(x-tx)/d;
  const w=Math.min(width,d*.37),a=arc*w;
  const xy=(t,h)=>[mix(x,tx,t)+u*h,mix(y,ty,t)+v*h];
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(...xy(.18,a+w*.92),...xy(.74,a+w*1.36),...xy(.94,w*.46));
  c.quadraticCurveTo(...xy(1.02,w*.07),tx,ty);
  c.bezierCurveTo(...xy(.87,a-w*.96),...xy(.29,a-w*.87),x,y);
  finish(c,fill,primary?.29:.22);
  c.beginPath();
  c.moveTo(...xy(.22,-.21*w));
  c.quadraticCurveTo(...xy(.64,a),...xy(.94,-.09*w));
  finish(c,null,primary?.19:.16,primary?p.mid:p.fine);
  if(primary){
    const tip=xy(.95,.1);
    oval(c,...tip,.7,.49,0,p.pale);
  }
}
function wing(c,p,a,side){
  const local=P=>{
    const m=screen(P);
    return [(m.x-a.x)/a.s,(m.y-a.y)/a.s];
  };
  const [S,E,W,T]=Object.values(feathers(a,side)).map(local);
  const q=a.spread;
  const near=side>0;
  const blend=(A,B,t)=>[mix(A[0],B[0],t),mix(A[1],B[1],t)];
  const plus=(A,x,y)=>[A[0]+x,A[1]+y];
  const curve=(A,B,D,t)=>blend(blend(A,B,t),blend(B,D,t),t);
  const bone=u=>curve(S,blend(plus(S,1,-.7),E,q*.62),W,u);
  const inner=plus(S,mix(13.5,17,q),mix(6.3,2.23,q));
  const outer=plus(W,mix(24,17.6,q),mix(5.1,3.77,q));
  const aft=u=>curve(inner,blend(plus(S,20,9.12),plus(E,16.2,3.21),q),outer,u);
  // Long, dark primaries overlap the outer knuckle. Their ivory tips
  // sweep out as the elbow and wrist part.
  for(let i=0;i<8;i++){
    const u=i/7;
    const V=curve(T,plus(blend(W,T,.68),mix(9,12.42,q),mix(3.45,1.27,q)),outer,u);
    vane(c,p,plus(blend(W,T,.18*(1-u)),0,u*.81),V,1.52+2.55*q,p.dark,.08,true);
  }
  for(let i=11;i>=0;i--){
    const u=i/11;
    vane(c,p,bone(u),aft(u),1.8+q*1.42,near?p.mid:p.back,.27);
  }
  const base=near?p.cream:p.mid;
  for(let i=9;i>=0;i--){
    const u=i/9;
    const r=bone(u),v=blend(r,aft(u),.69+.06*cos(i*2.37));
    vane(c,p,r,v,2.21+1.19*q,base,-.15);
  }
  // The leading edge rolls over the bases of the smaller coverts.
  const apex=blend(plus(S,4.8,-5.11),plus(E,-2.5,-1.7),q);
  const knob=plus(W,-1.77,-1.64);
  const end=plus(blend(W,T,.29),1.13,.59);
  c.beginPath();c.moveTo(...plus(S,-2.31,-.61));
  c.quadraticCurveTo(...apex,...knob);
  c.quadraticCurveTo(...blend(knob,end,.69),...end);
  c.quadraticCurveTo(...blend(aft(.91),W,.56),...blend(aft(.51),bone(.51),.52));
  c.bezierCurveTo(...blend(aft(.23),S,.52),...plus(S,-4.34,4.82),...plus(S,-2.31,-.61));
  finish(c,base,.35);
  c.save();c.clip();
  fibres(c,p.fine,24,(u,v,g)=>{
    const s=curve(S,apex,knob,u),e=blend(s,aft(u),.61);
    return [blend(s,e,.19+.16*g),plus(blend(s,e,.48),.92*v,.24*g),e,.24];
  });
  c.restore();
}

function web(c,p,a,leg){
  const side=leg.side,q=a.lower;
  const end={x:(leg.x-a.x)/a.s,y:(leg.y-a.y)/a.s};
  const root={x:side*1.15-3.45,y:4.68};
  const heel=joint(root,end,7.14,10.91,1);
  function trace(width,ink){
    c.beginPath();c.moveTo(root.x,root.y);c.lineTo(heel.x,heel.y);c.lineTo(end.x,end.y);
    finish(c,null,width,ink);
  }
  trace(1.33,p.ink);trace(.71,p.gold);
  oval(c,heel.x,heel.y,.76,.68,.26,p.gold);
  const dx=side*2.41;
  at(c,end.x,end.y,PI*(1-q),()=>{
    const atToe=(x,h=0)=>[x,(cap(dx+x*unit)-cap(dx))*q/unit+h];
    c.beginPath();c.moveTo(...atToe(.81,.22));
    c.quadraticCurveTo(...atToe(-1.84,.05),...atToe(-2.17,.74));
    c.quadraticCurveTo(...atToe(-3.12,.35),...atToe(-2.67,-.23));
    c.quadraticCurveTo(...atToe(-1.61,-1.54),...atToe(.12,-.64));
    c.quadraticCurveTo(...atToe(1.51,-.67),...atToe(2.52,.19));
    c.lineTo(...atToe(1.08,.06));c.closePath();finish(c,p.gold,.39);
    c.beginPath();c.moveTo(...atToe(-.17,-.45));
    c.quadraticCurveTo(...atToe(-1.51,-.44),...atToe(-2.56,.38));
    finish(c,null,.28);
  });
}

function mantle(c,p,a){
  const h=a.look;
  const hx=-14.11-1.63*h-3.6*a.spread;
  const hy=-11.4+2.7*h+5.87*a.spread;
  c.beginPath();c.moveTo(hx-4,hy);
  c.bezierCurveTo(hx-3.87,hy-6.14,hx+2.09,hy-8.18,hx+5.84,hy-4.39);
  c.bezierCurveTo(hx+8.1,hy-2.1,-8.06,-8.27,-2.51,-8.36);
  c.quadraticCurveTo(6.71,-8.91,18.81,.94);
  c.quadraticCurveTo(13.31,6.61,3.71,8.37);
  c.bezierCurveTo(-5.29,10.15,-12.71,8.56,-15.16,2.29);
  c.bezierCurveTo(-16.84,-2.97,hx-3.2,hy+6.24,hx-4,hy);
  c.closePath();finish(c,p.pale,.62);
  c.save();c.clip();
  fibres(c,p.fine,54,(u,v,g)=>[
    [mix(-16.28,10,u),1.08+3.63*v],
    [mix(-15.69,14.71,u),7.01+.77*g],
    [mix(-11.31,19,u),9.46+1.59*g],.31
  ]);
  fibres(c,p.mid,21,(u,v,g)=>[
    [hx-.71+2.82*u,hy+1.87+2.56*v],
    [hx+4.1,hy+3.23*u+g],
    [hx+6.03,hy+4.21*u+3.16*v],.24
  ]);
  c.restore();
  at(c,hx,hy,-.71*h-.95*a.pitch-.09*a.spread,()=>{
    at(c,-3.57,.03,-.21*a.call,()=>{
      cut(c,'M-.31 .37Q-3.73 .13-8.92 1.38Q-6.06 2.19-4.18 2.36Q-1.81 2.8 .63 1.78Z',.41,p.gold);
      cut(c,'M-6.28 1.74L-4.67 1.94',.56,null,p.dark);
    });
    cut(c,'M-2.69-1.08C-4.72-1.09-6.83-1.22-9.7-.41Q-12.36 .18-12.54 1.36Q-9.17 .59-4.13 .92Q-3.41 .67-2.69-1.08Z',.43,p.gold);
    cut(c,'M-6.56-.13L-7.67 .08M-3.41 1.24L-1.55 .64M-2.51-2.08Q-.31-3.46 2.36-2.21',.31,null,p.dark);
    oval(c,-.82,-1.22,1.17,1.21,.31,p.gold,p.dark);
    oval(c,-.82,-1.22,.89,.88*(1-a.blink),0,p.dark);
    oval(c,-1.11,-1.59,.31,.26*(1-a.blink),0,p.shine);
  });
}

function bird(c,p,t){
  if(t>15.67)return;
  const a=flight(t);
  at(c,a.x,a.y,0,()=>{
    c.scale(a.s,a.s);
    wing(c,p,a,-1);
    for(const foot of a.feet)web(c,p,a,foot);
    at(c,0,0,a.pitch,()=>{
      engrave(c,'M8.52-3.47Q18.45-2.6 27.13-4.72L26.13-2.23L27.28-.68L26.68 .73Q20.63 1.82 10.64 4.96Z',p.cream,.48,[
        [8,.27,[11,-3,19,-2.53,28,-4.63],[10,3,18,2.83,27,.86]]
      ],p.fine);
      mantle(c,p,a);
    });
    wing(c,p,a,1);
  });
}

function draw(c,t,day){
  frame(c,encounter,day);
  const p=lamp[+day];
  c.strokeStyle=p.ink;
  bird(c,p,t);
  dog(c,p,t);
  c.restore();
}
function rest(t){
  for(const [a,b] of [[0,.72],[7.93,8.37],[10.48,11.13],[17.62,17.93]]){
    if(t>=a&&t<b)return b-t;
  }
  return 0;
}
export const encounter={name:'encounter',place:'pier',top:982,height:704,duration:17.93,draw,rest};
