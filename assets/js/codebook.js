// Reproduce the three four-entry tables from the code in The algorithm.
const rad = Math.PI / 180;
const bits = ['00', '01', '10', '11'];
const angle = a => a.toFixed(1) + '°';
const exponent = level => 2 ** (level - 1) - 1;
const midpoints = c => [0, (c[0] + c[1]) / 2, 45, (c[2] + c[3]) / 2, 90];

function codebook(level) {
  const n = 10_000;
  const grid = t => 90 * t / (n - 1);
  const power = exponent(level);
  const weights = Float64Array.from({length:n}, (_, t) => Math.sin(2 * grid(t) * rad) ** power);
  const sum = weights.reduce((x, y) => x + y);
  let t = 0, mass = weights[0];
  let centers = bits.map((_, i) => {
    const target = (i + .5) * sum / 4;
    while (mass < target) mass += weights[++t];
    return grid(t);
  });
  for (let step = 0; step < 64; step++) {
    const edges = midpoints(centers);
    t = 0;
    const updated = centers.map((_, i) => {
      let total = 0, moment = 0;
      while (t < n && grid(t) < edges[i + 1]) {
        total += weights[t];
        moment += weights[t] * grid(t++);
      }
      return moment / total;
    });
    if (centers.every((x, i) => Math.abs(updated[i] - x) * rad < 1e-7)) return updated;
    centers = updated;
  }
  return centers;
}

// The scale increases clockwise, with the 45° mark at the crown.
function point(a, r) {
  const u = (a - 45) * rad;
  return [r * Math.sin(u), -r * Math.cos(u)].map(v => +v.toFixed(2)).join(' ');
}
function arc(r, a = 0, b = 90) {
  return `M${point(a,r)}A${r} ${r} 0 0 ${+(b > a)} ${point(b,r)}`;
}
function band(r, width, a = 0, b = 90) {
  return arc(r,a,b) + arc(r-width,b,a).replace('M','L') + 'Z';
}
function marks() {
  let strokes = '', labels = '';
  for (let a = 0; a <= 90; a++) {
    const length = a % 15 === 0 ? 16 : a % 5 === 0 ? 12 : a % 2 === 0 ? 7 : 5;
    strokes += `M${point(a,294)}L${point(a,294-length)}`;
    if (a % 15 === 0) {
      const align = a === 0 ? 'text-anchor="start" x="5"' : a === 90 ? 'text-anchor="end" x="-5"' : '';
      labels += `<text transform="rotate(${a-45})" y="-257" ${align}>${a}°</text>`;
    }
  }
  return `<path d="${strokes}" stroke-width="1.2"/>
    <g stroke="none" fill="currentColor" font-size="22" text-anchor="middle">${labels}</g>`;
}

function quadrant() {
  return `<svg viewBox="-256 -332 512 365" class="pq-face" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs>
      <pattern id="pq-scratch" width="3.3" height="3.3" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M1 0v4" stroke-width="1.1"/></pattern>
      <pattern id="pq-screen" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><path d="M1 0v6" stroke-width=".8"/></pattern>
      <g id="pq-screw">
        <circle r="5" fill="var(--paper)" stroke-width="1.4"/><circle r="3.6"/>
        <path d="M-2.3 2l4.6-4" stroke-width="1.45"/>
      </g>
      <g id="pq-post" stroke-width="1.15">
        <path d="M0-301H-13Q-16-290-8-281V-229Q-13-214-10-209L-10-91Q-10-57-22-32L-22-7H0Z" fill="var(--paper)" stroke-width="1.8"/>
        <path d="M0-297H-10V-284L-5-279V-225L-8-215V-76L-3-66V-31H0Z"/>
        <path d="M-7-209V-72L-3-64V-218Z" fill="url(#pq-scratch)"/>
        <path d="M-8-89Q-8-57-21-31V-18L-8-43Z" fill="currentColor"/>
        <path d="M-8-215H0M-7-210H0M-7-102H0M-7-95H0M-18-33H0M-19-29H0"/>
        <use href="#pq-screw" x="-6" y="-290"/>
      </g>
    </defs>
    <g stroke-width=".8" opacity=".55">
      <path d="${[50,100,150,200].map(r => arc(r)).join('')}"/>
      <path d="${[15,30,45,60,75].map(a => 'M0 0L'+point(a,204)).join('')}" stroke-dasharray="2 4"/>
    </g>
    <g data-field></g>
    <use href="#pq-post" transform="rotate(-45)"/>
    <use href="#pq-post" transform="scale(-1 1)rotate(-45)"/>
    <path d="${band(301,8)}${band(213,6)}" fill="url(#pq-scratch)" stroke-width="1.6"/>
    <path d="${band(296,47)}" fill="var(--paper)" stroke-width="1.4"/>
    <path d="${arc(299)}${arc(293)}${arc(252)}${arc(210)}" stroke-width=".9"/>
    ${marks()}
    <g data-sectors></g>
    <g data-snapped class="pq-brass" stroke-width="1.8">
      <path d="M-8 5L-6-115L-3-183L-8-178L0-211L8-178L3-183L6-115L8 5Z" fill="var(--paper)"/>
      <path d="M0-211L0-183L-8-178ZM0-183V-11H5Z" fill="currentColor" stroke="none"/>
      <path d="M-5-112H5M-4-119H5M-6-57H6M-6-52H6M-6-47H6M-1-119L-2-174" stroke-width=".9"/>
    </g>
    <g data-hand stroke-width="1.6">
      <path d="M-4 2L-1-153L0-168L1-153L4 2Z" fill="currentColor" stroke-width=".85"/>
      <path d="M0-29L-.6-148" stroke="var(--paper)" stroke-width="1.1"/>
      <path d="M-31-308l-10-8 13-3-4 5ZM31-308l10-8-13-3 4 5Z" fill="currentColor" stroke-width="1"/>
      <path d="M-7-304L0-282L7-304Z" fill="var(--paper)" stroke-width="1.8"/>
      <path d="M0-285V-301H6Z" fill="currentColor"/>
      <path d="M-16-300Q-24-305-22-317L-17-325H17L22-317Q24-305 16-300Z" fill="var(--paper)" stroke-width="2.2"/>
      <path d="M-17-301H17L21-305H-21Z" fill="url(#pq-scratch)"/>
      <path d="M-13-321l-3 13m-1-11-2 9m10-11-3 13M13-321l3 13m1-11 2 9m-10-11 3 13" stroke-width="1.05"/>
      <text y="-305" text-anchor="middle" fill="currentColor" stroke="none" font-size="23" font-style="italic">θ</text>
    </g>
    <g stroke-width="1.5">
      <circle cy="3" r="24" fill="url(#pq-scratch)"/>
      <circle r="24" fill="var(--paper)" stroke-width="2.2"/>
      <circle r="21.5" stroke-width=".8"/>
      <circle r="19" class="pq-brass" fill="url(#pq-scratch)"/>
      <path d="M-14-7L-6-14H7L14-7V7L7 14H-7L-14 7Z" fill="var(--paper)"/>
      <circle r="11"/><circle r="9" stroke-width=".88"/>
      <path d="M-5 5L5-5M-6 4L4-6"/>
    </g>
  </svg>`;
}

function sectors(centers) {
  const edge = midpoints(centers);
  return centers.map((a, i) => `<g data-bin="${i}">
    <path class="pq-bin" d="${band(249,36,edge[i],edge[i+1])}"/>
    <path d="M${point(a,211)}L${point(a,218)}" stroke-width="2"/>
    <text transform="rotate(${a-45})" y="-224" fill="currentColor" text-anchor="middle" font-size="21" stroke="none">${bits[i]}</text>
  </g>`).join('');
}

function field(level, centers) {
  const power = exponent(level);
  const rose = Array.from({length:181}, (_, t) => point(t / 2, 200 * Math.sin(t * rad) ** power));
  const edges = midpoints(centers);
  return `<path d="M${rose.join('L')}" class="pq-brass" stroke-width="1.6" fill="url(#pq-screen)"/>
    <path d="${edges.slice(1,-1).map(a => 'M0 0L' + point(a,207)).join('')}" stroke-dasharray="6 3" stroke-width="1.3"/>`;
}

const seal = `<svg width="52" height="42" viewBox="0 0 56 45" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round">
  <path d="M28 41L1 14Q28-9 55 14L28 41L12 12Q26 1 43 11L28 41" fill-rule="evenodd"/>
  <path d="M2 15Q28-7 54 15M6 18Q28-1 50 18M8 20Q28 2 48 20M10 22Q28 5 46 22M20 33Q28 26 36 33"/>
  <path d="M5 12l3 3m0-5 3 4m0-6 2 4m2-6 2 4m1-5 2 4m2-5 1 4m2-5v4m3-4v4m3-4v4m3-3-1 4m5-3-2 4m5-3-2 4m6-2-2 4m5-2-3 4m6-2-3 3"/>
  <path d="M28 41L40 5L26 38Z" fill="currentColor"/>
  <path d="M28 41L22 15L28 41M22 34L8 16" stroke-width="1.7"/>
  <circle cx="28" cy="40" r="4" fill="var(--paper)"/><circle cx="28" cy="40" r="2"/>
</svg>`;

export function mount(reader, signal) {
  if (reader.querySelector('figure.angles:not(:has(canvas))')) import('./angles.js' + new URL(import.meta.url).search).then(m => signal.aborted || m.mount(reader, signal)).catch(() => {});
  const figure = reader.querySelector('a.enlarge[href$="/691ab97e0b2a29ce4f.jpeg"]')?.closest('figure');
  if (!figure || reader.querySelector('.polar-key')) return;
  if (!getComputedStyle(reader).getPropertyValue('--pq-ready')) {
    reader.querySelector('link[data-plate]')?.addEventListener('load', () => mount(reader, signal), { once:true, signal });
    return;
  }
  const panel = document.createElement('details');
  panel.className = 'polar-key';
  panel.innerHTML = `<summary>${seal}<span>Codebook</span></summary>
    <div class="pq-choose" role="group" aria-label="Level">
      <i>Level</i>${[2,3,4].map(n => `<button type="button" data-level="${n}">${n}</button>`).join('')}
      <span class="pq-formula"><span aria-hidden="true"></span><i></i></span>
    </div>
    <div class="pq-sweep" role="slider" tabindex="0" aria-label="Angle" aria-valuemin="0" aria-valuemax="90"></div>
    <div class="pq-read">
      <button type="button" aria-label="−1°">−</button>
      <output aria-live="off"></output>
      <button type="button" aria-label="+1°">+</button>
    </div>
    <table aria-label="Codebook"></table>`;
  const $ = sel => panel.querySelector(sel);
  const wheel = $('.pq-sweep');
  const saved = history.state?.codebook;
  let level = [2, 3, 4].includes(saved?.level) ? saved.level : 3;
  let input = Number.isFinite(saved?.input) ? saved.input : 23;
  const books = new Map();
  let centers, bin;
  function setAngle(a) {
    input = Math.min(90, Math.max(0, Math.round(a * 10) / 10));
    const next = midpoints(centers).slice(1).findIndex(end => input <= end);
    $('[data-hand]').setAttribute('transform', `rotate(${input - 45})`);
    if (bin !== next) {
      bin = next;
      $('[data-snapped]').setAttribute('transform', `rotate(${centers[bin] - 45})`);
      for (const item of panel.querySelectorAll('[data-bin]')) item.classList.toggle('pq-hit', +item.dataset.bin === bin);
    }
    const text = `${angle(input)} → ${bits[bin]} → ${centers[bin].toFixed(3)}°`;
    $('.pq-read output').textContent = 'θ = ' + text;
    wheel.setAttribute('aria-valuenow', input);
    wheel.setAttribute('aria-valuetext', text);
  }
  function setLevel(n) {
    if (!wheel.firstChild) wheel.innerHTML = quadrant();
    level = n;
    for (const b of panel.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', +b.dataset.level === level);
    if (!books.has(n)) books.set(n, codebook(n));
    centers = books.get(n);
    $('.pq-formula i').innerHTML = 'sin<sup>' + exponent(level) + '</sup>(2θ)';
    $('[data-field]').innerHTML = field(n, centers);
    $('[data-sectors]').innerHTML = sectors(centers);
    const row = (label, values, tag = 'td') => `<tr><th scope="row">${label}</th>${values.map((value, i) =>
      `<${tag} data-bin="${i}">${value}</${tag}>`).join('')}</tr>`;
    $('table').innerHTML = `<thead>${row('Index', bits, 'th')}</thead><tbody>
      ${row('centroids', centers.map(angle))}
      ${row('cos_table', centers.map(x => Math.cos(rad * x).toFixed(3)))}
      ${row('sin_table', centers.map(x => Math.sin(rad * x).toFixed(3)))}
    </tbody>`;
    bin = undefined;
    setAngle(input);
  }
  const snapshot = () => ({ open:panel.open, level, input });
  const save = () => history.replaceState({ ...history.state, codebook:snapshot() }, '');
  const on = (node, event, callback) => node.addEventListener(event, callback, { signal });
  on(reader, 'reader:remember', ({detail}) => { detail.codebook = snapshot(); });
  if (saved?.open) { setLevel(level); panel.open = true; }
  on(panel, 'toggle', () => {
    if (panel.open && !wheel.firstChild) setLevel(level);
    save();
  });
  on($('summary'), 'click', () => {
    if (panel.open) return;
    if (!wheel.firstChild) setLevel(level);
    requestAnimationFrame(() => {
      if (panel.open && !signal.aborted) panel.scrollIntoView({ block:'nearest', behavior:'instant' });
    });
  });
  for (const b of panel.querySelectorAll('[data-level]')) on(b, 'click', () => { setLevel(+b.dataset.level); save(); });
  for (const b of panel.querySelectorAll('.pq-read button')) {
    on(b, 'click', () => { setAngle(input + (b.textContent === '+' ? 1 : -1)); save(); });
  }
  on(wheel, 'keydown', e => {
    const step = e.shiftKey ? .1 : 1;
    const a = { ArrowLeft:input-step, ArrowDown:input-step, ArrowRight:input+step, ArrowUp:input+step,
      Home:0, End:90, PageUp:input+10, PageDown:input-10 }[e.key];
    if (a === undefined || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    setAngle(a);
    if (!e.repeat) save();
  });
  on(wheel, 'keyup', e => { if (e.key.startsWith('Arrow') || e.key.startsWith('Page')) save(); });
  let start;
  function move(e) {
    const svg = $('.pq-face');
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (Math.hypot(p.x, p.y) >= 35) setAngle(45 + Math.atan2(p.x, -p.y) / rad);
  }
  on(wheel, 'pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    start = input;
    wheel.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch') move(e);
  });
  on(wheel, 'pointermove', e => { if (wheel.hasPointerCapture(e.pointerId)) move(e); });
  on(wheel, 'pointerup', e => {
    if (!wheel.hasPointerCapture(e.pointerId)) return;
    move(e);
    save();
  });
  on(wheel, 'pointercancel', e => { if (e.isPrimary) setAngle(start); });
  figure.after(panel);
}
