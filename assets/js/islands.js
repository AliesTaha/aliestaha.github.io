// Move the engraved marks in place. All distances refer to the original plates.
const map = document.querySelector('.chart-plate');
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
const byId = id => document.getElementById(id);
const { sin, cos, PI } = Math;
const bound = t => Math.max(0, Math.min(t, 1));
const ease = t => bound(t) ** 2 * (3 - 2 * bound(t));
const turn = (node, transform) => node.setAttribute('transform', transform);

function mill(t) {
  // Exactly three spokes pass through the water.
  turn(byId('mill-spokes'), 'rotate(' + (ease(t) * 1080 / 14) + ' 139 154)');
}

function sphere(t) {
  // Project two parallel rims as they turn on the tilted axle.
  const spin = PI * ease(t);
  for (const r of [16, 19]) {
    const x = Math.max(.24, Math.abs(r * cos(spin) + 36 * sin(spin)));
    byId('arc-' + r).setAttribute('d', 'M-' + x + ' 0a' + x + ' 41 0 1 0 ' + 2*x +
      ' 0a' + x + ' 41 0 1 0-' + 2*x + ' 0Z');
  }
}

function bridge(t) {
  const ferry = byId('bay-packet');
  const swell = sin(PI*t);
  // The far bank and both piers are drawn over the departing ferry.
  turn(ferry, 'translate(' + (65 + 219*t) + ' ' + (168 - t*4 + .55*sin(PI*7*t)) + ')');
  ferry.setAttribute('opacity', .85 * (ease(t/.14) - ease((t-.84)/.16)));
  for (const [id, phase] of [['ship-near', 0], ['ship-far', 2.3]]) {
    const wave = PI*5*t + phase;
    const lift = -2.35*cos(wave)*swell;
    const pitch = 5.5*sin(wave)*swell;
    turn(byId(id), 'translate(0 ' + lift + ') rotate(' + pitch + ' 29 -4)');
  }
}

function oak(t) {
  const leaf = byId('oak-leaf');
  const fall = ease(t / .82);
  turn(byId('twig'), 'rotate(' + (5.5*sin(4*PI*t)*(1-t)**3) + ' 131 101)');
  const x = 111 + 16*fall - 13*sin(PI*3*fall);
  const y = 100 + 50*fall - 2*sin(4*PI*fall);
  const roll = 20 + 49*cos(PI*3*fall) - 42*fall;
  turn(leaf, 'translate(' + x + ' ' + y + ') rotate(' + roll + ') scale(' +
    (.62+.51*cos(4*PI*fall)) + ' 1.08)');
  leaf.setAttribute('opacity', ease(t/.1) - ease((t-.81)/.19));
}

function whale(t) {
  const plume = byId('plume');
  const spray = byId('spray');
  spray.setAttribute('opacity', ease(t/.15) - ease((t-.53)/.28));
  for (let i=0; i<spray.children.length; i++) {
    const age = bound((t-.08-.04*(i%3))/.64);
    const x = 32 + (i-3)*10*age;
    const y = 29 - (96+(i*17)%18)*age + 100*age**2;
    const angle = Math.atan2((i-3)*10,96+(i*17)%18-200*age)*180/PI;
    turn(spray.children[i], 'translate(' + x + ' ' + y + ') rotate(' + angle + ')');
  }
  const breath = ease(t/.25) - ease((t-.42)/.58);
  turn(plume, 'translate(32 33) scale(' + (1 + .16*breath) + ' ' + (1 + .33*breath) + ') translate(-32 -33)');
}

const gestures = { mill:[mill,1850], sphere:[sphere,1950], bridge:[bridge,4340], oak:[oak,2230], whale:[whale,1400] };
const disabled = () => still.matches || root.hasAttribute('data-still') || document.hidden;
let frame, current;
function reset() {
  cancelAnimationFrame(frame);
  if (current) current(0);
  current = null;
}
function play(name) {
  if (disabled()) return;
  const [draw, duration] = gestures[name];
  if (current === draw) return;
  reset();
  current = draw;
  const start = performance.now();
  let due = start;
  function step(now) {
    if (now - start >= duration || disabled()) return reset();
    if (now >= due) {
      draw((now - start)/duration);
      due = now + 30;
    }
    frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
}
for (const name of Object.keys(gestures)) {
  const target = map.querySelector('.chart-' + name);
  target.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') play(name);
  });
  target.addEventListener('focus', () => {
    if (target.matches(':focus-visible')) play(name);
  });
}
still.addEventListener('change', reset);
document.addEventListener('visibilitychange', reset);
window.addEventListener('pagehide', reset);
new MutationObserver(reset).observe(root, {attributes:true,attributeFilter:['data-still']});
if ('IntersectionObserver' in window) {
  const view = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !document.querySelector('.chart-list > section:target')) reset();
  });
  view.observe(map);
}

// On touch screens there's no hover. One breath as the bay comes into view,
// never on a deep link below it or at the expense of a reader's gesture.
if ('IntersectionObserver' in window && matchMedia('(hover: none)').matches) {
  const whale = map.querySelector('.chart-whale');
  let breath;
  const sight = new IntersectionObserver(([entry]) => {
    clearTimeout(breath);
    if (entry.intersectionRatio < .95) return;
    breath = setTimeout(() => {
      sight.disconnect();
      if (!current && !location.hash && !navigator.connection?.saveData) play('whale');
    }, 850);
  }, {threshold:.95});
  sight.observe(whale);
  window.addEventListener('pagehide', () => {
    clearTimeout(breath);
    sight.disconnect();
  }, {once:true});
}

// The overview and its larger prints share the same engraved SVG symbols.
function landfall() {
  const island = document.querySelector('.chart-list > section:target .island-print');
  if (island) play(island.dataset.plate);
}
window.addEventListener('hashchange', landfall);
for (const print of document.querySelectorAll('.island-print')) {
  print.addEventListener('pointerenter', () => play(print.dataset.plate));
}
landfall();
