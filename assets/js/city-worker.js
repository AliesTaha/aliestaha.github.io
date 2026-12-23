// Unpacks San Francisco off the main thread: walls, drums, beams and leaves as
// instances, the ground, Salesforce Tower, and how much sky each place sees.
const mix = (a, b, t) => a + (b - a) * t;
function grow(list) {
  const L = [], B = []; let seed = 0; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, R = (a, b) => a + (b - a) * rnd(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), stem = (a, b, c, d, e, f, r) => B.push(a, b, c, d, e, f, r, 4);
  // A tree is a loose company of sprays: [x, y, z, half width, depth in the crown + chance, flatness].
  const leaf = (x, y, z, r, deep, flat = .85) => L.push(x, y, z, r, clamp(Math.floor(deep), 0, 3) + rnd() * .98, flat);
  function crown(x, y, z, r, kind) {
    if (kind < .30) { // Monterey cypress: flat shelves thrown to leeward from a bare leaning stem
      const lean = R(.15, .5) * r, h = r * R(1.7, 2.4), n = Math.round(R(4, 7)); stem(x, y - 1, z, x + lean * .6, y + h * .62, z, r * .055);
      for (let i = 0; i < n; i++) { const t = (i + .5) / n, w = r * (.42 + .75 * Math.sin(Math.PI * Math.min(1, .25 + t * .8))) * R(.8, 1.15), cx = x + lean * (.4 + t) + R(-.35, .45) * r, cy = y + h * (.42 + .58 * t), cz = z + R(-.4, .4) * r; if (t < .8) stem(x + lean * .5 * t, y + h * .3 * (1 + t), z, cx, cy - 1, cz, r * .03);
        const m = Math.round(R(3, 5)); for (let k = 0; k < m; k++) leaf(cx + (k / (m - 1) - .5) * w * 1.5, cy + R(-.05, .08) * r, cz + R(-.2, .2) * r, w * R(.38, .56), 1 + t * 2.6, R(.36, .5)); } }
    else if (kind < .48) { // eucalyptus: tall, open, tufted
      const h = r * R(2.3, 3.0); stem(x, y - 1, z, x + R(-.1, .2) * r, y + h * .75, z, r * .05); const n = Math.round(R(6, 9)); for (let i = 0; i < n; i++) { const t = (i + .4) / n; leaf(x + R(-.62, .62) * r * (1.1 - t * .5), y + h * (.40 + .58 * t), z + R(-.4, .4) * r, r * R(.26, .44), t * 3.4, R(.7, 1.05)); } }
    else { const n = Math.round(R(7, 11)), sx = R(.9, 1.3); leaf(x, y + r * .8, z, r * .7, 1, .8); for (let i = 0; i < n; i++) { const g = rnd() * 6.283, u = R(-.3, 1), e = Math.sqrt(1 - Math.min(1, u * u)) * .74; leaf(x + Math.cos(g) * r * e * sx, y + r * (.82 + u * .66), z + Math.sin(g) * r * e, r * R(.26, .5), 1.5 + u * 2.2, R(.62, .95)); } }
  }
  for (let i = 0; i < list.length; i += 6) { seed = list[i + 5] * 7919 + 11; crown(...list.subarray(i, i + 5)); } return [new Float32Array(L), new Float32Array(B)];
}
onmessage = async ({ data }) => {
  try {
    const r = await fetch(data); if (!r.ok) throw Error(r.status);
    const raw = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n = new DataView(raw.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n, out = { head }, move = [];
    const give = (k, a) => { out[k] = a; move.push(a.buffer); };
    const col = k => { const { off, len, n, s } = head[k], b = raw.subarray(base + off, base + off + len), w = s.length, o = new Float32Array(n * w); for (let c = 0; c < w; c++) { const lo = c * 2 * n, hi = lo + n; let l = 0; for (let i = 0; i < n; i++) { const z = b[lo + i] | b[hi + i] << 8; l = (l + ((z >> 1) ^ -(z & 1))) & 65535; o[i * w + c] = (l > 32767 ? l - 65536 : l) / s[c]; } } return o; };
    const boxes = col('boxes'), drums = col('drums'), built = col('beams'), [leaves, stems] = grow(col('trees')), beams = new Float32Array(built.length + stems.length), land = col('land');

    beams.set(built); beams.set(stems, built.length);
    // Ground: position, normal.
    const V = [], I = [];
    { const h = land, { x0, z0, st, w, h: d } = head.land, at = (i, j) => h[Math.min(d - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))], first = V.length / 6;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), l = Math.hypot(nx, 2 * st, nz); V.push(x0 + i * st, at(i, j), z0 + j * st, nx / l, 2 * st / l, nz / l); if (i && j) { const a = first + (j - 1) * w + i - 1; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } } }
    give('land', new Float32Array(V)); give('landI', new Uint32Array(I));

    // Salesforce Tower: a rounded square that draws in toward the crown.
    { const v = [], ix = [], { x, y, z, top, r } = head.SF, S = 64, N = 44, H = top - y, P = 3.1;
      for (let j = 0; j <= N; j++) { const t = j / N, w = r * (1 - .27 * Math.pow(t, 2.5) - .17 * t ** 16); const dw = -r * (.675 * Math.pow(t, 1.5) + 2.72 * t ** 15) / H;
        for (let i = 0; i <= S; i++) { const g = i / S * 6.283185 + .27, c = Math.cos(g - .27), s = Math.sin(g - .27), k = Math.pow(Math.abs(c) ** P + Math.abs(s) ** P, -1 / P), px = c * k * w, pz = s * k * w, nx = Math.sign(c) * Math.abs(c * k) ** (P - 1), nz = Math.sign(s) * Math.abs(s * k) ** (P - 1), l = Math.hypot(nx, nz, dw), a = Math.cos(.27), b = Math.sin(.27);
          v.push(x + px * a + pz * b, y + t * H, z - px * b + pz * a, (nx * a + nz * b) / l, -dw / l, (-nx * b + nz * a) / l, i / S, t); if (i && j) { const q = (j - 1) * (S + 1) + i - 1; ix.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1); } } }
      give('sales', new Float32Array(v)); give('salesI', new Uint32Array(ix)); }

    // How high things stand, on a 10-unit plan, and from it the open sky.
    const C = 10, X0 = -900, Z0 = -160, NX = 344, NZ = 128, plan = new Float32Array(NX * NZ), put = (x, z, h) => { const i = Math.floor((x - X0) / C), k = Math.floor((z - Z0) / C); if (i >= 0 && k >= 0 && i < NX && k < NZ && plan[k * NX + i] < h) plan[k * NX + i] = h; };
    { const { x0, z0, st, w, h: d } = head.land; for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const a = (X0 + (i + .5) * C - x0) / st, b = (Z0 + (k + .5) * C - z0) / st; if (a >= 0 && b >= 0 && a < w - 1 && b < d - 1) plan[k * NX + i] = Math.max(0, land[Math.floor(b) * w + Math.floor(a)]); } }
    for (let i = 0; i < boxes.length; i += 14) { const [x, y, z, w, d, h, g] = boxes.subarray(i, i + 7); if (z < -200 || boxes[i + 9] === 12) continue; const c = Math.cos(g), s = Math.sin(g), nw = Math.max(1, Math.ceil(w / 4)), nd = Math.max(1, Math.ceil(d / 4)); for (let a = -nw; a <= nw; a++) for (let b = -nd; b <= nd; b++) { const p = a / nw * w * .95, q = b / nd * d * .95; put(x + p * c + q * s, z - p * s + q * c, y + h); } }
    { const { x, z, top, r } = head.SF; for (let a = -r; a <= r; a += 5) for (let b = -r; b <= r; b += 5) if (Math.hypot(a, b) < r * 1.1) put(x + a, z + b, top); }
    for (let i = 0; i < leaves.length; i += 6) put(leaves[i], leaves[i + 2], leaves[i + 1] + leaves[i + 3] * .6);
    // A coarse volume: 172 x 64 x 20 cells of 20 x 20 x 16.
    const W = 172, D = 64, H = 20, sky = new Uint8Array(W * D * H), dirs = Array.from({ length: 10 }, (_, i) => [Math.cos(i * .628318), Math.sin(i * .628318)]), max = (i, k) => i < 0 || k < 0 || i >= NX || k >= NZ ? 0 : plan[(k | 0) * NX + (i | 0)];
    for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const y = (j + .5) * 16; let s = 0; for (const [a, b] of dirs) { let e = 0; for (let t = 1.2, st = 1; t < 26; t += st, st *= 1.35) { const h = max(i * 2 + 1 + a * t, k * 2 + 1 + b * t) - y; if (h > 0) e = Math.max(e, h / Math.hypot(h, t * C)); } s += 1 - e; } sky[i + W * (k + D * j)] = Math.round(s / dirs.length * 255); }
    out.vol = { W, D, H, box: [X0, Z0, W * 20, D * 20, H * 16] }; give('sky', sky);
    give('boxes', boxes); give('drums', drums); give('beams', beams); give('leaves', leaves);
    postMessage(out, [...new Set(move)]);
  } catch (e) { postMessage({ error: String(e && e.stack || e) }); }
};
