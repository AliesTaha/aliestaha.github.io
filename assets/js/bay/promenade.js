import { reader, readingTime, nextGesture } from './reader.js';
import { companions } from './companion.js';
import { walker, stride } from './walker.js';

// Coordinates in the clock tower plate. Keep the moving surface shallow
// so a few pen strokes never require a repaint of the entire skyline.
const lamps = [45,175,297,422,547,676,814];
const top = 1370;
const floor = 1475;
const width = 887, height = 117;

const durations = {alone:16, dog:23, reader:readingTime};
function lightAt(x) {
  const nearest = Math.min(...lamps.map(lamp => Math.abs(x-lamp)));
  return Math.exp(-((nearest/24)**2));
}

export function draw(ctx,seconds,day,story) {
  const x = width + 28 - seconds * (width+56) / durations.alone;
  const phase = (width + 28 - x) / stride;
  ctx.clearRect(0,0,width,height);
  ctx.save();
  ctx.beginPath();
  // Walk behind the base of the palm, in front of the rail and bench.
  ctx.moveTo(0,0);
  ctx.lineTo(843,0);
  ctx.lineTo(839,98);
  ctx.lineTo(829,112);
  ctx.lineTo(0,117);
  ctx.clip();
  ctx.translate(0,floor-top);
  if (story === 'reader') {
    reader(ctx,seconds,day);
  } else if (story === 'dog') {
    companions(ctx,seconds,day,lightAt);
  } else {
    ctx.translate(x,0);
    ctx.scale(-1,1);
    walker(ctx,phase,day,lightAt(x));
  }
  ctx.restore();
}

export const walks = Object.entries(durations).map(([name,duration])=>({
  name, place:'clock', top, height, duration, draw,
  rest:name==='reader'?nextGesture:null
}));
