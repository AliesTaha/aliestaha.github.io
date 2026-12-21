// The glass and brass share one drawing. Width and height vary separately
// as the line of lamps disappears around the bend in the pier.
const quays={
  clock:[45.6,174.7,297.4,422.6,546.8,676.1,814.8].map(x=>[x,1396.4,12,12.2]),
  pier:[
    [105,1009.5,49,47],[209,1074.6,29,30],[282.6,1111,21,22],
    [343.5,1137.9,16,17],[395,1155.3,12,13],[438.4,1166.1,10,11],
    [487.4,1175.4,8.4,9.5],[529.3,1181,7.4,8],[565.3,1186.2,6,7],
    [598,1190.6,5.6,6.6],[628.5,1196,5.1,6],[657,1199,4.6,5.4]
  ]
};
const ns='http://www.w3.org/2000/svg';
let serial=0;
function el(name,attributes,parent) {
  const node=document.createElementNS(ns,name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
  if(parent)parent.append(node);
  return node;
}

function mantle(parent,id) {
  const frame=el('g',{id,'stroke-linejoin':'round','stroke-linecap':'round'},parent);
  function cut(d,fill,stroke,width=1,opacity=1) {
    el('path',{d,fill,stroke,'stroke-width':width,opacity},frame);
  }
  cut('M-24 -23L-15 -25H15L24 -23L15 23L8 24H-8L-15 23Z','#c88a47','#513821',.95,.31);
  cut('M-22 -21L-16 -23L-10 21H-14ZM22 -21L16 -23L10 21H14Z','#f3b76b','#edb76a',.63,.57);
  cut('M-13 -23H13L8 23H-8Z','#ffde97','#543723',1.2,.38);
  cut('M-11 -19L11 -20L9 16L3 21H-5L-9 16Z','#ffe5b0','none',1,.38);
  let hatch='';
  for(let i=0;i<22;i++) {
    const x=-12+i*1.12+.25*Math.sin(i*2);
    const depth=2.1+Math.abs(i-11)*.97+1.44*Math.sin(i*4.1);
    hatch+='M'+x.toFixed(2)+' -22l'+(1.2+.85*Math.cos(i)).toFixed(2)+' '+depth.toFixed(2);
    if(i%2===0)hatch+='M'+(x*.61).toFixed(2)+' 21l1.2 -'+(3+Math.abs(x)*.34).toFixed(2);
  }
  cut(hatch,'none','#8d552f',.48,.62);
  cut('M-21 -18l6 17m-4 -19l5 14m-3 -13l2 4M21 -20l-5 12m4 -13l-4 9M-15 17l1 -4m-2 1l1 -6m29 9l-1 -6m3 3l-1 -6','none','#7c431d',.58,.68);
  cut('M-15 -23L-8 23M15 -23L8 23M-24 -23L-15 -25H15L24 -23M-14 23H14','none','#543722',1.21,.76);
  cut('M-22 -20L-14 20M-13 -22L-6.6 22M16.7 -21L10.5 20M-16 -27H15','none','#ffda99',.79,.83);
  cut('M-6 22Q-1 17 -2 12L2 12Q1 17 6 22Z','#a26935','#764727',.78,.73);
  cut('M-2 14L-4 7Q-6.9 -5 -.4 -12Q5.6 -6 3.5 8L2 14Z','#fff7cd','none',.5,.72);
  cut('M-3 11Q-4 5 -3 2M-3 -1Q-4 -5 0 -12M2 -9Q5 -4 3 1M2.5 6L2 13M-1 9l-.4 -6M1 8l.5 -7','none','#dd9645',.61,.57);
  cut('M-.5 8Q-1.3 1 .7 -4M0 1L2 -3','none','#fffce3',1.2,.86);
  cut('M-3 14H3M-3 16H3M-4 20H4','none','#ffe1a8',.84);
}

function paving(parent,x,y,sx,sy,seed) {
  let d='';
  for(let i=0;i<34;i++) {
    const t=(i+1)/36;
    const dx=Math.sin(31.82*i+seed)*Math.sin(t*Math.PI);
    const left=x+dx*sx*.82;
    const width=(.25+.64*Math.sin(i*28.7)**2)*sx*(1-Math.abs(dx));
    const v=y+sy*t;
    d+='M'+left.toFixed(1)+' '+v.toFixed(1)+'l'+width.toFixed(1)+' -.5l-'+(width*.88).toFixed(1)+' 1.1Z';
  }
  el('path',{d,fill:'#ffce81',opacity:'.55'},parent);
}

export function lamps(print) {
  const place=print.dataset.place;
  const posts=quays[place];
  if(!posts)return;
  const old=print.querySelector('.lamplight');
  if(print.dataset.stock!=='night'){old?.remove();return;}
  if(old)return;
  const id='lamp-glass-'+(++serial);
  const svg=el('svg',{class:'lamplight',viewBox:'0 0 887 1774','aria-hidden':'true'});
  mantle(el('defs',{},svg),id);
  for(const [i,[x,y,w,h]] of posts.entries()) {
    const pool=el('g',{'class':'lantern',style:'--lamp:'+i},svg);
    el('use',{href:'#'+id,opacity:(.72+.14*Math.cos(i*4.71)).toFixed(2),transform:'translate('+x+' '+y+') scale('+w/48+' '+h/48+')'},pool);
    if(place==='clock')paving(pool,x-6,1469,34,10,i);
  }
  if(place==='pier') {
    for(const [i,[x,y,sx,sy]] of [[141,1422,88,58],[224,1328,42,34],[283,1301,31,18],
      [345,1281,23,14],[398,1266,19,12]].entries())paving(svg,x,y,sx,sy,i);
  }
  print.insertBefore(svg,print.querySelector('canvas[data-scene]'));
}
