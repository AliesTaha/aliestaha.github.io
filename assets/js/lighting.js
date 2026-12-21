// Apply before first paint. A failed storage read must never keep the site from rendering.
(() => {
  const key = 'alibytes.lighting';
  const stillKey = 'alibytes.still';
  const root = document.documentElement;
  const modes = ['day','night','auto'];
  const meta = document.querySelector('meta[name="theme-color"]');
  const preference = () => {
    let value;
    try { value = localStorage.getItem(key); } catch {}
    return modes.includes(value) ? value : 'auto';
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
  let transition;

  function paint(tone) {
    root.dataset.tone = tone;
    meta.content = tone === 'night' ? '#201d1a' : '#f3eee4';
    document.querySelector('meta[name="color-scheme"]').content = tone === 'night' ? 'dark' : 'light';
    document.dispatchEvent(new CustomEvent('site:lighting', { detail: { tone } }));
  }

  // The first page never waits for the other light. Decode the ink edge
  // and the incoming illustration only once a change has been requested.
  function prepare(tone) {
    const small = matchMedia('(max-width: 640px)').matches;
    const wide = matchMedia('(min-width: 940px)').matches;
    const night = tone === 'night';
    const paths = [small ? 'midnight/twilight-compact' : 'midnight/twilight'];
    if (document.querySelector('.filters')) {
      const dir = night ? (small ? 'midnight/small/' : 'midnight/') : (small ? 'mobile/window-' : 'window-');
      for (const name of ['mind', 'soul', 'body']) paths.push(dir + name);
      if (!wide && matchMedia('(min-height: 441px)').matches) {
        const compact = small && matchMedia('(max-resolution: 1.5dppx)').matches;
        paths.push(night ? (compact ? 'midnight/shore-small' : 'midnight/shore') : 'bay-bridge');
      }
    }
    if (document.querySelector('.article-page')) paths.push(night ? 'midnight/small/mind' : 'mobile/window-mind');
    if (document.querySelector('main.post-journal')) paths.push(night ? 'midnight/gate' : 'gym-bay');
    if (wide && document.querySelector('.city-track')) paths.push(night ? 'midnight/bay' : 'embarcadero');
    return Promise.all(paths.map(path => {
      const img = new Image();
      img.src = new URL(path + '.webp', images);
      return img.decode();
    }));
  }

  async function relight(tone) {
    const serial = ++change;
    transition?.skipTransition();
    if (tone === root.dataset.tone) return;
    if (!root.dataset.tone || !document.startViewTransition || document.hidden ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(tone);
      return;
    }
    let primed = false;
    try {
      await Promise.race([
        prepare(tone).then(() => { primed = true; }),
        new Promise(resolve => setTimeout(resolve, 220))
      ]);
    } catch { /* A missing illustration should never disable the switch. */ }
    if (serial !== change) return;
    if (!primed || document.hidden) {
      paint(tone);
      return;
    }
    root.dataset.twilight = tone;
    const current = document.startViewTransition(() => {
      if (serial === change) paint(tone);
    });
    transition = current;
    current.ready.catch(() => {}); // Another selection can cancel the snapshot.
    await current.finished;
    if (transition === current) {
      delete root.dataset.twilight;
      transition = undefined;
    }
  }

  function sync() {
    clearTimeout(timer);
    const now = new Date();
    const h = now.getHours();
    const tone = mode === 'auto' ? (h >= 7 && h < 19 ? 'day' : 'night') : mode;
    relight(tone);
    const trigger = document.querySelector('.light-trigger');
    if (trigger) {
      trigger.title = tone === 'day' ? 'Switch to night' : 'Switch to day';
      trigger.setAttribute('aria-label', trigger.title);
    }
    const label = document.querySelector('[data-light-mode]');
    if (label) label.textContent = mode[0].toUpperCase() + mode.slice(1);
    if (mode === 'auto' && !document.hidden) {
      // A sleeping laptop can suspend timers across a lighting change.
      // Recheck on the minute even when the browser emits no wake event.
      timer = setTimeout(checkTime, 60050 - now.getTime() % 60000);
    }
    const radio = document.querySelector('#lighting input[value="' + mode + '"]');
    if (radio) radio.checked = true;
  }
  function checkTime() {
    if (mode !== 'auto' || document.hidden) return;
    const now = new Date();
    const h = now.getHours();
    if ((h >= 7 && h < 19) !== (root.dataset.tone === 'day')) {
      sync();
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(checkTime, 60050 - now.getTime() % 60000);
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
      const effective = mode === 'auto' ? root.dataset.tone : mode;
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
