// Both margins travel through the same print. Set both clocks together.
(() => {
  // Follow the actual crossing, including a reversal or a drag released
  // between stops. A stationary boat and direct links never leave a wake.
  const boat = document.querySelector('.city-boat');
  if (boat) {
    boat.addEventListener('transitionrun', event => {
      if (event.target !== boat || event.propertyName !== 'transform') return;
      const rail = boat.parentElement;
      const target = rail.getBoundingClientRect().left + Number(rail.getAttribute('aria-valuenow')) * boat.offsetWidth;
      const distance = target - boat.getBoundingClientRect().left;
      if (Math.abs(distance) > 14) boat.dataset.course = distance > 0 ? 'east' : 'west';
    });
    for (const type of ['transitionend', 'transitioncancel']) {
      boat.addEventListener(type, event => {
        if (event.target === boat && event.propertyName === 'transform') delete boat.dataset.course;
      });
    }
  }
  // Paint the little marks only once the paper underneath is ready. Use
  // the browser's chosen CSS source so we never request a second size.
  const backgrounds = new WeakMap();
  function register() {
    const night = document.documentElement.dataset.tone === 'night';
    for (const print of document.querySelectorAll('.engraving, .post-journal ~ .city-view')) {
      if (!night && !print.matches('.engraving')) {
        print.removeAttribute('data-ink');
        backgrounds.delete(print);
        continue;
      }
      if (!print.getClientRects().length) continue;
      const src = getComputedStyle(print).backgroundImage.match(/^url\(["']?([^"']+?)["']?\)$/)?.[1];
      if (!src || backgrounds.get(print) === src) continue;
      backgrounds.set(print, src);
      print.dataset.ink = 'loading';
      const image = new Image();
      image.onload = () => {
        if (backgrounds.get(print) !== src || print.dataset.ink !== 'loading') return;
        print.dataset.ink = 'ready';
        // The windows are navigation. Show their ink immediately and
        // let only the small details (trace, steam, gulls) move.
        if (print.matches('.engraving')) return;
        if (print.animate && !document.documentElement.matches('[data-still], [data-twilight]') &&
            matchMedia('(prefers-reduced-motion: no-preference)').matches) {
          print.animate([{ opacity: 0 }, { opacity: getComputedStyle(print).opacity }], { duration: 280, easing: 'ease-out' });
        }
      };
      image.onerror = () => {
        if (backgrounds.get(print) !== src) return;
        print.removeAttribute('data-ink');
        backgrounds.delete(print);
      };
      image.src = src;
      if (image.complete && image.naturalWidth) print.dataset.ink = 'ready';
    }
  }
  document.addEventListener('site:lighting', register);
  window.addEventListener('pageshow', register);
  for (const rule of ['(max-width: 939px)', '(max-width: 640px)', '(min-height: 441px)', '(max-resolution: 1.5dppx)', '(forced-colors: active)']) {
    matchMedia(rule).addEventListener('change', register);
  }
  register();

  const shore = document.querySelector('.shore, .city-view');
  if (shore && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      shore.classList.toggle('away', !entry.isIntersecting);
    });
    observer.observe(shore);
  }
  const dial = document.getElementById('clockwork');
  if (!dial) return;
  const wide = matchMedia('(min-width: 940px) and (forced-colors: none)');
  const shell = document.querySelector('.site-shell');
  const tracks = [...document.querySelectorAll('.city-track')];
  const images = new URL('../images/bay/', document.currentScript.src);
  const stops = ['mind', 'soul', 'body'];
  const prints = ['bridge', 'clock', 'pier', 'cypress'];
  const anchors = ['36%', '58%', '50%', '58%'];
  const faces = [];
  const loads = new Map();

  // A district can appear in either margin. Share its source, even
  // while a crossing is interrupted or the visitor changes the light.
  async function develop(key) {
    for (const extension of ['.avif', '.webp']) {
      const image = new Image();
      image.decoding = 'async';
      image.src = new URL(key + extension, images);
      try {
        await image.decode();
        return image;
      } catch { /* Try the original print if the browser cannot decode AV1. */ }
    }
    return null;
  }
  function request(name, tone) {
    const key = name + '-' + tone;
    if (!loads.has(key)) {
      const job = develop(key).then(image => {
        if (!image && loads.get(key) === job) loads.delete(key);
        return image;
      });
      loads.set(key, job);
    }
    return loads.get(key);
  }
  document.addEventListener('site:prepare', ({detail: {tone, jobs}}) => {
    if (!wide.matches) return;
    const index = Math.max(0, stops.indexOf(shell.dataset.section));
    for (const name of prints.slice(index, index + 2)) jobs.push(request(name, tone));
  });

  const strand = shore?.querySelector('.strand');
  const narrow = matchMedia('(max-width: 939px) and (min-height: 441px) and (forced-colors: none)');
  if (strand) {
    const painter = new URL('bay/waterfront.js', document.currentScript.src);
    let ticket, company;
    function printSize() {
      const width = Math.ceil(strand.clientWidth * devicePixelRatio);
      return 'waterfront-' + ([828, 1248, 1680].find(n => n >= width) || 2172);
    }
    document.addEventListener('site:prepare', ({detail: {tone, jobs}}) => {
      if (narrow.matches && strand.clientWidth) jobs.push(request(printSize(),tone));
    });
    async function fit() {
      const tone = document.documentElement.dataset.tone;
      if (strand.dataset.stock !== tone) delete strand.dataset.stock;
      if (!narrow.matches || !strand.clientWidth) {
        ticket = null;
        delete strand.dataset.stock;
        strand.style.backgroundImage = '';
        return;
      }
      const name = printSize();
      const task = request(name,tone);
      if (ticket === task) return;
      ticket = task;
      const image = await task;
      if (ticket !== task) return;
      if (!image) { ticket = null; return; }
      strand.style.backgroundImage = 'url("' + image.src + '")';
      strand.querySelector('.pier-dial').setAttribute('transform', tone === 'day' ? 'translate(1475 365)' : 'translate(1479 365)');
      strand.dataset.stock = tone;
      company ??= import(painter.href).then(m => m.openShore(strand,narrow))
        .catch(() => { company = null; });
    }
    document.addEventListener('site:lighting', fit);
    narrow.addEventListener('change', fit);
    // Use the actual print width after rotation or closing a reader.
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(strand);
    window.addEventListener('resize', fit);
    window.addEventListener('pageshow', fit);
    fit();
  }

  function mount() {
    for (const [side, track] of tracks.entries()) {
      for (let index = 0; index < 3; index++) {
        const district = index + side;
        const leaf = document.createElement('div');
        leaf.className = 'city-leaf';
        leaf.style.setProperty('--index', index);
        const print = document.createElement('div');
        print.className = 'city-print';
        print.dataset.place = prints[district];
        print.style.setProperty('--anchor', anchors[district]);
        if (district === 1) print.append(dial.content.cloneNode(true));
        leaf.append(print);
        leaf.hidden = true;
        track.append(leaf);
        faces.push({leaf, print, index});
      }
    }
  }
  let sky;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const lampsPath = new URL('bay/lamps.js', document.currentScript.src);
  const windowsPath = new URL('bay/windows.js', document.currentScript.src);
  function animated(print) {
    return !document.hidden && !still.matches && !document.documentElement.hasAttribute('data-still') &&
      faces.some(f => f.print===print && f.index===current) &&
      !document.querySelector('.article-page, .writing-page.reading:not([hidden])');
  }
  const skyPath = new URL('bay/almanac.js', document.currentScript.src);
  function almanac(print) {
    if (!sky && print.dataset.stock !== 'night') return;
    sky ??= Promise.all([import(skyPath.href), import(windowsPath.href), import(lampsPath.href)]);
    sky.then(([{moonrise},{lightWindows},{lamps}]) => {
      if (!print.isConnected) return;
      const now=new Date();
      moonrise(print,now);
      lightWindows(print,now,animated(print));
      lamps(print);
    }).catch(() => { sky = null; });
  }
  async function expose({leaf, print}) {
    const tone = document.documentElement.dataset.tone;
    if (print.dataset.stock === tone) {
      leaf.hidden = false;
      almanac(print);
      return;
    }
    const image = await request(print.dataset.place, tone);
    if (!image || !print.isConnected || tone !== document.documentElement.dataset.tone) return;
    print.style.backgroundImage = 'url("' + image.src + '")';
    print.dataset.stock = tone;
    leaf.hidden = false;
    almanac(print);
  }
  function reveal(index) {
    for (const face of faces) if (face.index === index) expose(face);
  }
  for (const button of document.querySelectorAll('[data-filter]')) {
    const prime = () => reveal(stops.indexOf(button.dataset.filter));
    for (const event of ['pointerenter', 'focus', 'pointerdown']) button.addEventListener(event, prime);
  }
  document.querySelector('.city-line')?.addEventListener('pointerdown', () => faces.forEach(expose));

  // filters.js owns deep links. Wait for its initial selection before
  // fetching the margins, including when focus arrives during loading.
  let ready=!boat;
  let clock, timer, current = -1, promenade;
  const stage = new URL('bay/director.js', document.currentScript.src);
  function render() {
    if (!ready) return;
    clearTimeout(timer);
    if (document.hidden) return;
    if (!wide.matches && faces.length) {
      tracks.forEach(track => track.replaceChildren());
      faces.length = 0;
      for (const key of loads.keys()) if (!key.startsWith('waterfront-')) loads.delete(key);
      current = -1;
    }
    if (!wide.matches && !narrow.matches) return;
    if (wide.matches) showDistrict();
    setHands();
  }
  function showDistrict() {
    if (!faces.length) mount();
    const next = Math.max(0, stops.indexOf(shell.dataset.section));
    // A two-stop crossing passes through the middle plate.
    if (current >= 0 && Math.abs(next - current) === 2) reveal(1);
    current = next;
    for (const face of faces) {
      if (face.print.dataset.stock !== document.documentElement.dataset.tone) face.leaf.hidden = true;
    }
    reveal(current);
    if (boat && !promenade && !still.matches && !document.documentElement.hasAttribute('data-still')) {
      promenade = import(stage.href).then(module => module.direct(faces,wide))
        .catch(() => { promenade = null; });
    }
  }
  function setHands() {
    clock ??= new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
    });
    const now = new Date();
    const [h, m] = clock.format(now).split(':').map(Number);
    for (const svg of document.querySelectorAll('.clock-face, .pier-dial')) {
      svg.querySelector('.hour').setAttribute('transform', 'rotate(' + (h % 12 * 30 + m / 2) + ')');
      svg.querySelector('.minute').setAttribute('transform', 'rotate(' + (m * 6) + ')');
    }
    if (strand?.dataset.stock === 'night') strand.dispatchEvent(new Event('bay:minute'));
    timer = setTimeout(render, 60020 - now.getTime() % 60000);
  }
  function start() {
    ready=true;
    render();
  }
  document.addEventListener('site:sectionchange', start);
  still.addEventListener('change',render);
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['data-still']});
  document.addEventListener('site:lighting', render);
  document.addEventListener('visibilitychange', render);
  window.addEventListener('focus', render);
  document.addEventListener('resume', render);
  window.addEventListener('pageshow', render);
  wide.addEventListener('change', render);
  narrow.addEventListener('change', render);
  if (ready || document.readyState==='complete') start();
  else document.addEventListener('DOMContentLoaded',()=>{if(!ready)start();},{once:true});
})();
