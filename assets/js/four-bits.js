// Figure 20. Its three-element example splits K after the second entry.
function trace(reader) {
  const read = label => [...reader.querySelectorAll(`.quant-example table[aria-label="${label}"] td`)]
    .map(cell => cell.textContent.trim());
  // Match the input and scale precision in the example. The printed
  // partial sums and relative errors use unrounded intermediate values.
  const fp = value => Math.fround(Number(value.replace('−', '-') || NaN));
  const x = read('Input X').map(fp);
  const w = read('Weights W').map(fp);
  const y = read('FP32 result');
  if (x.length !== 6 || w.length !== 12 || y.length !== 8 ||
      ![...x, ...w, ...y.map(fp)].every(Number.isFinite)) return;
  const sx = [], sw = [], qx = [], qw = [];
  const levels = [0, .5, 1, 1.5, 2, 3, 4, 6];
  function block(source, indices, scales, quantized) {
    const scale = Math.fround(6 / Math.max(...indices.map(k => Math.abs(source[k]))));
    scales.push(scale);
    for (const k of indices) {
      const target = Math.abs(source[k]) * scale;
      const level = levels.reduce((a, b) => Math.abs(target - a) < Math.abs(target - b) ? a : b);
      quantized[k] = Math.sign(source[k]) * level;
    }
  }
  for (const start of [0, 3]) {
    block(x, [start, start + 1], sx, qx);
    block(x, [start + 2], sx, qx);
  }
  for (let j = 0; j < 4; j++) block(w, [j, j + 4], sw, qw);
  for (let j = 8; j < 12; j++) block(w, [j], sw, qw);
  const cells = y.map((reference, index) => {
    const fp32 = fp(reference);
    const i = Math.floor(index / 4), j = index % 4;
    function tile(t, product) {
      const a = sx[2 * i + t], b = sw[4 * t + j];
      return { product, a, b, scaled: product / (a * b) };
    }
    const first = tile(0, qx[3 * i] * qw[j] + qx[3 * i + 1] * qw[4 + j]);
    const second = tile(1, qx[3 * i + 2] * qw[8 + j]);
    const total = first.scaled + second.scaled;
    const error = 100 * Math.abs((total - fp32) / fp32);
    return { i, j, first, second, total, error, fp32: reference };
  });
  if (cells.some(c => !Number.isFinite(c.error))) return;
  return { qx, qw, cells };
}

const num = n => String(n).replace('-', '−');
const decimal = n => num(n.toFixed(8));
const sign = `<svg width="53" height="35" viewBox="0 0 64 42" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <defs>
    <g id="qb-slice">
      <path d="M1 13v4L29 30l24-11v-4L29 26Z" fill="var(--paper)" stroke-width="1.3"/>
      <path d="M2 16l2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m0 3 2-2m3 3v-4m2 3v-4m2 3v-4m3 3v-4m2 3v-4m2 3v-4m1 3v-4m2 3v-4m2 3v-4m2 3v-4m2 3v-4" stroke-width=".87"/>
      <path d="M1 13 25 2l28 13-24 11Z" fill="var(--paper)" stroke-width="1.35"/>
      <path d="m6 13 19-8 23 10-19 8Zm10 4 19-8M10 11l23 10M16 8l23 11M20 6l23 11" stroke-width=".95"/>
      <path d="M12 13l3 1 1-1-3-1Zm6 3 3 1 1-1-3-1Zm6 3 3 1 1-1-3-1Z" fill="currentColor"/>
    </g>
  </defs>
  <use href="#qb-slice" x="1" y="11"/>
  <use href="#qb-slice" x="9" class="qb-copper"/>
</svg>`;

function engraving(qx, qw) {
  const plate = (x, y, w, h, style = '') => `<g class="${style}" transform="translate(${x} ${y})">
    <path d="M0 0l-4 4v${h}h${w}l4-4H0Z" fill="url(#qb-wall)" stroke-width="1.1"/>
    <path d="M-2 7v${h-11}M7 ${h+2}h${w-15}" stroke-width=".6"/>
    <rect width="${w}" height="${h}" rx="1" fill="var(--paper)" stroke-width="1.5"/>
    <path d="M3 3h${w-6}v${h-6}H3Z" stroke-width=".68"/>
    <path d="M.5 2h9L2 3.5 1 ${h*.7}ZM${w-.4} ${h-2}h-12l10-2V${h*.65}Z" stroke="none" fill="currentColor"/>
  </g>`;
  const value = (n, x, y, axis, index) =>
    `<text x="${x}" y="${y}" data-${axis}="${index}">${num(n)}</text>`;
  return `<svg viewBox="0 0 400 164" class="qb-pair" fill="none" stroke="currentColor" text-anchor="middle" aria-hidden="true" stroke-linejoin="round">
    <defs>
      <pattern id="qb-wall" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><path d="M1 0v3" stroke-width="1.25"/></pattern>
      <pattern id="qb-fill" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-33)"><path d="M2 0v4" stroke-width="1" opacity=".23"/></pattern>
    </defs>
    <g font-size="21" font-style="italic" stroke="none" fill="currentColor">
      <text x="89" y="18">Q<tspan dy="4" font-size="15">X</tspan></text>
      <text x="303" y="18">Q<tspan dy="4" font-size="15">W</tspan></text>
    </g>
    <g transform="translate(0 11)">
    <path d="M182 76l13 13m0-13-13 13" stroke-width="1.65"/>
    ${plate(15,48,94,68,'qb-copper')}${plate(120,48,42,68)}
    ${plate(218,30,166,68,'qb-copper')}${plate(218,108,166,36)}
    <path d="M63 52v60M259 34v60m42-60v60m41-60v60m-83 18v27m42-27v27m41-27v27M219 64h164M15 82h94m11 0h42" opacity=".46" stroke-dasharray="1 3"/>
    <g data-selector="x">
      <path d="M20 53h84v27H20Z M125 53h32v27h-32Z" fill="currentColor" opacity=".09" stroke="none"/>
      <path d="M20 53h84v27H20Z M125 53h32v27h-32Z" fill="url(#qb-fill)" stroke="none"/>
      <path d="M19 79l86-.9-1 1.9ZM124 79l34-.9-.9 1.9ZM4 62l7 4-7 4 1-4Z" fill="currentColor" stroke="none"/>
    </g>
    <g data-selector="w">
      <path d="M224 35h32v58h-32Z M224 113h32v26h-32Z" fill="currentColor" opacity=".09" stroke="none"/>
      <path d="M224 35h32v58h-32Z M224 113h32v26h-32Z" fill="url(#qb-fill)" stroke="none"/>
      <path d="M255 34l1 60h-2ZM255 112l1 28h-2ZM235 19l5 1 5-1-5 8Z" fill="currentColor" stroke="none"/>
    </g>
    <g font-size="21" fill="currentColor" stroke="none">
      ${qx.map((n,k) => value(n, [40,84,141][k%3], 73+32*Math.floor(k/3), 'row', Math.floor(k/3))).join('')}
      ${qw.map((n,k) => value(n, 240+41*(k%4), [56,88,133][k>>2], 'col', k%4)).join('')}
    </g>
    </g>
  </svg>`;
}

export function mount(reader, signal) {
  const figure = reader.querySelector('a.enlarge[href$="/1813877be432a47367.png"]')?.closest('figure');
  if (!figure || reader.querySelector('.blockwise')) return;
  const link = reader.querySelector('link[data-plate]');
  if (!getComputedStyle(reader).getPropertyValue('--qb-ready')) {
    link?.addEventListener('load', () => mount(reader, signal), { once: true, signal });
    return;
  }
  const data = trace(reader);
  if (!data) return;
  const { qx, qw, cells } = data;
  const sheet = document.createElement('details');
  sheet.className = 'blockwise';
  sheet.innerHTML = `<summary>${sign}<span>Tile 1 + Tile 2</span></summary>
    ${engraving(qx, qw)}
    <div class="qb-work" aria-hidden="true"></div>
    <div class="qb-errors" role="radiogroup" tabindex="-1" aria-label="Relative error (%)">
      <div>Relative error (%)</div>
      <div class="qb-values">${cells.map(c =>
        `<button type="button" role="radio" aria-label="Y[${c.i+1}, ${c.j+1}] · ${decimal(c.error)}%">${decimal(c.error).slice(0,-4)}<span>${decimal(c.error).slice(-4)}</span></button>`).join('')}</div>
    </div>
    <div class="qb-spoken" role="status" aria-atomic="true"></div>`;
  const $ = selector => sheet.querySelector(selector);
  const controls = [...sheet.querySelectorAll('button')];
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ring.setAttribute('viewBox', '0 0 100 39');
  ring.setAttribute('preserveAspectRatio', 'none');
  ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = `<path fill="currentColor" d="M19 4C51 1 91-2 97 11C105 28 96 36 76 36Q46 38 19 37C-8 36-4 3 20 3L37 2C12 5 1 6 2 21C3 37 17 37 51 35C76 34 99 38 98 19C97 1 79 2 19 4ZM56 37L83 34L70 37Z"/>`;
  function line({ product, a, b, scaled }, tile, factors) {
    return `<div class="qb-tile">
      <i>Tile ${tile}</i>
      <span>${factors}</span>
      <svg class="qb-brace" viewBox="0 0 180 14" preserveAspectRatio="none">
        <path d="M0 0Q1 4 12 4H76Q88 4 90 12Q92 4 104 4H168Q179 4 180 0Q180 6 168 6H104Q92 6 90 14Q88 6 76 6H12Q0 6 0 0Z" fill="currentColor"/>
      </svg>
      <span class="qb-product">${num(product)}</span>
      <span class="qb-scales">${decimal(a)}&thinsp;×&thinsp;${decimal(b)}</span>
      <span class="qb-names"><i>Scales X</i><i>Scales W</i></span>
      <span class="qb-part">≈ ${decimal(scaled)}</span>
    </div>`;
  }
  let index = 0;
  function show(n) {
    index = n;
    const { i, j, first, second, total, fp32 } = cells[index];
    controls[n].append(ring);
    controls.forEach((btn, k) => {
      btn.tabIndex = k === index ? 0 : -1;
      btn.setAttribute('aria-checked', k === index);
    });
    $('[data-selector=x]').setAttribute('transform', `translate(0 ${32 * i})`);
    $('[data-selector=w]').setAttribute('transform', `translate(${41 * j} 0)`);
    for (const item of sheet.querySelectorAll('[data-row],[data-col]')) {
      item.classList.toggle('qb-active', +item.dataset.row === i || +item.dataset.col === j);
    }
    const term = (a, b) => num(a) + '×' + (b < 0 ? '(' + num(b) + ')' : num(b));
    const middle = qx[3 * i + 1];
    const left = term(qx[3 * i], qw[j]) + (middle < 0 ? ' − ' : ' + ') + term(Math.abs(middle), qw[4 + j]);
    const right = term(qx[3 * i + 2], qw[8 + j]);
    $('.qb-work').innerHTML = `
      ${line(first, 1, left)}${line(second, 2, right)}
      <svg class="qb-joint" viewBox="0 0 440 28" preserveAspectRatio="none" fill="none" stroke="currentColor">
        <path d="M339 0v5q0 8-12 8h-91" stroke-width="1.1"/>
        <path class="qb-copper" d="M101 0v5q0 8 12 8h91" stroke-width="1.1"/>
        <path d="M220 5v16m-8-8h16" stroke-width="1.85"/>
        <path class="qb-copper" d="M199 10l8 3-8 3 1-3Z" fill="currentColor"/>
        <path d="M241 10l-8 3 8 3-1-3Z" fill="currentColor"/>
      </svg>
      <div class="qb-sum">
        <span>Final <i>Y</i> = ${decimal(total)}</span>
        <span><i>Y</i><sub>FP32</sub> = ${fp32}</span>
      </div>`;
    const speak = (part, k) => `Tile ${k}, ${num(part.product)} / (Scales X ${decimal(part.a)} × Scales W ${decimal(part.b)}) ≈ ${decimal(part.scaled)}`;
    $('.qb-spoken').textContent = `Q X [${qx.slice(3 * i, 3 * i + 3).join(', ')}] × Q W [${qw[j]}, ${qw[4 + j]}, ${qw[8 + j]}]. ${speak(first, 1)}. ${speak(second, 2)}. Final Y ${decimal(total)}. Y FP32 ${fp32}.`;
  }
  const saved = history.state?.fourBits;
  if (saved?.open) sheet.open = true;
  show(Number.isInteger(saved?.cell) && controls[saved.cell] ? saved.cell : 0);
  $('summary').addEventListener('click', () => {
    if (!sheet.open) requestAnimationFrame(() => {
      if (!signal.aborted && sheet.open) sheet.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }, { signal });
  const snapshot = () => ({ open: sheet.open, cell: index });
  const save = () => history.replaceState({ ...history.state, fourBits: snapshot() }, '');
  sheet.addEventListener('toggle', save, { signal });
  reader.addEventListener('reader:remember', ({ detail }) => { detail.fourBits = snapshot(); }, { signal });
  controls.forEach((btn, k) => {
    btn.addEventListener('click', () => { show(k); save(); }, { signal });
    btn.addEventListener('keydown', e => {
      const next = {
        ArrowUp: (k + 4) % 8, ArrowDown: (k + 4) % 8,
        ArrowLeft: (k + 7) % 8, ArrowRight: (k + 1) % 8,
        Home: 0, End: 7
      }[e.key];
      if (next === undefined || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      show(next);
      controls[next].focus({ preventScroll: true });
      controls[next].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      if (!e.repeat) save();
    }, { signal });
  });
  // A held arrow can exceed WebKit’s history update limit.
  sheet.addEventListener('keyup', event => {
    if (event.target.matches('button') && history.state?.fourBits?.cell !== index) save();
  }, { signal });
  figure.after(sheet);
}
