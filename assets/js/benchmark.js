// Read the published cells directly. Preserve the table if the format changes.
export function mount(reader, signal) {
  compaction(reader, signal);
  const box = reader.querySelector('#high-effort');
  const table = box?.querySelector('table');
  if (!table?.tBodies.length) return;
  const rows = [...table.tBodies[0].rows];
  const results = rows.flatMap(row => [...row.cells].slice(2)).map(cell => {
    const pair = /^(\d+(?:\.\d+)?) \((\d+)K\)$/.exec(cell.textContent.trim());
    return pair && {cell, score: pair[1], tokens: pair[2]};
  });
  if (!results.length || results.some(x => !x) || results.length !== rows.length * 2) return;
  const limit = Math.max(...results.map(r => Number(r.tokens)));
  if (!limit) return;
  for (const { cell, score, tokens } of results) {
    const label = document.createElement('span');
    label.textContent = '(' + tokens + 'K)';
    cell.replaceChildren(score + ' ', label);
    cell.style.setProperty('--score', score + '%');
    cell.style.setProperty('--length', 100 * Number(tokens) / limit + '%');
  }
  const controls = document.createElement('div');
  controls.className = 'measure';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Bar scale');
  const axis = document.createElement('span');
  axis.setAttribute('aria-live', 'polite');
  function set(metric) {
    box.dataset.metric = metric;
    for (const button of controls.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.value === metric);
    }
    axis.textContent = metric === 'score' ? '0 – 100%' : '0 – ' + limit + 'K';
  }
  for (const [value, text] of [['score', 'Score'], ['tokens', 'Output tokens']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = value;
    button.textContent = text;
    button.setAttribute('aria-controls', box.id);
    button.addEventListener('click', () => {
      set(value);
      history.replaceState({...history.state, benchmark: value}, '');
    }, {signal});
    controls.append(button);
  }
  controls.append(axis);
  set(history.state?.benchmark === 'score' ? 'score' : 'tokens');
  box.before(controls);
  // A direct link to the table should reveal its controls as well.
  const reserve = () => box.style.setProperty('--axis', controls.offsetHeight + 'px');
  reserve();
  if (window.ResizeObserver) {
    const resize = new ResizeObserver(() => requestAnimationFrame(() => reserve()));
    resize.observe(controls);
    signal.addEventListener('abort', () => resize.disconnect(), {once: true});
  }
}

// Follow one outstanding tool call through the two lines of the equation.
function compaction(reader, signal) {
  if (!window.ResizeObserver) return;
  const phantom = reader.querySelector('.katex-display mphantom');
  const frame = phantom?.closest('.katex-display');
  const math = frame?.querySelector('math');
  if (!math || frame.classList.contains('compact-messages')) return;
  if (!getComputedStyle(frame).getPropertyValue('--compaction-ink')) {
    reader.querySelector('link[data-plate]')?.addEventListener('load',
      () => compaction(reader, signal), {once:true, signal});
    return;
  }
  const [before, after] = [...math.querySelectorAll('mtr')].map(row =>
    [...row.querySelectorAll('mi')].filter(letter => !phantom.contains(letter)));
  const arrow = math.querySelector('mpadded > mo');
  const sequence = row => row?.map(node => node.textContent).join('');
  if (!arrow || phantom.textContent.replace(/\s/g, '') !== 'ATATATA' ||
      sequence(before) !== 'ATATATAUSTUATAT' || sequence(after) !== 'USTUATAT') return;
  if (!before.every(m => m.getBoundingClientRect().width > 0)) return;

  frame.classList.add('compact-messages');

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  frame.append(svg);
  const panel = document.createElement('div');
  panel.className = 'compact-steps';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Compaction');
  panel.innerHTML = `
    <button type="button" aria-label="Previous step"></button>
    <output aria-atomic="true"></output>
    <button type="button" aria-label="Next step"></button>`;
  const [prev, next] = panel.querySelectorAll('button');
  for (const button of [prev,next]) {
    button.innerHTML = `<svg viewBox="0 0 40 16" aria-hidden="true">
      <path d="M1 8.1 Q15 7.2 30 7.25 Q29 5.1 25.5 2 Q32 5 39.5 8 Q31 11.3 25 14 Q30 9.5 30 8.7 Z" />
    </svg>`;
  }
  const status = panel.querySelector('output');
  frame.after(panel);
  const stages = [
    ['200K · trigger', 'U'],
    ['assistant summary', 'S'],
    ['tool call response', 'A → T'],
    ['user message', 'U'],
    ['full context · +32K', sequence(before).split('').join(' ')],
    ['Compaction', sequence(after).split('').join(' ')]
  ];
  let index = 0;
  function mark() {
    const box = frame.getBoundingClientRect();
    if (!box.width) return;
    const unit = parseFloat(getComputedStyle(frame).fontSize);
    const coords = node => {
      const r = node.getBoundingClientRect();
      const x = r.x - box.x + frame.scrollLeft;
      return {x:x+r.width/2, y:r.y-box.y, end:r.bottom-box.y};
    };
    const upper = before.map(coords), lower = after.map(coords);
    const start = upper[6], trigger = upper[7], response = upper[9];
    const cut = (start.x + trigger.x) / 2;
    const first = upper[0], last = upper.at(-1);
    svg.replaceChildren();
    function stroke(d, weight=1, dashed=false) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute('stroke-width', weight);
      if (dashed) path.setAttribute('stroke-dasharray','2.2 3');
      svg.append(path);
    }
    function sweep(a,b,y) {
      stroke(`M${a} ${y} Q${(a+b)*.5} ${y+1.6} ${b} ${y}`, 1.6);
      stroke(`M${a+2} ${y+2} L${b-2} ${y+1.5}`, .64);
    }
    stroke(`M${cut} ${first.y-unit*.24}V${lower[0].end+unit*.18}`,.85,true);
    if (index <= 2) {
      const x = start.x, y = start.y-unit*.22, w = response.x-x, h=unit*.78;
      stroke(`M${x} ${y} c${w*.15} ${-h} ${w*.9} ${-h} ${w} 0`,1,index < 2);
      if (index===2) {
        stroke(`M${x+w-5} ${y-3}l5 3 1-6`,1.3);
        sweep(x-unit*.34, x+unit*.34, start.end+3);
      }
    }
    const active = upper[index+7];
    if (index<4) sweep(active.x-unit*.32,active.x+unit*.32,active.end+3);
    if (index===4) sweep(first.x-unit*.35,last.x+unit*.35,first.end+3);
    if (index===5) sweep(lower[0].x-unit*.35,lower.at(-1).x+unit*.35,lower[0].end+3);

    // At enlarged text sizes only scroll inside the equation.
    const lo = (index === 5 ? trigger : start).x - unit*.4;
    const hi = (index === 5 ? last : index >= 3 ? upper[10] : response).x + unit*.4;
    if (lo < frame.scrollLeft || hi > frame.scrollLeft + frame.clientWidth) {
      const left = (lo+hi-frame.clientWidth)/2;
      const gaps = upper.slice(1).map((m,i) => (upper[i].x + m.x) / 2);
      frame.scrollLeft = left<=0 ? 0 : gaps.reduce((a,b) =>
        Math.abs(left-a) < Math.abs(left-b) ? a : b) - unit*.13;
    }
  }
  function select(n) {
    index = (n + stages.length) % stages.length;
    before.forEach((letter,i) => {
      const future = index < 4 && i > 7 + index;
      const active = (index<4 && i===7+index) || (index===2 && i===6);
      letter.classList.toggle('pending', future || (index===5 && i<7));
      letter.classList.toggle('current', active);
    });
    after.forEach(letter => {
      letter.classList.toggle('current', index===5);
      letter.classList.toggle('pending', index!==5);
    });
    const count = document.createElement('span');
    count.textContent = (index+1) + '/' + stages.length;
    const letters = document.createElement('span');
    letters.textContent = ' · ' + stages[index][1];
    status.replaceChildren(count, ' ' + stages[index][0], letters);
    mark();
  }
  prev.addEventListener('click', () => select(index-1), {signal});
  next.addEventListener('click', () => select(index+1), {signal});
  panel.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const dest = {ArrowRight:index+1, ArrowLeft:index-1, Home:0, End:stages.length-1}[event.key];
    if (typeof dest !== 'number') return;
    event.preventDefault();
    select(dest);
  }, {signal});
  select(index);
  const resize = new ResizeObserver(() => requestAnimationFrame(() => mark()));
  resize.observe(frame);
  resize.observe(math);
  signal.addEventListener('abort', () => resize.disconnect(), {once:true});
}
