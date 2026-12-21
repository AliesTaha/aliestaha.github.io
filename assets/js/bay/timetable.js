import { pacific } from './hours.js';

// Relative chances at night, first light, commute, midday, dusk and late
// evening. These are rhythms for the illustration, not a transit feed.
const rhythms={
  alone:        [7,3,2,2,3,5],
  dog:          [0,6,5,2,5,3],
  reader:       [0,0,1,5,1,0],
  ferry:        [3,1,8,4,6,1],
  sloop:        [0,0,2,6,4,0],
  gull:         [1,2,3,4,3,1],
  blossom:      [0,0,2,1,0,0],
  migration:    [0,.18,.08,0,0,0],
  pelican:      [0,3,3,4,2,0],
  cyclist:      [0,3,7,4,3,1],
  runner:       [0,8,8,3,5,1],
  lookout:      [0,0,1,2,3,0],
  couple:       [0,0,1,4,7,5],
  arrival:      [0,0,2,3,5,2],
  photographer: [0,4,1,2,5,2],
  engineer:     [0,1,3,6,4,0],
  sealion:      [0,2,3,4,3,1],
  meteor:       [.032,.018,0,0,.015,.05],
  encounter:    [0,1,2,3,2,0],
  angler:       [0,7,4,3,2,0]
};
function shuffle(seed){
  // An edition every ten minutes. Visiting twice reveals the same
  // opening subject. All variation is local and needs no visitor ID.
  let x=seed|0;
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}

export function choose(names,history=[],now=new Date()){
  const {minute,weekend}=pacific(now);
  const watch=minute<300?0:minute<410?1:minute<600?2:minute<990?3:minute<1200?4:5;
  const edition=Math.floor(+now/600000);
  const seed=97*edition+7919*history.length;
  function weight(name){
    if(!rhythms[name])return 0;
    // The early watches have the same calendar date in the bay and UTC.
    if(name==='migration'&&(![2,3,8,9].includes(new Date(+now).getUTCMonth())||
      history.includes(name)||history[history.length-1]==='pelican'))return 0;
    if(name==='pelican'&&history[history.length-1]==='migration')return 0;
    let w=rhythms[name][watch];
    // The two morning visits are most likely during the spring bloom.
    if(name==='blossom'&&![1,2,3,4].includes(new Date(+now).getUTCMonth()))w*=.27;
    if(weekend){
      if(['ferry','cyclist'].includes(name))w*=.61;
      if(['couple','reader','sloop','photographer','lookout'].includes(name))w*=1.6;
    }
    return w;
  }
  let pool=names.filter(n=>weight(n)>0);
  const recent=history.slice(-Math.min(3,Math.max(0,pool.length-1)));
  const fresh=pool.filter(n=>!recent.includes(n));
  if(fresh.length)pool=fresh;
  let draw=pool.reduce((sum,n)=>sum+weight(n),0)*shuffle(seed);
  // Keep the crossing in the rotation even on quiet watches. The long
  // seated reading scene already takes up more than two minutes.
  const lastBoat=history.lastIndexOf('ferry');
  const ashore=history.slice(lastBoat+1);
  const allowance=lastBoat<0?2:watch===2?3:4;
  const due=pool.includes('ferry')&&(
    ashore.length>=allowance || ashore.includes('reader')
  );
  const name=due?'ferry':pool.find(n=>(draw-=weight(n))<0)||pool[0];
  const first=history.length===0;
  // Longer gaps after dark. Allow an unhurried first look at the print.
  const wait=first?(watch===0?16500:3200):[213000,48000,19000,27000,30000,62000][watch];
  return {name,wait:Math.round(wait*(.8+.47*shuffle(seed+31)))};
}
