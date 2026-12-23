// Both margins travel through the same print. Set both clocks together.
(() => {
  // When nobody has moved for a while the scenery comes to rest, and the
  // first movement wakes it. The fog and the city both read this.
  const root = document.documentElement, QUIET = 25000;
  root.stirred = performance.now();
  const stir = () => { const slept = performance.now() - root.stirred > QUIET; root.stirred = performance.now(); if (slept) document.dispatchEvent(new Event('site:stir')); };
  for (const type of ['pointermove', 'pointerdown', 'click', 'scroll', 'keydown', 'touchmove', 'resize']) addEventListener(type, stir, { passive: true });
  // An opening is for arriving. It plays once a visit, not once a page.
  root.first = name => { try { if (sessionStorage['seen-' + name]) return false; sessionStorage['seen-' + name] = 1; } catch { /* Private windows may refuse. */ } return true; };
  root.dozing = () => performance.now() - root.stirred > QUIET;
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
    for (const print of document.querySelectorAll('.engraving')) {
      if (!print.getClientRects().length) continue;
      const held = print.style.backgroundImage;
      print.style.backgroundImage = '';
      const src = getComputedStyle(print).backgroundImage.match(/^url\(["']?([^"']+?)["']?\)$/)?.[1];
      if (!src || backgrounds.get(print) === src) { print.style.backgroundImage = held; continue; }
      backgrounds.set(print, src);
      print.dataset.ink = 'loading';
      const image = new Image();
      image.onload = () => {
        if (backgrounds.get(print) !== src || print.dataset.ink !== 'loading') return;
        // The windows are navigation: their ink shows at once.
        show();
      };
      image.onerror = () => {
        if (backgrounds.get(print) !== src) return;
        print.removeAttribute('data-ink');
        backgrounds.delete(print);
      };
      // Safari leaves a background from the stylesheet blank when it comes
      // back from its cache. Naming the loaded picture here has it painted.
      const show = () => { print.style.backgroundImage = 'url("' + src + '")'; print.dataset.ink = 'ready'; };
      image.src = src;
      if (image.complete && image.naturalWidth) show();
    }
  }
  window.addEventListener('pageshow', register);
  for (const rule of ['(max-width: 939px)', '(max-width: 640px)', '(min-height: 441px)', '(max-resolution: 1.5dppx)', '(forced-colors: active)']) {
    matchMedia(rule).addEventListener('change', register);
  }
  register();

  // The cable car only runs while its hill can be seen.
  if ('IntersectionObserver' in window) {
    const watch = new IntersectionObserver(list => { for (const { target, isIntersecting } of list) target.classList.toggle('seen', isIntersecting); });
    for (const hill of document.querySelectorAll('.hill')) watch.observe(hill);
  }

  // A long article passes San Francisco on the way. Keep clear of the
  // city above, the hills below and any figure that needs the margin.
  const sights = ['gate', 'sealions', 'ladies', 'crab', 'streetcar', 'alcatraz', 'dragon', 'lighthouse'];
  const sidesURL = new URL('../images/sides/', document.currentScript.src), stamp = new URL(document.currentScript.src).search;
  const readers = document.querySelectorAll('main.reader, #mind-reader');
  const placed = [];
  function pass() {
    const reader = [...readers].find(r => r.offsetHeight > 2600 && r.getClientRects().length);
    const foot = document.querySelector('.foot');
    let used = 0;
    if (reader && foot && innerWidth >= 1240) {
      const top = scrollY, box = reader.getBoundingClientRect(), slug = (location.hash + location.pathname).replace(/[^a-z0-9]/g, '');
      const first = [...slug].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);
      const size = Math.min((innerWidth - 760) / 2 - 90, 300), end = foot.getBoundingClientRect().top + top - size * 3.6;
      const wide = [...reader.querySelectorAll('.prose > *, .prose figure, .prose .scroll')].map(e => e.getBoundingClientRect()).filter(r => r.left < box.left - 24 || r.right > box.right + 24).map(r => [r.top + top - 60, r.bottom + top + 60]);
      // Each sight comes round once, so a longer read spaces them further apart.
      const step = Math.max(1180, (end - box.top - top - 900) / sights.length + 1);
      for (let y = box.top + top + 900; y < end; y += step) {
        const clash = wide.find(([a, b]) => y + size > a && y < b);
        if (clash) { y = clash[1] - step + 1; continue; }
        const image = placed[used] || document.body.appendChild(Object.assign(new Image(), { className: 'wayside', alt: '', decoding: 'async', loading: 'lazy', width: 640, height: 640 }));
        const src = new URL('m-' + sights[(first + used) % sights.length] + '.webp', sidesURL).href + stamp;
        if (image.src !== src) image.src = src;
        const inset = Math.max(24, (box.left - size) / 2 - 10);
        image.style.top = Math.round(y) + 'px'; image.style.left = (used + first) % 2 ? '' : inset + 'px'; image.style.right = (used + first) % 2 ? inset + 'px' : '';
        image.hidden = false; placed[used++] = image;
      }
    }
    for (const image of placed.slice(used)) image.hidden = true;
  }
  let passing; const later = () => { clearTimeout(passing); passing = setTimeout(pass, 160); };
  if ('ResizeObserver' in window) { const grow = new ResizeObserver(later); for (const r of readers) grow.observe(r); grow.observe(document.body); }
  document.addEventListener('site:sectionchange', later);
  later();

  // The clock of the still city. The live one sets its own.
  const strand = document.querySelector('.strand');
  if (!strand) return;
  let clock, timer;
  function setHands() {
    clearTimeout(timer);
    if (document.hidden) return;
    clock ??= new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    const now = new Date();
    const [h, m] = clock.format(now).split(':').map(Number);
    const dial = strand.querySelector('.pier-dial');
    dial.querySelector('.hour').setAttribute('transform', 'rotate(' + (h % 12 * 30 + m / 2) + ')');
    dial.querySelector('.minute').setAttribute('transform', 'rotate(' + (m * 6) + ')');
    timer = setTimeout(setHands, 60020 - now.getTime() % 60000);
  }
  document.addEventListener('visibilitychange', setHands);
  window.addEventListener('pageshow', setHands);
  setHands();
})();
