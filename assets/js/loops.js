// Winding the loop of GLM5.4. The arithmetic is the article's own, per B200 GPU:
// 155 GB for weights and cache; 26 MB of cache per request and layer; 78 layers
// stored in ~110 GB; 28 more layers of their own weights add 37 GB (147 GB); a
// later pass with cache reuse adds 2 MB. Two passes give its 22, 16 and 3.
import { slide, sheet, still, mix, clamp } from './slide.js';
const TOP = 10, PRE = 26, LOOP = 28, CODA = 24, ROOM = 155, LAYER = .026, LOOPED = 110, OWN = 37, W = 640, H = 236, BASE = 186, R = 74;
const depth = n => PRE + CODA + LOOP * n;
const DESIGNS = [
  ['GLM5.4', n => LOOPED, n => LAYER * depth(1) + .002 * (n - 1)],
  ['Full-pass loop', n => LOOPED, n => LAYER * depth(n)],
  ['Non-looping', n => LOOPED + OWN * (n - 1), n => LAYER * depth(n)],
];
const INK = '#5f554c', RED = '#b35d3e';

export function mount(reader, signal) {
  const figure = reader.querySelector('figure.loops'); if (!figure || figure.querySelector('canvas')) return;
  figure.innerHTML = `<div class="plate-title">Winding the loop</div><canvas role="img" data-pull></canvas><div></div>
    <div class="slide-read"><span></span><span></span><button type="button">Send a token</button></div>
    ${DESIGNS.map(([name]) => `<div class="loops-row"><span>${name}</span><span></span><canvas aria-hidden="true"></canvas></div>`).join('')}
    <div class="loops-key"><span><i></i>weights</span><span><i></i>one request’s cache</span><span>155 GB on one GPU</span></div><div class="loops-note" aria-live="off"></div>`;
  const coil = figure.querySelector('canvas'), [passes, layers] = figure.querySelectorAll('.slide-read span'), rows = [...figure.querySelectorAll('.loops-row')], note = figure.querySelector('.loops-note');
  let token = null;

  // The path: along the prelude, round the loop as often as it is wound, and out.
  function route(n) {
    const pitch = mix(26, 15.5, clamp((n - 1) / 9, 0, 1)), wide = pitch * n, x0 = W / 2 - wide / 2, x1 = W / 2 + wide / 2, from = 22, to = W - 22;
    return { from, to, x0, x1, at(layer) { // in layers from the start
      if (layer <= PRE) return [mix(from, x0, layer / PRE), BASE, 0]; const turn = (layer - PRE) / LOOP;
      if (turn < n) { const a = turn * 2 * Math.PI; return [x0 + turn * pitch + R * Math.sin(a), BASE - R * (1 - Math.cos(a)), Math.atan2(-R * Math.sin(a), pitch / 2 / Math.PI + R * Math.cos(a))]; }
      return [mix(x1, to, clamp((layer - PRE - LOOP * n) / CODA, 0, 1)), BASE, 0]; } };
  }
  function draw(n) {
    const page = sheet(coil, W, H); if (page) { const { pen, big } = page, path = route(n), all = PRE + CODA + LOOP * n; pen.lineCap = pen.lineJoin = 'round';
      const trace = (a, b) => { pen.beginPath(); for (let l = a; l < b; l += .5) pen.lineTo(...path.at(l).slice(0, 2)); pen.lineTo(...path.at(b).slice(0, 2)); pen.stroke(); };
      const ticks = (a, b, k) => { pen.beginPath(); for (let l = a + .5; l < b; l++) { const [x, y, t] = path.at(l), dx = -Math.sin(t) * k, dy = Math.cos(t) * k; pen.moveTo(x - dx, y - dy); pen.lineTo(x + dx, y + dy); } pen.stroke(); };
      // later passes first, so the first one lies on top of them
      pen.strokeStyle = RED; pen.globalAlpha = .9; pen.lineWidth = 1.1; if (n > 1) { trace(PRE + LOOP, PRE + LOOP * n); pen.globalAlpha = .55; pen.lineWidth = .9; ticks(PRE + LOOP, PRE + LOOP * n, 3.2); }
      pen.strokeStyle = INK; pen.globalAlpha = 1; pen.lineWidth = 1.5; trace(0, PRE + LOOP); trace(PRE + LOOP * n, all); pen.lineWidth = 1; pen.globalAlpha = .8; ticks(0, PRE + LOOP, 5.5); ticks(PRE + LOOP * n, all, 5.5);
      pen.globalAlpha = 1; pen.fillStyle = '#594939'; pen.font = `italic ${16 * big}px Alegreya, Georgia, serif`; pen.textAlign = 'center'; const y = BASE + 20 + 8 * big;
      pen.fillText('prelude, 26', mix(path.from, path.x0, .5) - 6, y); pen.fillText('coda, 24', mix(path.x1, path.to, .5) + 6, y); pen.fillText('loop, 28', W / 2, y);
      if (token) { const here = token.u * all; for (let i = 14; i >= 0; i--) { const l = here - i * all / 260; if (l < 0) continue; const [x, z] = path.at(Math.min(l, all)); pen.globalAlpha = (1 - i / 15) ** 2; pen.fillStyle = i ? RED : '#f3eee4'; pen.beginPath(); pen.arc(x, z, i ? 3.4 - i * .16 : 5, 0, 7); pen.fill(); if (!i) { pen.strokeStyle = RED; pen.lineWidth = 2.4; pen.stroke(); } } }
    }
    DESIGNS.forEach(([, weights, request], i) => bar(rows[i].querySelector('canvas'), weights(n), request(n)));
  }
  function bar(canvas, weights, request) {
    const box = canvas.clientWidth; if (!box) return; const dpr = Math.min(3, devicePixelRatio || 1), h = 26, w = Math.round(box * dpr), pen = canvas.getContext('2d'); if (canvas.width !== w || canvas.height !== h * dpr) { canvas.width = w; canvas.height = h * dpr; } pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, box, h);
    const unit = (box - 1) / ROOM, full = Math.min(weights, ROOM) * unit;
    pen.save(); pen.beginPath(); pen.rect(.5, .5, full, h - 1); pen.clip(); pen.strokeStyle = '#6f6358'; pen.globalAlpha = .5; pen.lineWidth = .8; pen.beginPath(); for (let x = -h; x < full + h; x += 4.6) { pen.moveTo(x, h); pen.lineTo(x + h * .47, 0); } pen.stroke(); pen.restore();
    pen.strokeStyle = '#6f6358'; pen.lineWidth = 1; pen.strokeRect(.5, .5, full, h - 1);
    // one tile is one request; the last may not be whole
    for (let g = weights, k = 0; g < ROOM - .01; g += request, k++) { const x = g * unit + .5, whole = g + request <= ROOM + .001, wide = Math.min(request, ROOM - g) * unit, gap = Math.min(1.6, wide * .22); pen.globalAlpha = whole ? 1 : .38; pen.fillStyle = '#b35d3e2e'; pen.strokeStyle = RED; pen.lineWidth = .9; if (wide < 2) continue; pen.fillRect(x + gap, 2, wide - gap, h - 4); pen.strokeRect(x + gap, 2, wide - gap, h - 4); }
    pen.globalAlpha = 1;
  }
  function tell(n) {
    const what = n === 1 ? '1 pass' : `${n} passes`, deep = `${depth(n)} layers per token`; passes.textContent = what; layers.textContent = deep; const said = [];
    DESIGNS.forEach(([name, weights, request], i) => { const left = ROOM - weights(n), over = left <= 0, fit = Math.round(left / request(n)), text = over ? 'weights alone do not fit' : `~${fit} requests`; rows[i].toggleAttribute('data-over', over); rows[i].children[1].textContent = text; said.push(`${name}: ${text}`); });
    note.textContent = n === 2 ? 'GLM5.4 as released.' : n === 1 ? 'Without looping, all three are the same model.' : `The same arithmetic, extended to ${n} passes.`;
    coil.setAttribute('aria-label', `A prelude of 26 layers, a loop of 28 run ${n === 1 ? 'once' : n + ' times'}, a coda of 24: ${deep}`); return `${what}, ${deep}. ${said.join('. ')}`;
  }
  function travel(t) { if (!token) return false; token.t0 ??= t; token.u = (t - token.t0) / token.ms; if (token.u < 1) return true; token = null; return false; }
  let stop = 2; const send = n => { if (still()) return; token = { u: 0, ms: 900 + 420 * n }; line.wake(); };
  const line = slide(figure, figure.children[2], { max: TOP, value: 2, label: 'Passes through the loop', draw, tell: n => tell(stop = n), frame: travel, rest: send, signal });
  figure.querySelector('button').addEventListener('click', () => send(stop), { signal });
}
