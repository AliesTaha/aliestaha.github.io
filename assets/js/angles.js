// The angles of PolarQuant, level by level. Real vectors of 128 random numbers
// go through the algorithm of the article: pair, keep the angle, pass the radius
// on. One angle of each vector is drawn at every level, as a needle and as a dot
// stacked on the rim. The line over the dots is the known distribution.
import { slide, sheet, still, mix, ease, clamp } from './slide.js';
const N = 216, TOP = 7, DEG = Math.PI / 180, DOT = 5.2, W = 640, H = 424;
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const held = level => 2 ** (level - 1);

function sample() { // offsets from 45°, in degrees, sorted at each level
  const at = Array.from({ length: TOP }, () => new Float64Array(N));
  for (let v = 0; v < N; v++) { let r = Array.from({ length: 128 }, normal);
    for (let level = 0; level < TOP; level++) { const pick = Math.floor(Math.random() * r.length / 2), next = [];
      for (let j = 0; j < r.length; j += 2) { if (j === 2 * pick) at[level][v] = ((Math.atan2(r[j + 1], r[j]) / DEG - 45 + 540) % 360) - 180; next.push(Math.hypot(r[j], r[j + 1])); }
      r = next; } }
  return at.map(level => level.sort());
}
// f(θ) ∝ sin(2θ)^(k-1) for radii that each hold k numbers.
function law(k) { const n = 720; let sum = 0, square = 0; for (let i = 0; i < n; i++) { const d = (i + .5) / n * 90 - 45, f = Math.cos(2 * d * DEG) ** (k - 1); sum += f; square += f * d * d; } return { peak: 1 / (sum * 90 / n), spread: Math.sqrt(square / sum) }; }
const frame = L => { const t = ease(clamp(L - 1, 0, 1)); return { y: mix(212, 398, t), R: mix(132, 202, t) }; };
const pitch = R => DOT / (R + 7) / DEG;
function stack(angles, level) { const b = pitch(frame(level).R), count = new Map(); return Array.from(angles, a => { const bin = Math.round(a / b), n = count.get(bin) || 0; count.set(bin, n + 1); return [bin * b, n]; }); }

export function mount(reader, signal) {
  const figure = reader.querySelector('figure.angles'); if (!figure || figure.querySelector('canvas')) return;
  figure.innerHTML = `<div class="plate-title">Angles, level by level</div><canvas role="img" data-pull></canvas><div></div>
    <div class="slide-read"><span></span><span></span><button type="button">New vectors</button></div>`;
  const canvas = figure.querySelector('canvas'), [numbers, spread] = figure.querySelectorAll('.slide-read span'), laws = Array.from({ length: TOP }, (_, i) => law(held(i + 1)));
  const deal = () => { const angles = sample(); return { angles, stacks: angles.map((a, i) => stack(a, i + 1)) }; };
  let now = deal(), was = null, turn = 1, L = 1;

  function place(book, i) { // where needle i stands between two levels
    const a = Math.min(TOP - 1, Math.floor(L)) - 1, t = ease(L - 1 - a), [p, m] = book.stacks[a][i], [q, n] = book.stacks[a + 1][i];
    return [mix(book.angles[a][i], book.angles[a + 1][i], t), mix(p, q, t), mix(m, n, t)];
  }
  function draw(at) {
    L = at; const page = sheet(canvas, W, H); if (!page) return; const { pen, big } = page, { y, R } = frame(L), full = 1 - ease(clamp((L - 1) * 1.6, 0, 1)), shut = 1 - full; pen.save(); pen.translate(W / 2, y); pen.lineCap = 'round';
    const to = (d, r) => [r * Math.sin(d * DEG), -r * Math.cos(d * DEG)], line = (d, a, b) => { pen.moveTo(...to(d, a)); pen.lineTo(...to(d, b)); };
    // paper furniture: the rim, its marks, and the 45° line
    pen.strokeStyle = '#6f6358'; pen.lineWidth = 1; pen.globalAlpha = .75; const reach = mix(180, 45, ease(clamp(L - 1, 0, 1))); pen.beginPath(); pen.arc(0, 0, R, (-90 - reach) * DEG, (-90 + reach) * DEG); pen.stroke();
    pen.beginPath(); for (let d = -45; d <= 45; d += 15) line(d, R - (d % 45 ? 5 : 9), R); pen.stroke();
    pen.font = `italic ${16 * big}px Alegreya, Georgia, serif`; pen.fillStyle = '#594939'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    for (const [d, name, a] of [[-45, '0°', 1], [45, '90°', 1], [135, '180°', full], [-135, '270°', full]]) { if (a < .02) continue; pen.globalAlpha = a; const [x, z] = to(d, R + mix(48, 22, shut) * mix(1, big, shut)); pen.fillText(name, x, z + shut * 9); if (Math.abs(d) > 90 && reach > 136) { pen.beginPath(); line(d, R - 9, R); pen.stroke(); } }
    // needles
    const spots = []; for (let i = 0; i < N; i++) { let q = place(now, i); if (was) { const o = place(was, i), t = ease(turn); q = q.map((v, j) => mix(o[j], v, t)); } spots.push(q); }
    pen.globalAlpha = 1; pen.lineWidth = .8; for (const [d] of spots) { const run = pen.createLinearGradient(0, 0, ...to(d, R - 11)); run.addColorStop(0, '#5f554c1c'); run.addColorStop(1, '#5f554c70'); pen.strokeStyle = run; pen.beginPath(); line(d, 9, R - 11); pen.stroke(); } pen.strokeStyle = '#5f554c';
    pen.globalAlpha = 1; pen.fillStyle = '#f3eee4'; pen.beginPath(); pen.arc(0, 0, 7, 0, 7); pen.fill(); pen.lineWidth = 1.2; pen.stroke(); pen.fillStyle = '#5f554c'; pen.beginPath(); pen.arc(0, 0, 2, 0, 7); pen.fill();
    // each angle again, as a dot on the rim
    pen.fillStyle = '#b35d3e'; pen.globalAlpha = .88; pen.beginPath(); for (const [, d, n] of spots) { const [x, z] = to(d, R + 7 + n * DOT); pen.moveTo(x + 2.05, z); pen.arc(x, z, 2.05, 0, 7); } pen.fill();
    // the distribution, known before any vector is seen
    const k = 2 ** (L - 1), { peak } = law(k), scale = N * pitch(R) * peak * DOT, known = ease(clamp((L - 1.55) / .4, 0, 1)); if (known > .02) { pen.globalAlpha = known; pen.strokeStyle = '#362b22'; pen.lineWidth = 1.5; pen.beginPath(); for (let d = -45; d <= 45; d += .5) pen.lineTo(...to(d, R + 4.5 + scale * Math.max(0, Math.cos(2 * d * DEG)) ** (k - 1))); pen.stroke(); }
    pen.restore();
  }
  function tell(level) {
    const k = held(level), what = k === 1 ? 'Raw coordinates' : `Each radius summarizes ${k}`, where = level === 1 ? 'any angle, 0° to 360°' : `typically ${laws[level - 1].spread.toFixed(1)}° from 45°`;
    numbers.textContent = what; spread.textContent = where; canvas.setAttribute('aria-label', `${N} angles at level ${level}: ${where}`); return `Level ${level}. ${what}, ${where}`;
  }
  function settle(t) { if (!was) return false; was.t0 ??= t; turn = Math.min(1, (t - was.t0) / 700); if (turn < 1) return true; was = null; return false; }
  const line = slide(figure, figure.children[2], { max: TOP, label: 'Level', draw, tell, frame: settle, signal });
  figure.querySelector('button').addEventListener('click', () => { const old = now; now = deal(); if (!still()) { was = old; delete was.t0; turn = 0; } line.wake(); }, { signal });
}
