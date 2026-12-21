const ease = x => x < 0 ? 0 : x > 1 ? 1 : x*x*(3-2*x);
const pivot = (x, y, move) => `translate(${x}px,${y}px) ${move} translate(${-x}px,${-y}px)`;

function sphere(t, set) {
  const swing = 18*ease(t/.42) - 20*ease((t-.42)/.4) + 2*ease((t-.82)/.18);
  set('meridian', `rotate(${swing}deg)`);
}

function distil(t, set) {
  const fall = Math.max(0,(t-.2)/.36);
  const drop = t < .56 ? 1 : ease((t-.63)/.37);
  const pull = t < .56 ? .22*ease(t/.2) - .5*ease(fall) - .30*ease((fall-.9)/.1) : 0;
  const dy = t < .56 ? 58*fall*fall : 0;
  const ring = Math.max(0,(t-.52)/.48);
  set('drop', pivot(219,117,`translateY(${dy}px) scale(${drop*(1-pull/2)},${drop*(1+pull)})`));
  set('ripple', pivot(218,185,`scaleY(${1+.30*Math.sin(9*ring)*(1-ring)**2})`));
}

function pennant(t, set) {
  const y = [21,29.4,20.6,21.6,34.2];
  const dy = y.map((_,i) => 2.45*i*Math.sin(Math.PI*t)*Math.sin(10*t-1.52*i));
  // Each column shares its neighbours' two edge positions. (11,5) is
  // normal to the sloping hoist, which stays pinned to the pole.
  for (let i = 0; i < 4; i++) {
    const slope = (dy[i+1]-dy[i]) / (-220+5*(y[i+1]-y[i]));
    const shift = dy[i] - slope*(11*(251-20*i)+5*y[i]);
    set('fold'+i,`matrix(1,${11*slope},0,${1+5*slope},0,${shift})`);
  }
}

function loom(t, set) {
  const lift = ease(t/.23) - ease((t-.74)/.23);
  const travel = ease((t-.16)/.67);
  const shown = ease((t-.16)/.13) - ease((t-.70)/.13);
  const x = 42+129*travel;
  const width = Math.min(1,(x-34)/24,(178-x)/24);
  set('heddles',`translateY(${-10*lift}px)`);
  set('shuttle',`translate(${x}px,${115+13*travel}px) rotate(6deg) scaleX(${width})`);
  set('bobbin',shown);
}

const cuts = {
  'turboquant': [sphere, 980],
  'quantization-aware-distillation-for-qwen-2512': [distil, 940],
  'waterloo-intern-head-of-infra': [pennant, 900],
  'matrix-multiplication-on-blackwell-part-2': [loom, 880]
};

export function play(svg, slug, enabled) {
  if (!enabled()) return;
  const [draw, duration] = cuts[slug];
  const marks = new Set();
  const start = performance.now();
  function set(key, value) {
    marks.add(key);
    svg.style.setProperty('--cut-'+key, value);
  }
  function frame(now) {
    const t = (now-start) / duration;
    if (t >= 1 || !enabled()) {
      for (const key of marks) svg.style.removeProperty('--cut-'+key);
      return;
    }
    if (t >= 0) draw(t, set);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
