// The ten kernels of the work-log as one pipeline. The latencies are the ones the
// article measured. What overlaps comes from a small simulation of the design each
// kernel describes, for two query tiles of ten K,V pairs; its eight durations are
// fitted, and it lands within 7% of every latency. It is a sketch, not a profile.
import { slide, mix, ease } from './slide.js';
const N = 10, TRITON = 7444, SPAN = 12200;
const KERNELS = [['Cuda translated', 9169], ['Producer Consumer', 11553], ['Fixed-reference softmax', 10788], ['Un-merged PV warp', 8641], ['3 softmax groups', 7779], ['K,V decoupled', 6564], ['Staging SMEM', 6374], ['Fmaf', 5841], ['SMEM prefetch', 5294], ['Persistent', 4719]];
const LOAD = .699, QK = .866, PV = .852, SOFT = 3.146, RESCALE = .231, OVER = .605, FMAF = .619, LAUNCH = .479;

// Boxes [tile, pair, unit, start, end, softmax group], always in the same order.
function simulate(k) {
  const soft = (k >= 8 ? SOFT * FMAF : SOFT) + (k >= 3 ? 0 : RESCALE), over = k >= 9 ? 0 : k >= 7 ? OVER * .55 : OVER, groups = k >= 5 ? 3 : 1, merged = k < 4, apart = k >= 6, persist = k >= 10, box = [];
  const put = (t, i, unit, a, b, g = 0) => { box[(t * N + i) * 5 + 'kvqsp'.indexOf(unit)] = [t, i, unit, a, b, g]; };
  if (k === 1) { // two CTAs on one SM, each doing everything in turn
    const now = [0, 0], stage = [0, 0], pair = [0, 0]; let tma = 0, tc = 0;
    while (Math.min(...pair) < N) { const t = pair[0] < N && (pair[1] >= N || now[0] <= now[1]) ? 0 : 1, i = pair[t]; let a, e;
      if (stage[t] === 0) { a = Math.max(now[t], tma); e = a + 2 * LOAD; put(t, i, 'k', a, a + LOAD); put(t, i, 'v', a + LOAD, e); tma = e; e += over; }
      else if (stage[t] === 1) { a = Math.max(now[t], tc); e = tc = a + QK; put(t, i, 'q', a, e); }
      else if (stage[t] === 2) { a = now[t]; e = a + soft; put(t, i, 's', a, e, t); }
      else { a = Math.max(now[t], tc); e = tc = a + PV; put(t, i, 'p', a, e); }
      now[t] = e; stage[t] = (stage[t] + 1) % 4; if (!stage[t]) pair[t]++; }
  } else {
    const busy = [], fit = (a, d) => { for (const [x, y] of busy.sort((p, q) => p[0] - q[0])) { if (a + d <= x + 1e-9) break; if (a < y) a = y; } busy.push([a, a + d]); return a; };
    let ready = Array(groups).fill(0), tma = 0, made = 0; const K = [], V = [], Q = [], S = [], P = [];
    for (let j = 0; j < 2 * N; j++) { const t = j < N ? 0 : 1, i = j % N;
      if (j === N && !persist) { made = tma = Math.max(...P) + LAUNCH; ready = Array(groups).fill(made); }
      const low = persist ? 0 : t * N, of = (list, x) => x >= low ? list[x] : 0, slot = of(P, j - 3);
      let a = Math.max(tma, made, apart ? of(Q, j - 3) : slot); K[j] = tma = a + LOAD; put(t, i, 'k', a, tma);
      a = Math.max(tma, slot); V[j] = tma = a + LOAD; put(t, i, 'v', a, tma); made = tma + over;
      a = fit(Math.max(apart ? K[j] : V[j], of(Q, j - 1), slot), QK); Q[j] = a + QK; put(t, i, 'q', a, Q[j]);
      const g = j % groups; a = Math.max(Q[j], ready[g]); S[j] = a + soft; put(t, i, 's', a, S[j], g);
      a = fit(Math.max(S[j], V[j], of(P, j - 1)), PV); P[j] = a + PV; put(t, i, 'p', a, P[j]); ready[g] = merged ? P[j] : S[j]; }
  }
  const end = Math.max(...box.map(b => b[4])), scale = KERNELS[k - 1][1] / end; for (const b of box) { b[3] *= scale; b[4] *= scale; } return { box, end };
}

export function mount(reader, signal) {
  const figure = reader.querySelector('figure.kernels'); if (!figure || figure.querySelector('canvas')) return;
  figure.innerHTML = `<div class="plate-title">Ten kernels, one pipeline</div><canvas role="img" data-pull></canvas><div></div>
    <div class="slide-read"><span></span><span></span></div><div class="kernels-key"><span><i></i>one query tile</span><span><i></i>the next</span></div>
    <div class="kernels-note">Each run is drawn to its measured latency. The overlaps are a simplified simulation, not a profile.</div>`;
  const canvas = figure.querySelector('canvas'), [name, time] = figure.querySelectorAll('.slide-read span'), runs = KERNELS.map((_, i) => simulate(i + 1)), pen = canvas.getContext('2d');
  function draw(at) {
    const W = canvas.clientWidth, H = canvas.clientHeight; if (!W) return; const dpr = Math.min(3, devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H);
    const narrow = W < 560, left = narrow ? 1 : 104, x = us => left + us / SPAN * (W - left - 2), a = Math.min(KERNELS.length - 1, Math.floor(at)), t = ease(at - a), from = runs[a - 1].box, to = runs[a].box;
    pen.font = `italic 15.5px Alegreya, Georgia, serif`; pen.textBaseline = 'middle';
    // the rows: loads, tensor cores, and three places for softmax warps
    const rows = narrow ? [['load K, V', 38, 20], ['tensor cores', 90, 24], ['softmax', 146, 74]] : [['load K, V', 36, 26], ['tensor cores', 86, 30], ['softmax', 140, 80]];
    pen.textAlign = narrow ? 'left' : 'right'; pen.fillStyle = '#594939';
    for (const [label, y, high] of rows) { narrow ? pen.fillText(label, 0, y - 11) : pen.fillText(label, left - 14, label === 'softmax' ? y + 12 : y + high / 2); pen.strokeStyle = '#b7a893'; pen.lineWidth = .7; pen.globalAlpha = .7; const n = label === 'softmax' ? 3 : 1; for (let i = 0; i < n; i++) { const z = y + (i + 1) * (high / n) - (n > 1 ? 3 : 0) + .5; pen.beginPath(); pen.moveTo(x(0), z); pen.lineTo(x(SPAN), z); pen.stroke(); } pen.globalAlpha = 1; }
    const lane = { k: [rows[0][1], rows[0][2]], v: [rows[0][1], rows[0][2]], q: [rows[1][1], rows[1][2]], p: [rows[1][1], rows[1][2]] }, each = rows[2][2] / 3;
    from.forEach((b, i) => { const c = to[i], unit = b[2], s = x(mix(b[3], c[3], t)), e = x(mix(b[4], c[4], t)), ink = b[0] ? '#b35d3e' : '#5f554c'; const [y, high] = unit === 's' ? [rows[2][1] + mix(b[5], c[5], t) * each, each - 5] : lane[unit], wide = Math.max(.8, e - s - .9);
      pen.fillStyle = ink; pen.globalAlpha = { k: .3, v: .55, q: .82, p: .42, s: .5 }[unit]; pen.fillRect(s + .4, y, wide, high); if (wide > 3) { pen.globalAlpha = .9; pen.strokeStyle = ink; pen.lineWidth = .7; pen.strokeRect(s + .6, y + .3, wide - .5, high - .6); } });
    pen.globalAlpha = 1;
    // the time to beat, and the end of this run
    const mark = Math.round(x(TRITON)) + .5, foot = rows[2][1] + rows[2][2] + 4, end = x(mix(KERNELS[a - 1][1], KERNELS[a][1], t)); pen.strokeStyle = '#362b22'; pen.lineWidth = 1; pen.setLineDash([3, 3]); pen.beginPath(); pen.moveTo(mark, 18); pen.lineTo(mark, foot); pen.stroke(); pen.setLineDash([]);
    pen.fillStyle = '#362b22'; pen.textAlign = 'center'; pen.fillText('Triton', mark, 8); pen.strokeStyle = '#b35d3e'; pen.lineWidth = 1.4; pen.beginPath(); pen.moveTo(x(0), foot + 5); pen.lineTo(end, foot + 5); pen.moveTo(end, foot); pen.lineTo(end, foot + 10); pen.moveTo(x(0), foot); pen.lineTo(x(0), foot + 10); pen.stroke();
    const words = `${Math.round(mix(KERNELS[a - 1][1], KERNELS[a][1], t)).toLocaleString('en-US')} µs`; pen.fillStyle = '#b35d3e'; pen.textAlign = 'right'; pen.font = '15.5px Alegreya, Georgia, serif'; pen.fillText(words, end, foot + 21);
  }
  const line = slide(figure, figure.children[2], { max: KERNELS.length, label: 'Kernel', draw, signal, tell(k) { const [title, us] = KERNELS[k - 1], times = `${(TRITON / us).toFixed(2)}× Triton`; name.textContent = title; time.textContent = times; canvas.setAttribute('aria-label', `Kernel ${k}, ${title}: ${us.toLocaleString('en-US')} microseconds, ${times}`); return `Kernel ${k}, ${title}. ${us.toLocaleString('en-US')} microseconds, ${times}`; } });
  return line;
}
export { simulate };
