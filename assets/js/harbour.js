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
    for (const print of document.querySelectorAll('.engraving, .city-track, .shore, .post-journal ~ .city-view')) {
      if (!night && !print.matches('.engraving, .city-track')) {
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
  if (shore?.matches('.shore')) {
    // WebKit can keep animating hidden SVG groups after rotation.
    // Retain the print off the page until its space is available again.
    const compact = matchMedia('(max-width: 939px) and (min-height: 441px)');
    const engraving = shore.querySelector('svg');
    function fitShore() {
      if (compact.matches) shore.append(engraving);
      else engraving.remove();
    }
    compact.addEventListener('change', fitShore);
    fitShore();
  }
  if (shore && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      shore.classList.toggle('away', !entry.isIntersecting);
    });
    observer.observe(shore);
  }
  const harbour = document.getElementById('harbour');
  const daylight = document.getElementById('day-dial');
  if (!harbour || !daylight) return;
  const wide = matchMedia('(min-width: 940px)');
  let clock, timer, currentPlate;
  function render() {
    clearTimeout(timer);
    if (document.hidden || !wide.matches) return;
    if (!clock) {
      clock = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
      });
    }
    const plate = document.documentElement.dataset.tone === 'night' ? harbour : daylight;
    if (plate !== currentPlate) {
      currentPlate = plate;
      for (const track of document.querySelectorAll('.city-track')) {
        track.replaceChildren(plate.content.cloneNode(true));
      }
    }
    const now = new Date();
    const [h, m] = clock.format(now).split(':').map(Number);
    for (const svg of document.querySelectorAll('.city-track > svg')) {
      svg.querySelector('.hour').setAttribute('transform', 'rotate(' + (h % 12 * 30 + m / 2) + ')');
      svg.querySelector('.minute').setAttribute('transform', 'rotate(' + (m * 6) + ')');
    }
    timer = setTimeout(render, 60020 - now.getTime() % 60000);
  }
  document.addEventListener('site:lighting', render);
  document.addEventListener('visibilitychange', render);
  window.addEventListener('focus', render);
  document.addEventListener('resume', render);
  window.addEventListener('pageshow', render);
  wide.addEventListener('change', render);
  render();
})();
