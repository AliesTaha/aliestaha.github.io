// Move the engraved marks in place. All distances refer to the original plates.
const map = document.querySelector('.chart-plate');
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
const byId = id => document.getElementById(id);
const { sin, cos, PI } = Math;
const bound = t => Math.max(0, Math.min(t, 1));
const ease = t => bound(t) ** 2 * (3 - 2 * bound(t));
const turn = (node, transform) => node.setAttribute('transform', transform);

function bridge(t) {
  const sloop = byId('bay-packet');
  turn(sloop, 'translate(' + (96 + 150*t) + ' ' + (190 + .5*sin(PI*7*t)) + ') scale(.4) rotate(' + 2.4*sin(PI*5*t) + ' 30 0)');
  sloop.setAttribute('opacity', ease(t/.12) - ease((t-.86)/.14));
}

function oak(t) {
  // A leaf comes down on the open page.
  const leaf = byId('oak-leaf');
  const fall = ease(t / .82);
  const x = 111 + 16*fall - 13*sin(PI*3*fall);
  const y = 100 + 58*fall - 2*sin(4*PI*fall);
  const roll = 20 + 49*cos(PI*3*fall) - 42*fall;
  turn(leaf, 'translate(' + x + ' ' + y + ') rotate(' + roll + ') scale(' +
    (.62+.51*cos(4*PI*fall)) + ' 1.08)');
  leaf.setAttribute('opacity', ease(t/.1) - ease((t-.81)/.19));
}

function whale(t) {
  // One slow breath at the surface.
  const swell = sin(PI*t);
  turn(byId('whale-body'), 'translate(0 ' + -2.2*swell*sin(PI*2*t) + ') rotate(' + -2*sin(2*PI*t)*swell + ' 77 58)');
}

const gestures = { bridge:[bridge,5200], oak:[oak,2600], whale:[whale,3200] };
const disabled = () => still.matches || root.hasAttribute('data-still') || document.hidden;
let frame, current;
function reset() {
  cancelAnimationFrame(frame);
  if (current) current(0);
  current = null;
}
function play(name) {
  if (disabled() || !gestures[name]) return;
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
  const view = new IntersectionObserver(reports => { const entry = reports.at(-1);
    if (!entry.isIntersecting && !document.querySelector('.chart-list > section:target')) reset();
  });
  view.observe(map);
}

// On touch screens there's no hover. One breath as the bay comes into view,
// never on a deep link below it or at the expense of a reader's gesture.
if ('IntersectionObserver' in window && matchMedia('(hover: none)').matches) {
  const whale = map.querySelector('.chart-whale');
  let breath;
  const sight = new IntersectionObserver(reports => { const entry = reports.at(-1);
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
