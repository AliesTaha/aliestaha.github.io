export function mount(reader, signal) {
  // Each plate starts as an independent worked example in the HTML.
  const all = (parent, selector) => Array.from(parent.querySelectorAll(selector));
  function enable(plate) {
    for (const node of all(plate, '[data-enhance]')) node.hidden = false;
  }

  function choices(plate, key, select, initial) {
    const buttons = all(plate, '[data-' + key + ']');
    function choose(button) {
      for (const item of buttons) item.setAttribute('aria-pressed', item === button);
      select(Number(button.dataset[key]));
    }
    for (const button of buttons) button.addEventListener('click', () => choose(button));
    choose(buttons.find(b => b.dataset[key] === initial) || buttons.find(b => b.getAttribute('aria-pressed') === 'true'));
  }

  function stepper(plate, render) {
    const slider = plate.querySelector('input');
    const label = plate.querySelector('output');
    const back = plate.querySelector('[data-back]');
    const next = plate.querySelector('[data-next]');
    const run = plate.querySelector('[data-run]');
    const motion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let timer;

    function stop() {
      clearInterval(timer);
      timer = null;
      run.textContent = 'Run';
    }
    run.addEventListener('click', () => {
      if (timer) return stop();
      set(1);
      run.textContent = 'Stop';
      timer = setInterval(() => {
        if (document.hidden || motion.matches || document.documentElement.hasAttribute('data-still')) {
          stop();
          return;
        }
        set(slider.valueAsNumber + 1);
        if (slider.value === slider.max) stop();
      }, 1150);
    });
    plate.addEventListener('click', event => {
      if (timer && event.target !== run) stop();
    }, true);
    plate.addEventListener('keydown', event => {
      if (timer && (event.target !== run || event.key === 'Escape')) stop();
    });
    document.addEventListener('visibilitychange', stop, { signal });
    signal.addEventListener('abort', stop, { once: true });
    window.addEventListener('pagehide', stop, { signal });
    if (window.IntersectionObserver) {
      const observer = new IntersectionObserver(reports => { const entry = reports.at(-1);
        if (timer && !entry.isIntersecting) stop();
      });
      observer.observe(run);
      signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }

    function set(step, count = Number(slider.max)) {
      slider.max = count;
      slider.value = step;
      label.textContent = step + ' / ' + count;
      // Preserve keyboard focus on reaching either end.
      back.setAttribute('aria-disabled', step <= 1);
      next.setAttribute('aria-disabled', step >= count);
      render(step);
    }
    back.addEventListener('click', () => {
      if (slider.valueAsNumber > 1) set(slider.valueAsNumber - 1);
    });
    next.addEventListener('click', () => {
      if (slider.valueAsNumber < Number(slider.max)) set(slider.valueAsNumber + 1);
    });
    slider.addEventListener('input', () => {
      if (timer) stop();
      set(slider.valueAsNumber);
    });
    return set;
  }

  function tiles(plate) {
    const [a, b, c] = all(plate, '.ana-cells').map(grid => all(grid, '.ana-cell'));
    const A = a.map(cell => Number(cell.textContent));
    const B = b.map(cell => Number(cell.textContent));
    const equation = plate.querySelector('[data-equation]');
    const sumLabel = plate.querySelector('.ana-sum');
    const readout = plate.querySelector('[role=status]');
    let size, position = saved?.position ?? 6, step = saved?.product ?? 2;
    const inTile = (i, j) => Math.floor(i / size) === Math.floor(j / size);
    const product = (row, col, k) => A[4 * row + k] * B[4 * k + col];

    function paint(n) {
      step = n;
      const row = Math.floor(position / 4), col = position % 4;
      let sum;
      for (let i = 0; i < 16; i++) {
        const y = Math.floor(i / 4), x = i % 4;
        const fromA = inTile(row, y), fromB = inTile(col, x);
        a[i].classList.toggle('ana-load', fromA && x === n - 1);
        b[i].classList.toggle('ana-load', fromB && y === n - 1);
        a[i].classList.toggle('ana-line', y === row);
        b[i].classList.toggle('ana-line', x === col);
        a[i].classList.toggle('ana-current', y === row && x === n - 1);
        b[i].classList.toggle('ana-current', x === col && y === n - 1);
        const active = fromA && fromB;
        let value = 0;
        for (let k = 0; k < n; k++) value += product(y, x, k);
        if (position === i) sum = value;
        c[i].classList.toggle('ana-current', position === i);
        c[i].classList.toggle('ana-load', active);
        c[i].textContent = active ? value : '·';
        const status = active ? (n === 4 ? 'total ' : 'subtotal ') + value : 'outside the tile';
        c[i].setAttribute('aria-label', 'Row ' + (y + 1) + ', column ' + (x + 1) + ', ' + status);
        c[i].setAttribute('aria-pressed', position === i);
        c[i].tabIndex = position === i ? 0 : -1;
      }
      plate.querySelector('[data-total]').textContent = step === 4 ? '' : ' so far';
      const factors = k => A[4 * row + k] + ' × ' + B[4 * k + col];
      equation.replaceChildren();
      for (let k = 0; k < n; k++) {
        const term = document.createElement(k === n - 1 ? 'b' : 'span');
        term.textContent = factors(k);
        if (k) equation.append(' + ');
        equation.append(term);
      }
      plate.querySelector('[data-value]').textContent = sum;
      const words = equation.textContent.replaceAll('×', 'times').replaceAll('+', 'plus');
      sumLabel.setAttribute('aria-label', words + ' equals ' + sum);
      const prior = sum - product(row, col, n - 1);
      const where = 'Row ' + (row + 1) + ', column ' + (col + 1) + '. ';
      const action = 'Add ' + (sum - prior) + ' to ' + prior + ' to get ' + sum + '.';
      readout.textContent = where + action + (n === 4 ? ' Tile complete.' : '');
    }

    function resize(s) {
      size = s;
      const count = 16 / (s * s);
      plate.querySelector('.ana-cost').textContent =
        (2 * s) + ' inputs · ' + (s * s) + ' products · ' + s + '× input reuse';
      plate.querySelector('.ana-tally').textContent =
        count + (count === 1 ? ' tile' : ' tiles') + ' × 4 steps × ' + (2 * s) + ' inputs × 2 B (BF16) = ' + (256 / s) + ' bytes.';
      paint(step);
    }

    choices(plate, 'size', resize, saved?.size);
    c[0].parentElement.setAttribute('aria-label', 'Matrix C. Use arrow keys to change the selected entry.');
    c.forEach((cell, i) => {
      cell.disabled = false;
      cell.addEventListener('keydown', event => {
        const { key } = event;
        let index = i;
        if (key === 'ArrowUp' && i >= 4) index -= 4;
        else if (key === 'ArrowDown' && i < 12) index += 4;
        else if (key === 'ArrowLeft' && i % 4 > 0) index--;
        else if (key === 'ArrowRight' && i % 4 < 3) index++;
        else if (!key.startsWith('Arrow')) return;
        event.preventDefault();
        if (index !== i) {
          position = index;
          paint(step);
          c[index].focus();
        }
      });
      cell.addEventListener('click', () => {
        position = i;
        paint(step);
      });
    });
    stepper(plate, paint)(step);
    enable(plate);
  }

  function memory(plate) {
    const stops = all(plate, '.ana-stops p');
    function show(n) {
      plate.dataset.stage = n;
      for (const region of all(plate, '[data-phase]')) {
        region.classList.toggle('ana-active', Number(region.dataset.phase) === n);
      }
      stops.forEach((p, i) => { p.hidden = n !== i + 1; });
    }
    choices(plate, 'stop', show, saved?.stop);
    // An alternative pointer target for the same four labelled buttons.
    for (const region of all(plate, '[data-phase]')) {
      region.addEventListener('click', () => {
        plate.querySelector('[data-stop="' + region.dataset.phase + '"]').click();
      });
    }
    enable(plate);
  }

  // Six input pairs in order. A load occupies its slot through the end of
  // its MMA step. An accumulator can be reused only after the store step.
  function schedule(mode) {
    const columns = [];
    let loaded = 0, multiplied = 0, stored = 0;
    while (stored < 2) {
      const write = multiplied >= (stored + 1) * 3;
      const mma = loaded > multiplied && (!write || mode === 2);
      const load = loaded < 6 && (mode ? loaded - multiplied < 2 : !mma && !write);
      columns.push({
        load: load ? ++loaded : null,
        mma: mma ? ++multiplied : null,
        store: write ? ['X', 'Y'][stored++] : null
      });
    }
    return columns;
  }

  function pipeline(plate) {
    const table = plate.querySelector('table');
    const caption = table.querySelector('caption span');
    const rows = all(table, 'tr');
    const rule = plate.querySelector('.ana-rule');
    const readout = plate.querySelector('[role=status]');
    const explain = [
      'Shared memory × 1 · TMEM × 1',
      'Shared memory × 2 · TMEM × 1',
      'Shared memory × 2 · TMEM × 2'
    ];
    let plan;
    const set = stepper(plate, n => {
      for (const row of rows) {
        row.querySelector('.ana-now')?.classList.remove('ana-now');
        row.cells[n].classList.add('ana-now');
      }
      const {load, mma, store} = plan[n - 1];
      const work = [];
      if (load) work.push('Load pair ' + load);
      if (mma) work.push('Multiply pair ' + mma + ' into ' + (mma <= 3 ? 'X' : 'Y'));
      if (store) work.push('Write out ' + store);
      readout.textContent = 'Step ' + n + '. ' + work.join('. ') + '.';
    });

    function draw(mode) {
      plan = schedule(mode);
      rule.textContent = explain[mode];
      for (const row of rows) row.replaceChildren(row.cells[0]);
      plan.forEach(({load, mma, store}, i) => {
        [i + 1, load, mma, store].forEach((action, lane) => {
          const cell = rows[lane].insertCell();
          cell.textContent = action ?? '·';
          if (!action) cell.setAttribute('aria-label', 'idle');
        });
      });
      const start = plan.findIndex(step => step.mma === 4) + 1;
      caption.textContent = 'Pair 4 runs at step ' + start + ' of ' + plan.length;
      // Align the schedules on the write of X to make the dependency visible.
      set(plan.findIndex(step => step.store === 'X') + 1, plan.length);
    }
    // The scrubber also supports arrow keys, Home and End.
    table.addEventListener('click', event => {
      const cell = event.target.closest('td');
      if (cell) set(cell.cellIndex);
    });
    choices(plate, 'mode', draw, saved?.mode);
    if (saved?.step) set(saved.step);
    enable(plate);
  }


  const plate = reader.querySelector('.ana-plate');
  const saved = history.state?.matmul;
  // The original figures number elements from 1. XOR uses the zero-based column.
  const loom = reader.querySelector('.weave');
  if (loom) {
    const options = all(loom, 'input');
    const sources = all(loom, '.weave-sources i');
    const banks = all(loom, '.weave-banks div');
    const wires = all(loom, 'svg g');
    const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let positions, frame;
    function route() {
      const column = Number(loom.querySelector('input:checked').value) - 1;
      const base = column & ~3;
      const swap = loom.querySelector('[data-layout="1"]').getAttribute('aria-pressed') === 'true';
      const ends = sources.map((node, row) => {
        node.textContent = swap ? '^' + row.toString(2).padStart(2, '0') : '';
        return (column ^ (swap ? row : 0)) - base;
      });
      banks.forEach((node, i) => {
        node.toggleAttribute('data-lit', ends.includes(i));
        node.textContent = 'Bank ' + (base + i);
      });
      const count = loom.querySelector('.weave-count');
      count.textContent = 'Element ' + (column + 1) + ' · column ' + column + ' · ' + (swap ? '1 cycle' : '4 cycles');
      count.setAttribute('aria-label', count.textContent + '. ' + ends.map((end, row) =>
        'Row ' + row + ' to bank ' + (base + end)).join(', '));

      loom.toggleAttribute('data-cross', swap);
      cancelAnimationFrame(frame);
      const from = positions;
      const start = performance.now();
      function paint(now) {
        const t = !from || still.matches || document.documentElement.hasAttribute('data-still')
          ? 1 : Math.min(1, Math.max(0, (now - start) / 420));
        positions = ends.map((end, row) => {
          // Separate the low-bit exchanges so a four-way reversal can be traced
          // through two successive crossings, even at phone width.
          const a = 24 + row * 48;
          const low = swap ? (row ^ (column & 1)) * 48 + 24 : (a + 24 + end * 48) / 2;
          const ease = t * t * (3 - 2 * t);
          const mix = (i, goal) => t === 1 ? goal : from[row][i] + (goal - from[row][i]) * ease;
          const mid = mix(0, low);
          const y = mix(1, 24 + end * 48);
          const slope = mix(2, swap ? 0 : (24 + end * 48 - a) * .23);
          const curve = 'M0 ' + a + ' C65 ' + a + ' 100 ' + (mid - slope) + ' 152 ' + mid +
            ' S250 ' + y + ' 320 ' + y;
          for (const path of wires[row].children) path.setAttribute('d', curve);
          return [mid, y, slope];
        });
        if (t < 1) frame = requestAnimationFrame(paint);
      }
      paint(start);
    }
    options[saved?.element ?? 5].checked = true;
    choices(loom, 'layout', route, saved?.layout);
    loom.addEventListener('change', route, { signal });
    signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });
    loom.hidden = false;
  }
  const loupe = reader.querySelector('.ana-focus');
  if (loupe) {
    if (saved?.loupe) loupe.open = true;
    const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    loupe.querySelector('summary').addEventListener('click', () => {
      const turn = !loupe.open && !still.matches && !document.documentElement.hasAttribute('data-still');
      loupe.toggleAttribute('data-turned', turn);
    }, { signal });
    for (const event of ['animationend', 'animationcancel']) {
      loupe.addEventListener(event, () => loupe.removeAttribute('data-turned'), { signal });
    }
  }
  const draw = { tiles, memory, pipeline }[plate.id];
  if (draw) draw(plate);
  function snapshot() {
    const pressed = key => plate.querySelector('[data-' + key + '][aria-pressed="true"]')?.dataset[key];
    return {
      element: loom ? Number(loom.querySelector('input:checked').value) - 1 : undefined,
      layout: loom?.querySelector('[data-layout][aria-pressed="true"]').dataset.layout,
      loupe: loupe?.open, size: pressed('size'), mode: pressed('mode'), stop: pressed('stop'),
      position: all(plate, '[data-m=C] button').findIndex(cell => cell.getAttribute('aria-pressed') === 'true'),
      product: plate.querySelector('#tiles input')?.valueAsNumber,
      step: plate.querySelector('#pipeline input')?.valueAsNumber
    };
  }
  if (reader.matches('main.reader')) {
    if (loupe) {
      const save = () => history.replaceState({ ...history.state, matmul: snapshot() }, '');
      loupe.addEventListener('toggle', save, { signal });
      reader.querySelector('.gpu-cut').addEventListener('click', save, { signal });
    }
    if (loom) {
      const save = () => history.replaceState({ ...history.state, matmul: snapshot() }, '');
      loom.addEventListener('change', save, { signal });
      loom.addEventListener('click', event => {
        if (event.target.closest('[data-layout]')) save();
      }, { signal });
    }
    plate.addEventListener('click', event => {
      if (event.target.closest('a')) history.replaceState({ ...history.state, matmul: snapshot() }, '');
    });
  } else {
    reader.addEventListener('reader:remember', ({ detail }) => { detail.matmul = snapshot(); }, { signal });
  }
}
