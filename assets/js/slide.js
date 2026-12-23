// The line with numbered stops under a figure one can move. It glides between
// stops, answers the keyboard, and lets the drawing above it be pulled too.
export const mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => calm.matches;

// draw(v) paints; tell(stop) writes the words and returns them for a screen
// reader; frame(time) says whether something else is still moving.
export function slide(figure, line, { max, value = 1, label, draw, tell, frame = () => false, rest = () => {}, signal }) {
  const on = (node, type, run) => node.addEventListener(type, run, { signal });
  line.className = 'slide'; line.innerHTML = `<input type="range" min="1" max="${max}" step="any" aria-label="${label}"><div class="slide-stops" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<span data-stop="${i + 1}">${i + 1}</span>`).join('')}</div>`;
  const range = line.querySelector('input'), stops = [...line.querySelectorAll('[data-stop]')]; let at = value, raf = 0, glide = null, said = 0, grab = null;
  function show(v) { at = clamp(v, 1, max); range.value = at; line.style.setProperty('--at', (at - 1) / (max - 1)); const stop = Math.round(at); if (stop === said) return; said = stop; range.setAttribute('aria-valuetext', tell(stop)); for (const s of stops) s.toggleAttribute('data-here', +s.dataset.stop === stop); }
  function step(t) { raf = 0; let more = false; if (glide) { glide.t0 ??= t; const u = Math.min(1, (t - glide.t0) / glide.ms); show(mix(glide.from, glide.to, ease(u))); if (u < 1) more = true; else { glide = null; rest(said); } } if (frame(t)) more = true; draw(at); if (more) wake(); }
  function wake() { raf ||= requestAnimationFrame(step); }
  function go(stop) { stop = clamp(Math.round(stop), 1, max); if (still()) { glide = null; show(stop); } else glide = { from: at, to: stop, ms: 260 + 260 * Math.min(3, Math.abs(stop - at)) }; wake(); }
  on(range, 'input', () => { glide = null; show(+range.value); wake(); });
  on(range, 'change', () => go(at));
  on(range, 'keydown', event => { const aim = glide ? glide.to : Math.round(at), to = { ArrowRight: aim + 1, ArrowUp: aim + 1, PageUp: aim + 1, ArrowLeft: aim - 1, ArrowDown: aim - 1, PageDown: aim - 1, Home: 1, End: max }[event.key]; if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return; event.preventDefault(); go(to); });
  for (const stop of stops) on(stop, 'click', () => go(+stop.dataset.stop));
  for (const canvas of figure.querySelectorAll('canvas[data-pull]')) {
    on(canvas, 'pointerdown', event => { if (!event.isPrimary || event.button) return; grab = { x: event.clientX, at }; canvas.setPointerCapture(event.pointerId); });
    on(canvas, 'pointermove', event => { if (!grab || !canvas.hasPointerCapture(event.pointerId)) return; glide = null; show(grab.at + (event.clientX - grab.x) / canvas.clientWidth * (max + .5)); wake(); });
    for (const type of ['pointerup', 'pointercancel']) on(canvas, type, event => { if (!grab) return; const tapped = type === 'pointerup' && Math.abs(event.clientX - grab.x) < 4; grab = null; const here = Math.round(at); go(tapped ? here >= max ? 1 : here + 1 : at); });
  }
  const size = new ResizeObserver(() => draw(at)); for (const canvas of figure.querySelectorAll('canvas')) size.observe(canvas);
  signal.addEventListener('abort', () => { size.disconnect(); cancelAnimationFrame(raf); });
  document.fonts?.load('italic 16px Alegreya').then(() => signal.aborted || draw(at)); show(value); draw(at);
  return { go, wake };
}
// A canvas at the screen's own resolution, in the drawing's own units.
export function sheet(canvas, W, H) { const box = canvas.clientWidth; if (!box) return null; const dpr = Math.min(3, devicePixelRatio || 1), w = Math.round(box * dpr), h = Math.round(w * H / W), pen = canvas.getContext('2d'); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } pen.setTransform(w / W, 0, 0, w / W, 0, 0); pen.clearRect(0, 0, W, H); return { pen, big: clamp(520 / box, 1, 1.6) }; }
