// Apply before first paint. A failed storage read must never keep the site from rendering.
(() => {
  const key = 'alibytes.lighting';
  const stillKey = 'alibytes.still';
  const root = document.documentElement;
  const modes = ['day','night','auto','bay'];
  const meta = document.querySelector('meta[name="theme-color"]');
  const preference = () => {
    let value;
    try { value = localStorage.getItem(key); } catch {}
    return modes.includes(value) ? value : 'bay';
  };
  function setStill(still) {
    root.toggleAttribute('data-still', still);
    const input = document.getElementById('still-water');
    if (input) input.checked = still;
  }
  try { setStill(localStorage.getItem(stillKey) === '1'); } catch {}
  let mode = preference();
  let timer;
  const images = new URL('../images/', document.currentScript.src);
  let change = 0;
  let transition, requested;

  function paint(tone) {
    root.dataset.tone = tone;
    meta.content = tone === 'night' ? '#201d1a' : '#f3eee4';
    document.querySelector('meta[name="color-scheme"]').content = tone === 'night' ? 'dark' : 'light';
    document.dispatchEvent(new CustomEvent('site:lighting', { detail: { tone } }));
  }

  // The first page never waits for the other light. Decode the ink edge
  // and the incoming illustration only once a change has been requested.
  function prepare(tone, wash) {
    const small = matchMedia('(max-width: 640px)').matches;
    const night = tone === 'night';
    const paths = wash ? [small ? 'midnight/twilight-compact' : 'midnight/twilight'] : [];
    if (document.querySelector('.filters')) {
      const dir = night ? (small ? 'midnight/small/' : 'midnight/') : (small ? 'mobile/window-' : 'window-');
      for (const name of ['mind', 'soul', 'body']) paths.push(dir + name);
    }
    if (document.querySelector('.article-page')) paths.push(night ? 'midnight/small/mind' : 'mobile/window-mind');
    if (document.querySelector('main.post-journal')) paths.push(night ? 'midnight/gate' : 'gym-bay');
    // The harbour owns its own image selection and shares the same
    // decode promise between the transition and the final background.
    const jobs = [];
    document.dispatchEvent(new CustomEvent('site:prepare', {detail: {tone, jobs}}));
    return Promise.all(jobs.concat(paths.map(path => {
      const img = new Image();
      img.src = new URL(path + '.webp', images);
      return img.decode();
    })));
  }

  async function relight(tone) {
    const serial = ++change;
    requested = tone;
    transition?.skipTransition();
    const trigger = document.querySelector('.light-trigger');
    trigger?.removeAttribute('aria-busy');
    if (tone === root.dataset.tone) return;
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const canWash = () => motion.matches && !root.hasAttribute('data-still') &&
      document.startViewTransition && !matchMedia('(forced-colors: active)').matches;
    if (!root.dataset.tone || document.hidden || !motion.matches) {
      paint(tone);
      return;
    }

    // Keep the outgoing plate intact through an ordinary network round trip.
    // A stalled asset must never lock someone into the previous theme.
    trigger?.setAttribute('aria-busy', 'true');
    let deadline, primed = false;
    const wash = Boolean(canWash());
    try {
      primed = await Promise.race([
        prepare(tone, wash).then(() => true),
        new Promise(resolve => { deadline = setTimeout(() => resolve(false), 1250); })
      ]);
    } catch { /* Use a plain change if the edge or a drawing is missing. */ }
    clearTimeout(deadline);
    if (serial !== change) return;
    trigger?.removeAttribute('aria-busy');
    if (!primed || !wash || document.hidden || !canWash()) {
      paint(tone);
      return;
    }
    root.dataset.twilight = tone;
    let current;
    try {
      current = document.startViewTransition(() => {
        if (serial === change) paint(tone);
      });
      transition = current;
      current.ready.catch(() => {}); // A second click can skip the snapshot.
      await current.finished;
    } catch {
      if (serial === change && root.dataset.tone !== tone) paint(tone);
    } finally {
      if (!current || transition === current) {
        delete root.dataset.twilight;
        transition = undefined;
      }
    }
  }

  // Solar coordinates after the US Naval Observatory's low-precision
  // almanac, https://aa.usno.navy.mil/faq/sun_approx . UTC avoids a
  // timezone lookup on the first paint and works through DST changes.
  function sun(now) {
    const {sin,cos,asin,atan2}=Math;
    const rad=Math.PI/180, lat=37.795*rad;
    const days=(now.getTime()-946728000000)/86400000;
    const mean=(280.459+.98564736*days)*rad;
    const anomaly=(357.529+.98560028*days)*rad;
    const lon=mean+rad*(1.915*sin(anomaly)+.020*sin(2*anomaly));
    const tilt=(23.439-.00000036*days)*rad;
    const ra=atan2(cos(tilt)*sin(lon),cos(lon));
    const dec=asin(sin(tilt)*sin(lon));
    const hour=(360*(days%1)-122.393)*rad+mean-ra;
    const altitude=asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(hour))/rad;
    return {altitude,rising:sin(hour)<0};
  }
  function sync() {
    clearTimeout(timer);
    const now = new Date();
    const h = now.getHours();
    const {altitude,rising} = sun(now);
    const daylight=altitude>=-5/6;
    const tone = mode==='bay' ? (daylight?'day':'night') :
      mode==='auto' ? (h>=7 && h<19?'day':'night') : mode;
    if (root.dataset.lighting !== mode) root.dataset.lighting = mode;
    if(mode==='bay' && altitude>=-6 && altitude<8) {
      root.dataset.lowSun=rising?'dawn':'evening';
      const wash=daylight ? (8-altitude)/(8+5/6) : (altitude+6)/(6-5/6);
      root.style.setProperty('--sun-wash',wash.toFixed(3));
    } else if (root.hasAttribute('data-low-sun')) {
      delete root.dataset.lowSun;
      root.style.removeProperty('--sun-wash');
    }
    if (tone !== requested) relight(tone);
    const trigger = document.querySelector('.light-trigger');
    if (trigger) {
      trigger.title = tone === 'day' ? 'Switch to night' : 'Switch to day';
      trigger.setAttribute('aria-label', trigger.title);
    }
    const label = document.querySelector('[data-light-mode]');
    if (label) label.textContent = mode==='bay' ? 'SF' : mode==='auto' ? 'Local' : mode[0].toUpperCase() + mode.slice(1);
    if ((mode === 'auto' || mode === 'bay') && !document.hidden) {
      // A sleeping laptop can suspend timers across a lighting change.
      // Recheck on the minute even when the browser emits no wake event.
      timer = setTimeout(checkTime, 60050 - now.getTime() % 60000);
    }
    const radio = document.querySelector('#lighting input[value="' + mode + '"]');
    if (radio) radio.checked = true;
  }
  function checkTime() {
    if ((mode==='auto'||mode==='bay')&&!document.hidden) sync();
  }
  sync();
  window.addEventListener('focus', checkTime);
  document.addEventListener('resume', checkTime);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', e => {
    if (e.key === stillKey || e.key === null) setStill(e.newValue === '1');
    if (e.key === key || e.key === null) { mode = preference(); sync(); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    const control = document.querySelector('.light-settings');
    const quick = document.querySelector('.light-trigger');
    if (!control || !quick) return;
    function choose(value) {
      mode = value;
      try { localStorage.setItem(key, mode); } catch {}
      sync();
    }
    // On history restoration the button may already be in the article.
    const home = document.querySelector('.site-header .light-control');
    if (home) home.hidden = false;
    quick.addEventListener('click', () => {
      const effective = mode === 'auto' || mode === 'bay' ? root.dataset.tone : mode;
      choose(effective === 'day' ? 'night' : 'day');
    });
    const panel = control.querySelector('#lighting');
    const button = control.querySelector('button');
    setStill(root.hasAttribute('data-still'));
    control.hidden = false;
    sync();
    function toggle(open) {
      panel.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      if (open) panel.querySelector('input[name=lighting]:checked').focus({preventScroll:true});
    }
    button.addEventListener('click', () => toggle(panel.hidden));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) {
        e.preventDefault();
        toggle(false);
        button.focus({preventScroll:true});
      }
    }, true);
    document.addEventListener('pointerdown', e => { if (!control.contains(e.target)) toggle(false); });
    control.addEventListener('focusout', e => {
      if (e.relatedTarget && !control.contains(e.relatedTarget)) toggle(false);
    });
    panel.addEventListener('change', e => {
      if (e.target.id === 'still-water') {
        setStill(e.target.checked);
        try { localStorage.setItem(stillKey, e.target.checked ? '1' : '0'); } catch {}
        return;
      }
      if (!modes.includes(e.target.value)) return;
      choose(e.target.value);
    });
  });
})();
