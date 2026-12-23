// Lays out San Francisco once, offline and deterministically, as the city
// drawing composes it: every wall, roof, beam, crown of leaves and ridge.
//   node scripts/bake-city.mjs   ->  assets/city/city.bin (gzip)
// Units are the drawing's own (2172 across). x right, y up from the water, z
// away; the lens stands DIST in front of the Embarcadero at eye height EYE.
import { gzipSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
export const DIST = 3400, EYE = 16, LINE = 438;
let seed = 415;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (; o--; a *= .5) { s += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; } return s; };

// From a column and a height in the 1728-wide print to the world at depth z.
const K = 2172 / 1728, X = (px, z) => (px * K - 1086) * (DIST + z) / DIST, Y = (py, z) => EYE + (LINE - py * K) * (DIST + z) / DIST, S = z => (DIST + z) / DIST * K;

/* ---------- land ---------- */
const shore = x => x < -230 ? (-230 - x) * 1.9 : x > 1050 ? (x - 1050) ** 2 / 3000 : 0;
const bump = (x, z, cx, cz, rx, rz, h, p = 1.25) => { const q = Math.hypot((x - cx) / rx, (z - cz) / rz); return q >= 1 ? 0 : h * Math.pow(.5 + .5 * Math.cos(Math.PI * q), p); };
function ground(x, z) {
  const s = shore(x), in_ = z - s; if (in_ < 0) return -8;
  let h = 5 + 3 * ss(0, 160, in_);
  h += bump(x, z, 985, 400, x < 985 ? 560 : 640, 420, 176, x < 985 ? 1.0 : .9);          // Telegraph Hill
  h += bump(x, z, 1560, 900, 720, 560, 190) + bump(x, z, 430, 1150, 760, 640, 120);        // Russian and Nob Hills
  h += bump(x, z, 2300, 1000, 700, 700, 150) + bump(x, z, -260, 900, 420, 420, 40);
  return h + ss(20, 90, in_) * 3 * fbm(x * .02, z * .02, 2);
}

/* ---------- pieces ---------- */
// style: 0 stone, 1 windows, 2 piers and windows, 3 ribbons, 4 house, 5 arcade,
// 6 dark bays, 7 roof, 8 clock, 9 belfry, 10 pier front, 11 pyramid, 12 piles,
// 13 shaft with one tall window, 14 plate, 15 low range of arched windows
const boxes = [], drums = [], beams = [], leaves = [];
const box = (x, y, z, w, d, h, yaw, style, o = {}) => boxes.push([x, y, z, w / 2, d / 2, h, yaw, o.tx ?? 1, o.tz ?? 1, style, rnd(), o.bay ?? 5.2, o.floor ?? 6.4, o.tone ?? 1]);
const drum = (x, y, z, r, h, top = 1, style = 0, o = {}) => drums.push([x, y, z, r, r, h, 0, top, top, style, rnd(), o.bay ?? 4, o.floor ?? 6, o.tone ?? 1]);
const beam = (a, b, r, kind = 0) => beams.push([...a, ...b, r, kind]); // kind 0 steel, 1 cable, 2 suspender
const turn = (x, z, yaw, dx, dz) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];

// Trees are only planted here; city-worker.js grows each from its number.
const crown = (x, y, z, r, kind = rnd()) => leaves.push([x, y, z, r, kind, Math.floor(rnd() * 32000)]);
function tank(x, y, z, r) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam([x + a * r * .7, y, z + b * r * .7], [x + a * r * .6, y + r * 1.5, z + b * r * .6], .28); drum(x, y + r * 1.4, z, r, r * 1.7, .96, 16, { bay: 1.4 }); drum(x, y + r * 3.1, z, r * 1.08, r * .8, .06, 7); }
function sheds(x, y, z, w, d, yaw, n) { for (let i = 0; i < n; i++) { const [a, b] = turn(x, z, yaw, R(-.42, .42) * w, R(-.36, .36) * d), k = rnd(); if (k < .45) box(a, y, b, R(2, 5), R(2, 4), R(1.4, 3.6), yaw, 0); else if (k < .7) drum(a, y, b, R(.6, 1.1), R(2, 4.4)); else if (k < .86) beam([a, y, b], [a, y + R(4, 9), b], .3); else tank(a, y, b, R(1.5, 2.3)); } }
// The head of a tall building, never the same twice: [plant floor, stepped crown, pyramid, tank, open frame, plain]
function head_(x, y, z, w, d, yaw, kind) {
  const lip = (Y_, a, b, h = 1.2) => box(x, Y_, z, a + .8, b + .8, h, yaw, 14);
  if (kind === 0) { lip(y, w, d); const h = R(6, 10); box(x, y + 1.2, z, w * .80, d * .78, h, yaw, 22, { bay: 2.2, floor: 1.5 }); lip(y + 1.2 + h, w * .80, d * .78, .8); sheds(x, y + 2 + h, z, w * .7, d * .6, yaw, 3); }
  else if (kind === 1) { let a = w, b = d, Y_ = y; for (let i = 0; i < 3; i++) { lip(Y_, a, b, 1); Y_ += 1; a *= .76; b *= .78; const h = [9, 7, 5][i] * R(.8, 1.2); box(x, Y_, z, a, b, h, yaw, i < 2 ? 1 : 9, { bay: i < 2 ? 4.6 : 3.4, floor: i < 2 ? 5.6 : h }); Y_ += h; } lip(Y_, a, b, .8); beam([x, Y_, z], [x, Y_ + R(8, 16), z], .4); }
  else if (kind === 2) { lip(y, w, d, 1.6); box(x, y + 1.6, z, w * .84, d * .84, 6, yaw, 15, { bay: 4.4, floor: 6 }); lip(y + 7.6, w * .84, d * .84, .9); box(x, y + 8.5, z, w * .82, d * .82, w * R(.34, .5), yaw, 7, { tx: .10, tz: .10, bay: 2.6 }); beam([x, y + 8 + w * .34, z], [x, y + 12 + w * .56, z], .4); }
  else if (kind === 3) { box(x, y, z, w + .3, d + .3, 2.4, yaw, 23, { bay: 1.8, floor: 2.4 }); const [a, b] = turn(x, z, yaw, w * R(-.28, -.1), 0); box(a, y + 1, b, w * .3, d * .4, R(5, 8), yaw, 0); const [c, e] = turn(x, z, yaw, w * R(.12, .3), 0); tank(c, y + 1, e, R(2.4, 3.4)); sheds(x, y + 1, z, w * .9, d * .8, yaw, 2); }
  else if (kind === 4) { const h = R(7, 11); box(x, y, z, w * .98, d * .98, h, yaw, 9, { bay: R(3.6, 4.8), floor: h }); lip(y + h, w * .98, d * .98, 1.4); box(x, y + h + 1.4, z, w * .5, d * .5, 4, yaw, 22, { bay: 2, floor: 1.3 }); sheds(x, y + h + 1.4, z, w * .9, d * .8, yaw, 2); }
  else { box(x, y, z, w + .2, d + .2, 1.5, yaw, 23, { bay: 1.4, floor: 1.5 }); const [a, b] = turn(x, z, yaw, R(-.2, .2) * w, 0); box(a, y + .6, b, w * R(.3, .5), d * .5, R(4, 7), yaw, 22, { bay: 2.4, floor: 1.6 }); sheds(x, y + .8, z, w * .9, d * .8, yaw, 4); }
}
let heads = 0; const ORDER = [0, 3, 5, 1, 4, 0, 5, 2, 3, 0, 4, 5, 1, 3];
function tower(x, z, w, d, top, yaw, style, o = {}) {
  const y = ground(x, z) - 4, h = top - y, kind = o.head ?? ORDER[heads++ % ORDER.length], H = h - [10, 21, 14, 8, 12, 6][kind];
  box(x, y, z, w * 1.04, d * 1.05, 17, yaw, 15, { bay: o.bay * 1.15, floor: 17 }); box(x, y + 17, z, w * 1.05, d * 1.06, 1, yaw, 14);
  const cuts = o.step ? [[1, o.step], [.82, 1]] : [[1, 1]]; let from = 0, a = w, b = d;
  for (const [k, t] of cuts) { if (from) box(x, y + from, z, a + .8, b + .8, 1.1, yaw, 23, { bay: 1.5, floor: 1.1 }); a = w * k; b = d * k; box(x, y + from, z, a, b, H * t - from, yaw, style, o); from = H * t; }
  if (o.wings) for (const s of [-1, 1]) { const [p, q] = turn(x, z, yaw, s * w * .5, 0); box(p, y, q, w * .22, d * .8, H * R(.6, .82), yaw, style, o); }
  head_(x, y + H, z, a, b, yaw, kind); if (o.mast) beam([x, y + H + 8, z], [x, y + H + o.mast, z], .55);
}
const taken = []; const clear = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r) && (taken.push([x, z, r]), true);

/* ---------- downtown, as the print stands it ---------- */
const YAW = .36;
// [left, right, top] in the print, depth, style, more
const SKY = [[754, 787, 248, 230, 2], [798, 834, 263, 170, 1], [845, 870, 261, 330, 1], [869, 898, 226, 420, 3], [896, 937, 246, 200, 6], [924, 966, 204, 340, 2, { head: 4 }], [950, 991, 260, 130, 1], [983, 1033, 233, 170, 6], [989, 1015, 194, 520, 1, { head: 1, step: .84 }],
  [1055, 1098, 268, 110, 1, { step: .8 }], [1071, 1105, 208, 480, 2], [1083, 1130, 229, 190, 6, { head: 5 }], [1121, 1144, 221, 560, 1, { step: .85 }], [1143, 1188, 183, 400, 6, { head: 0, bay: 6.4 }], [1191, 1213, 226, 540, 1], [1190, 1218, 250, 330, 1], [1210, 1250, 274, 210, 1], [1225, 1261, 210, 430, 2, { head: 2 }], [1255, 1290, 264, 260, 1], [1277, 1310, 218, 470, 3, { head: 3 }],
  [1353, 1378, 231, 520, 1], [1376, 1396, 248, 640, 1], [1399, 1422, 231, 560, 1], [1427, 1451, 217, 610, 2], [1455, 1478, 230, 720, 3],
  [660, 684, 284, 330, 1], [697, 724, 288, 270, 1], [727, 754, 287, 330, 1], [779, 800, 282, 410, 3], [802, 851, 309, 70, 1], [836, 886, 278, 110, 2, { head: 3 }], [1002, 1057, 302, 60, 1], [883, 927, 291, 90, 1], [1130, 1160, 288, 130, 1], [1196, 1230, 290, 120, 1], [905, 926, 232, 620, 3], [1040, 1062, 240, 640, 1], [1160, 1184, 224, 660, 1]];
for (const [l, r, t, z, st, o = {}] of SKY) { const wide = (r - l) * S(z), w = wide / (Math.cos(YAW) + .62 * Math.sin(YAW)), x = X((l + r) / 2, z); clear(x, z, w * .62); tower(x, z, w, w * .72, Y(t, z), YAW + R(-.03, .03), st, { bay: R(4.8, 7.6), floor: R(6, 8.4), wings: rnd() < .16, ...o }); }

// Salesforce Tower is its own form; the reader of this file builds it.
const SF = { x: X(1046, 260), z: 260, top: Y(118, 260), r: 26 * S(260) }; clear(SF.x, SF.z, SF.r * 1.15);
SF.y = ground(SF.x, SF.z) - 4;

{ // The Pyramid: four leaning walls, two wings, a plain spire.
  const z = 300, x = X(1336, z), y = ground(x, z) - 3, top = Y(137, z), h = top - y, w = 49 * S(z) * .93, yaw = .20, k = .635; clear(x, z, w * .7);
  box(x, y, z, w, w, h * k, yaw, 11, { tx: 1 - k * .965, tz: 1 - k * .965, bay: 3.4, floor: 6.2 });
  const u = w * (1 - k * .965); box(x, y + h * k, z, u, u, h * (1 - k), yaw, 0, { tx: .07, tz: .07 });
  for (const s of [-1, 1]) { const [wx, wz] = turn(x, z, yaw, s * w * .235, 0); box(wx, y + h * .36, wz, w * .13, w * .30, h * .325, yaw, 13, { tx: .75, tz: .62, bay: 3, floor: 6 }); }
  box(x, y - 2, z, w * 1.1, w * 1.1, 9, yaw, 9, { bay: 5 });
}

/* ---------- the Ferry Building ---------- */
const FB = { x: X(1187, 6), z: 22, yaw: .10 };
{ const { x, z, yaw } = FB, at = (dx, dz) => turn(x, z, yaw, dx, dz), B = (dx, dz, y, w, d, h, st, o) => { const [a, b] = at(dx, dz); box(a, y, b, w, d, h, yaw, st, o); }, len = 292, y = 6; clear(x, z, 60); for (const q of [-120, -60, 60, 120]) taken.push([x + q, z, 38]);
  B(0, 0, y, len, 34, 26, 5, { bay: 11.6, floor: 26 }); B(0, 0, y + 26, len + 3, 37, 2.2, 14); B(0, 0, y + 28.2, len - 4, 31, 5, 1, { bay: 5.8, floor: 5 });
  B(0, 0, y + 33.2, len - 1, 34, 1.4, 14); B(0, 0, y + 34.6, len - 3, 32, 8, 7, { tx: .97, tz: .22, bay: 4 }); B(0, 0, y + 42.2, len * .9, 6, 2, 1, { bay: 3, floor: 2 });
  for (const s of [-1, 1]) { B(s * (len / 2 - 11), -1.5, y, 24, 37, 34, 5, { bay: 12, floor: 34 }); B(s * (len / 2 - 11), -1.5, y + 34, 27, 40, 1.8, 14); B(s * (len / 2 - 11), -1.5, y + 35.8, 25, 38, 9, 7, { tx: .02, bay: 3 }); }
  B(0, -9, y, 40, 26, 40, 5, { bay: 13.3, floor: 40 }); B(0, -9, y + 40, 43, 29, 2, 14);
  // the tower, stage by stage
  let t = y + 40; const stage = (w, h, st, o) => { B(0, -6, t, w, w, h, st, o); t += h; };
  stage(29, 41, 13, { bay: 9.6, floor: 30 }); stage(32.5, 2, 14); stage(28.5, 27, 8, { bay: 28.5, floor: 27 }); stage(33, 1.6, 14); stage(35, 1.6, 14);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const [px, pz] = at(a * 14, -6 + b * 14); drum(px, t, pz, 1.7, 4.5, .8); drum(px, t + 4.5, pz, 2, 2.6, .05); }
  stage(24, 4, 0); stage(21, 17, 9, { bay: 5.2, floor: 17 }); stage(24.5, 1.6, 14); stage(17, 3, 0); stage(14.5, 11, 9, { bay: 4.8, floor: 11 }); stage(17, 1.3, 14);
  const [cx, cz] = at(0, -6); drum(cx, t, cz, 5.6, 6, .92, 9, { bay: 3 }); drum(cx, t + 6, cz, 6.6, 1); drum(cx, t + 7, cz, 5.4, 4, .62, 7); drum(cx, t + 11, cz, 3.3, 3, .3, 7); drum(cx, t + 14, cz, 1.1, 6, .5); beam([cx, t + 19, cz], [cx, t + 31, cz], .5);
}

/* ---------- the working waterfront ---------- */
box(395, -6, 40, 1330, 90, 10.6, 0, 12, { bay: 5 }); // the seawall on its piles
function shed(x, z, w, d, yaw, front) { // a pier: decorated bulkhead, long shed behind or before it
  const y = 4.6, h = R(11.5, 14), at = (dx, dz) => turn(x, z, yaw, dx, dz), B = (dx, dz, yy, a, b, hh, st, o) => { const [p, q] = at(dx, dz); box(p, yy, q, a, b, hh, yaw, st, o); };
  B(0, 0, y, w, d, h, 10, { bay: 9.5, floor: h }); B(0, 0, y + h, w + 1.6, d + 1.6, 1.2, 14); B(0, 0, y + h + 1.2, w - 1, d - 1, 5, 7, { tx: .96, tz: .12, bay: 4 });
  if (front) { const fw = Math.min(30, w * .34); for (const s of front) { B(s * (w / 2 - fw / 2), -d / 2 - 1, y, fw, 5, h + 4, 5, { bay: fw / 3, floor: h + 4 }); B(s * (w / 2 - fw / 2), -d / 2 - 1, y + h + 4, fw + 2, 6.5, 1.1, 14); B(s * (w / 2 - fw / 2), -d / 2 - 1, y + h + 5.1, fw, 5, 5, 0, { tx: .02 }); } }
}
function finger(px, z0, len, w) { // a pier running out into the bay
  const x = X(px, -len / 2), z = -len / 2 + z0, y = 4.6; box(x, -6, z, w + 7, len + 6, 10.4, 0, 12, { bay: 5 }); box(x, y, z, w, len, 13, 0, 10, { bay: 9, floor: 13 }); box(x, y + 13, z, w + 1.6, len + 1.6, 1.1, 0, 14); box(x, y + 14.1, z, w, len, 7, 0, 7, { tx: .04, bay: 4 }); box(x, y + 19.4, z, 5, len * .86, 3, 0, 1, { bay: 4, floor: 3 });
  box(x, y, z - len / 2 - 1.4, w + 3, 4, 17, 0, 5, { bay: (w + 3) / Math.round((w + 3) / 12), floor: 17 }); box(x, y + 17, z - len / 2 - 1.4, w + 5, 5.4, 1.2, 0, 14); box(x, y + 18.2, z - len / 2 - 1.4, w + 3, 4, 7, 0, 0, { tx: .02 });
}
for (const [a, b, f] of [[694, 770, [-1, 1]], [772, 828, [-1]], [830, 878, [1]], [882, 962, [-1, 1]], [964, 1060, [-1, 1]], [1316, 1416, [-1]], [1552, 1580, null]]) shed(X((a + b) / 2, 20), 20, (b - a - 3) * K, 26, 0, f);
finger(1489, 6, 118, 74 * K * .95); finger(1662, 4, 96, 118); finger(1840, 60, 150, 70); finger(1990, 110, 150, 70); finger(735, 4, 70, 44); 

/* ---------- blocks behind, street by street ---------- */
// San Francisco's small houses: gables, hips, mansards, bays, cornices, stoops.
function house(x, z, w, d, h, yaw, o = {}) {
  const g = ground(x, z), y = g - 7, H = h + 7, at = (dx, dz) => turn(x, z, yaw, dx, dz), B = (dx, dz, yy, a, b, hh, st, q) => { const [p, r] = at(dx, dz); box(p, yy, r, a, b, hh, yaw, st, q); }, bay = o.bay ?? R(4.6, 6), fl = R(7.2, 8.6), kind = o.kind ?? (w > 25 ? R(.27, 1) : rnd()), top = y + H;
  B(0, 0, y, w, d, H, 4, { bay, floor: fl });
  if (kind < .26) { B(0, 0, top, w + 1.6, d + 2, .8, 14); B(0, 0, top + .8, w + 1.4, d + 1.6, w * R(.34, .5), 24, { tx: .015, bay: 2.2 }); } // gable to the street
  else if (kind < .44) { B(0, 0, top, w + 1.8, d + 1.8, .8, 14); B(0, 0, top + .8, w + 1.6, d + 1.6, Math.min(w, d) * R(.28, .4), 7, { tx: Math.max(.05, 1 - d / w * .95), tz: .04, bay: 2.2 }); } // hip
  else if (kind < .56) { B(0, 0, top, w + 1, d + 1, .9, 14); B(0, 0, top + .9, w, d, 7.5, 25, { tx: .84, tz: .72, bay: bay * 1.05, floor: 7.5 }); B(0, 0, top + 8.4, w * .86, d * .74, .7, 14); } // mansard
  else if (kind < .82) { B(0, 0, top - 1.4, w + 1.4, d + 1, 1.4, 23, { bay: 1.3, floor: 1.4 }); B(0, -d * .1, top, w + 2, d * .8 + 2.4, .8, 14); if (rnd() < .4) B(0, -d / 2 + .6, top + .8, w * .42, 1.6, 2.6, 0, { tx: .3 }); } // Italianate cornice
  else { B(0, 0, top, w + .3, d + .3, 1.4, 14); if (rnd() < .6) B(w * R(-.25, .25), d * .1, top + 1, w * .44, d * .5, 6, 4, { bay: 4.6, floor: 6 }), 0; } // flat, with a roof room
  if (w > 13 && rnd() < .72) { const n = w > 34 ? 2 : 1; for (let i = 0; i < n; i++) { const bx = n > 1 ? (i - .5) * w * .52 : R(-.2, .2) * w, bw = R(6.4, 8.4); B(bx, -d / 2 - 1.2, y + 7 + h * .22, bw, 3.4, h * .70, 26, { tx: .985, bay: bw / 3, floor: fl }); B(bx, -d / 2 - 1.2, y + 7 + h * .92, bw + .9, 4, .7, 14); } }
  if (rnd() < .75) { const [cx, cz] = at(R(-.38, .38) * w, R(-.1, .35) * d); box(cx, top - 1, cz, 1.7, 1.7, R(5, 9), yaw, 0); box(cx, top + 5.5, cz, 2.2, 2.2, .7, yaw, 14); }
  if (rnd() < .22) for (let i = 0; i < 4; i++) B(R(-.1, .1) + w * .28, -d / 2 - 1.2 - i * 1.3, y + 3, 4.2, 1.4, 6.6 - i * 1.5, 0); // a stoop
}
const low = (x, z, w, d, h, yaw) => { if (w < 27 || rnd() < .45) { let u = -w / 2; while (u < w / 2 - 7) { const v = Math.min(R(12, 21), w / 2 - u), [p, q] = turn(x, z, yaw, u + v / 2, R(-1.5, 1.5)); house(p, q, v - .3, d, h * R(.72, 1.16), yaw); u += v; } } else house(x, z, w, d, h, yaw, { bay: R(5.2, 6.8), kind: rnd() < .5 ? R(.56, 1) : rnd() }); };
for (let z = 66, row = 0; z < 1250; z += 38 + row * 2.6, row++) for (let x = X(655, z) + R(0, 40) - (z > 300 ? 200 : 0); x < 900 + z * .5; ) {
  const w = R(26, 54), hill = bump(x, z, 985, 400, 560, 420, 1); x += w / 2;
  if (z > shore(x) + 40 && hill < .10 && clear(x, z, w * .46)) { const core = Math.exp(-(((x - 330) / 420) ** 2)) * ss(40, 200, z) * (1 - ss(700, 1100, z)), h = R(20, 38) + core * R(10, 92) * (z > 160 ? 1 : .5); if (h > 70) tower(x, z, Math.min(w, 38), 26, ground(x, z) + h, YAW + R(-.05, .05), pick([1, 1, 2, 3, 6]), { bay: R(5.6, 7), floor: R(6.6, 8) }); else low(x, z, w, R(22, 32), h, YAW + R(-.06, .06), 0); }
  x += w / 2 + R(3, 14); }
/* ---------- Telegraph Hill ---------- */
const COIT = { x: X(1572, 400), z: 400 }; COIT.y = ground(COIT.x, COIT.z) - 2; taken.push([COIT.x, COIT.z, 46]);
{ const { x, y, z } = COIT, top = Y(163, z), h = top - y; box(x, y, z, 36, 30, 11, .3, 15, { bay: 7, floor: 11 }); box(x, y + 11, z, 37.5, 31.5, 1.3, .3, 14); box(x, y + 12.3, z, 25, 25, 4, .3, 0); drum(x, y + 14, z, 11.6, h - 33, .93, 16, { bay: 4.9 }); const c = y + h - 19; drum(x, c, z, 11.6, 1.2); drum(x, c + 1.2, z, 10.7, 11, 1, 27, { bay: 6.6 }); drum(x, c + 12.2, z, 11.5, 1.2); drum(x, c + 13.4, z, 9.4, 4, .98, 27, { bay: 3.6 }); drum(x, c + 17.4, z, 9.9, .9); }
for (let z = 74, row = 0; z < 900; z += 30, row++) for (let x = 500 + R(0, 40); x < 2300; ) {
  const w = R(34, 70), hill = Math.max(bump(x, z, 985, 400, x < 985 ? 560 : 640, 420, 1, 1), bump(x, z, 1560, 900, 720, 560, 1) * .9, bump(x, z, 2300, 1000, 700, 700, 1) * .9); x += w / 2;
  if (z > shore(x) + 46 && (hill >= .10 || x > 900) && rnd() < .80 - .42 * ss(.72, .98, hill) && clear(x, z, w * .40)) low(x, z, w, R(16, 24), R(16, 31), R(-.05, .34)); if (rnd() < .3) { const g = ground(x, z - 17); box(x + R(-8, 8), g - 6, z - 19, w * R(.5, .9), 3, 8, R(-.05, .3), 17, { bay: 4, floor: 1.8 }); }
  x += w / 2 + R(5, 30); }
/* ---------- trees ---------- */
const grid = new Map(), cell = (x, z) => Math.floor(x / 14) + ',' + Math.floor(z / 14);
const plant = (x, z, r) => { const c = cell(x, z); if (grid.has(c)) return; for (const [a, b, q] of taken) if (Math.hypot(a - x, b - z) < q * .70) return; grid.set(c, 1); crown(x, ground(x, z) - 2, z, r); };
for (let i = 0; i < 26000; i++) { const x = R(380, 2350), z = R(56, 900), hill = Math.max(bump(x, z, 985, 400, x < 985 ? 560 : 640, 420, 1, 1), bump(x, z, 1560, 900, 720, 560, 1) * .8, bump(x, z, 2300, 1000, 700, 700, 1) * .8); if (z < shore(x) + 44 || rnd() > .06 + hill * 1.1 || (z > 480 && rnd() < .65)) continue; plant(x, z, R(8.5, 14.5)); }
for (let i = 0; i < 2600; i++) { const z = R(50, 420), x = R(X(660, z), 700); if (rnd() < .75) plant(x, z, R(7, 12)); }
/* ---------- the Golden Gate Bridge ---------- */
// The point under its city end is kept open, so that the arch and the fort show.
{ const open = ([x, , z]) => { const col = (x * DIST / (DIST + z) + 1086) / K; return !(col > 575 && col < 712 && z < 720 && z > 60); }; for (const a of [boxes, drums, leaves]) { const keep = a.filter(open); a.length = 0; for (const q of keep) a.push(q); } }
// To its own proportions, 1.1 units to the metre: towers 227 m over the water,
// road at 75, main span 1280, side spans 343, cables dipping 143. Bare steel is
// marked for the second ink; the concrete is not.
{ const RED = 2, T1 = [X(197, -1000), -1000], T2 = [X(541, 250), 250], dir = [T2[0] - T1[0], T2[1] - T1[1]], T0 = [T1[0] - dir[0], T1[1] - dir[1]];
  const ctrl = [[T0[0] - dir[0] * .4, T0[1] - dir[1] * .4], T0, T1, T2, [X(641, 520), 520], [X(722, 760), 760], [X(790, 1020), 1020]];
  const path = []; for (let i = 0; i < ctrl.length - 1; i++) { const a = ctrl[Math.max(0, i - 1)], b = ctrl[i], c = ctrl[i + 1], d = ctrl[Math.min(ctrl.length - 1, i + 2)], n = Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4); for (let k = 0; k < n; k++) { const t = k / n; path.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)).concat(i)); } }
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const on = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), p = path[i - 1], q = path[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: mix(p[0], q[0], t), z: mix(p[1], q[1], t), ux: (q[0] - p[0]) / l, uz: (q[1] - p[1]) / l }; };
  const mark = j => cum[path.findIndex(p => p[2] === j)], [, s1, s2, s3, s4] = [1, 2, 3, 4, 5].map(mark), end = cum[cum.length - 1], sA = s1 - 377, sF = s3 + 108;
  const HALF = 14.6, LEG = 16, DEEP = 9, TOP = 250, deck = s => 84 + 4 * (s > s1 && s < s2 ? 1 - ((2 * s - s1 - s2) / (s2 - s1)) ** 2 : 0) - 22 * ss(s3, end, s), side = (s, q, y) => { const p = on(s); return [p.x + p.uz * q, y, p.z - p.ux * q]; };
  const at = (s, q, a = 0) => { const p = on(s); return [p.x + p.uz * q + p.ux * a, p.z - p.ux * q + p.uz * a]; }, turnAt = s => { const p = on(s); return Math.atan2(p.ux, p.uz); };
  // the road on its stiffening truss: one line of verticals and diagonals each side
  const STEP = 17; let up = 0; for (let s = 0; s + STEP < sF + 16; s += STEP, up ^= 1) { const y = deck(s), y2 = deck(s + STEP), p = on(s + STEP / 2), yaw = Math.atan2(p.ux, p.uz);
    box(p.x, (y + y2) / 2 - 1.4, p.z, HALF * 2 + 2.6, STEP + .3, 1.9, yaw, 20, { tone: RED }); box(p.x, (y + y2) / 2 - DEEP, p.z, HALF * 2, STEP + .3, 1.3, yaw, 20, { tone: RED });
    for (const q of [-HALF, HALF]) { beam(side(s, q, y - 1.3), side(s, q, y - DEEP + 1), .5, 5); beam(up ? side(s, q, y - DEEP + 1) : side(s, q, y - 1.4), up ? side(s + STEP, q, y2 - 1.4) : side(s + STEP, q, y2 - DEEP + 1), .5, 5); beam(side(s, q, y + 2.2), side(s + STEP, q, y2 + 2.2), .22, 7); }
    if (Math.round(s / STEP) % 3 === 0) for (const q of [-HALF, HALF]) { const a = side(s, q, y + .9); beam(a, [a[0], a[1] + 7, a[2]], .32, 5); drum(a[0], a[1] + 6.8, a[2], .9, 2, .6, 0, { tone: RED }); } }
  // the towers: fluted cells that drop away in steps, tied by four portals
  const pylon = (s, fender) => { const yaw = turnAt(s), [px, pz] = at(s, 0), dy = deck(s), top = TOP;
    if (fender) { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832, [x, z] = at(s, Math.cos(a) * 50, Math.sin(a) * 31), [u, v] = at(s, Math.cos(a + .12) * 50, Math.sin(a + .12) * 31); box((x + u) / 2, -8, (z + v) / 2, 13.5, 4, 14.5, Math.atan2(-(v - z), u - x), 17, { bay: 6, floor: 4 }); } }
    box(px, -8, pz, LEG * 2 + 26, 27, 22, yaw, 17, { bay: 8, floor: 5 }); box(px, 14, pz, LEG * 2 + 28, 29, 1.6, yaw, 14);
    // [from, to, across, along]
    const T = [[15.6, dy - 12, 13, 19], [dy - 12, 133, 11.8, 17.4], [133, 176, 10.4, 15.4], [176, 215, 9, 13.4], [215, top, 7.6, 11.4]];
    for (const q of [-LEG, LEG]) { const [x, z] = at(s, q); for (const [a, b, w, d] of T) { box(x, a, z, w, d, b - a, yaw, 28, { bay: w / 3, floor: 12, tone: RED }); box(x, b - 1.1, z, w + .7, d + .7, 1.3, yaw, 14, { tone: RED }); }
      box(x, top, z, 6, 9.4, 3, yaw, 14, { tone: RED }); box(x, top + 3, z, 4, 7, 1.8, yaw, 14, { tone: RED }); beam([x, top + 4.6, z], [x, top + 10, z], .3, 5); drum(x, top + 9.6, z, .9, 1.8, .6, 0, { tone: RED }); }
    const portal = (y, h, w, d) => { box(px, y, pz, LEG * 2 - w + .6, d, h, yaw, 28, { bay: 2.7, floor: 99, tone: RED }); for (const e of [y - .3, y + h - .9]) box(px, e, pz, LEG * 2 - w + .6, d + 1, 1.2, yaw, 14, { tone: RED });
      for (const q of [-1, 1]) for (const [o, k] of [[1.5, 5.2], [3.9, 2.4]]) { const [x, z] = at(s, q * (LEG - w / 2 - o)); box(x, y - k, z, 2.6, d - 1, k, yaw, 14, { tone: RED }); } };
    portal(top - 9.5, 8.5, 7.6, 8); portal(205, 10.5, 9, 9); portal(165, 11.5, 10.4, 10); portal(121, 12.5, 11.8, 11); portal(dy - DEEP - 7, 5, 13, 11);
    const cross = (a, b) => { const e = LEG - 6.2; for (const k of [-5, 5]) { const g = (q, h) => { const [x, z] = at(s, q, k); return [x, h, z]; }; beam(g(-e, a), g(e, b), 1.5, 8); beam(g(e, a), g(-e, b), 1.5, 8); } };
    const mid = (16 + dy - DEEP - 7) / 2; cross(17, mid - 1.5); cross(mid + 1.5, dy - DEEP - 7.5); box(px, mid - 1.6, pz, LEG * 2 - 12.6, 10, 3.2, yaw, 14, { tone: RED }); };
  pylon(s1, false); pylon(s2, true);
  // two cables, and pairs of ropes every fifty feet
  const cable = (a, b, ya, yb, sag, hang = true) => { const n = Math.round((b - a) / 17); for (const q of [-LEG, LEG]) { let was; for (let i = 0; i <= n; i++) { const t = i / n, s = mix(a, b, t), y = mix(ya, yb, t) - sag * 4 * t * (1 - t), p = side(s, q, y); if (was) beam(was, p, 1.0, 6); if (hang && i && i < n && y > deck(s) + 2.5) beam(p, side(s, q, deck(s)), .26, 7); was = p; } } };
  cable(s1, s2, TOP + 2.5, TOP + 2.5, 158); cable(sA, s1, deck(sA) + 8, TOP + 2.5, 12); cable(s2, s3, TOP + 2.5, deck(s3) + 8, 9);
  // concrete pylons, and at the city's end the arch that steps over Fort Point
  const pier = (s, h = 15) => { const yaw = turnAt(s); for (const q of [-HALF - 5, HALF + 5]) { const [x, z] = at(s, q); box(x, -6, z, 12, 24, deck(s) + 6, yaw, 0, { tx: .92, tz: .92 }); box(x, deck(s), z, 10, 19, h, yaw, 28, { bay: 3.2, floor: 99 }); box(x, deck(s) + h, z, 7.6, 15, 4, yaw, 14); box(x, deck(s) + h + 4, z, 5, 11, 2.4, yaw, 14); } const [x, z] = at(s, 0); box(x, -6, z, HALF * 2, 18, deck(s) - DEEP + 5, yaw, 0); };
  pier(sA); pier(s3); pier(sF);
  { const N = 12, a0 = s3 + 9, a1 = sF - 9, rise = t => 26 + 38 * 4 * t * (1 - t); for (const q of [-HALF + 1, HALF - 1]) { let w; for (let i = 0; i <= N; i++) { const t = i / N, s = mix(a0, a1, t), lo = side(s, q, rise(t)), hi = side(s, q, Math.min(deck(s) - DEEP, rise(t) + 9 - 3 * 4 * t * (1 - t))); if (w) { beam(w[0], lo, .9, 5); beam(w[1], hi, .8, 5); beam(i & 1 ? w[0] : w[1], i & 1 ? hi : lo, .45, 5); } beam(lo, side(s, q, deck(s) - DEEP), .5, 5); w = [lo, hi]; } }
    const [x, z] = at((s3 + sF) / 2, 0), yaw = turnAt((s3 + sF) / 2); box(x, 0, z, 46, 58, 23, yaw, 5, { bay: 8, floor: 20 }); box(x, 23, z, 47.5, 59.5, 2.4, yaw, 14); }
  // cypress and scrub on the headland, clear of the arch
  for (let i = 0; i < 900; i++) { const z = R(90, 700), col = R(577, 712), x = X(col, z), y = ground(x, z); if (y < 3) continue; let near = 1e9; for (let s = s2; s < sF + 60; s += 12) { const [a, b] = at(s, 0); near = Math.min(near, Math.hypot(a - x, b - z)); } const front = col > 632 && col < 690 && z < 640; if (near < 34 || front && z > 300) continue; const c = cell(x, z); if (grid.has('h' + c)) continue; grid.set('h' + c, 1); crown(x, y - 2, z, front ? R(4, 7) : R(7, 13)); }
  for (const s of [sA - 90, sA - 180]) { if (s < 20 || s > end - 20) continue; const yaw = turnAt(s); for (const q of [-HALF + 2, HALF - 2]) { const [x, z] = at(s, q); box(x, -6, z, 5, 7, deck(s) - DEEP + 6, yaw, 14, { tone: RED }); } const [x, z] = at(s, 0); box(x, deck(s) - DEEP - 3.5, z, HALF * 2, 6, 3.5, yaw, 14, { tone: RED }); }
}

/* ---------- pack ---------- */
const parts = [], head = { DIST, EYE, LINE, SF, COIT, FB }; let off = 0;
const put = (name, arr, meta = {}) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); head[name] = { off, len: b.length, ...meta }; parts.push(b); off += b.length; console.log(' ', name, meta.n ?? '', b.length, '->', gzipSync(b, { level: 9 }).length); };
const col16 = (rows, scale) => { const n = rows.length, w = scale.length, o = new Uint8Array(n * w * 2); for (let c = 0; c < w; c++) { let l = 0; for (let i = 0; i < n; i++) { const v = Math.round(rows[i][c] * scale[c]); if (v < -32768 || v > 32767) throw Error(`range ${c} ${rows[i][c]}`); const u = v & 65535, d = (u - l) & 65535, z = ((d << 1) ^ (d & 32768 ? 65535 : 0)) & 65535; l = u; o[c * 2 * n + i] = z & 255; o[(c * 2 + 1) * n + i] = z >> 8; } } return o; };
const PS = [8, 8, 8, 32, 32, 32, 4000, 8000, 8000, 1, 255, 256, 256, 100];
boxes.sort((a, b) => a[2] - b[2]); put('boxes', col16(boxes, PS), { n: boxes.length, s: PS }); put('drums', col16(drums, PS), { n: drums.length, s: PS });
const BS = [8, 8, 8, 8, 8, 8, 500, 1]; put('beams', col16(beams, BS), { n: beams.length, s: BS });
const LS = [8, 8, 8, 64, 255, 1]; leaves.sort((a, b) => a[2] - b[2]); put('trees', col16(leaves, LS), { n: leaves.length, s: LS });
{ const x0 = -900, z0 = -20, st = 20, w = 171, h = 81, rows = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rows.push([ground(x0 + i * st, z0 + j * st)]); put('land', col16(rows, [32]), { n: rows.length, x0, z0, st, w, h, s: [32] }); }
const json = Buffer.from(JSON.stringify(head)), pre = Buffer.alloc(4); pre.writeUInt32LE(json.length);
const out = gzipSync(Buffer.concat([pre, json, ...parts]), { level: 9 }); mkdirSync(new URL('../assets/city/', import.meta.url), { recursive: true });
writeFileSync(new URL('../assets/city/city.bin', import.meta.url), out); console.log('city.bin', (out.length / 1024).toFixed(0), 'KB');
