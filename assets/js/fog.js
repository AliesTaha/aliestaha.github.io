// The fog, made the way old films made it: solid drawn layers sliding past one
// another, each at its own pace. Nothing is bent and nothing is see-through.

export async function roll(foot) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'fog' }), pen = canvas.getContext('2d'); if (!pen) return;
  canvas.setAttribute('aria-hidden', 'true');
  const picture = async name => { const i = new Image(); i.src = new URL(`../images/sides/${name}.webp`, import.meta.url).href + new URL(import.meta.url).search; await i.decode().catch(() => new Promise((yes, no) => { if (i.complete) i.naturalWidth ? yes() : no(); else { i.onload = yes; i.onerror = no; } })); return i; };
  let west, east; try { [west, east] = await Promise.all(['fog-left', 'fog-right'].map(picture)); } catch { return; }
  foot.append(canvas);
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), still = () => calm.matches || root.hasAttribute('data-still');
  let seen = false, raf = 0, last = 0, clock = 300, pace = 1, crawl = 0, W = 0, H = 0, dpr = 1, base = 0, bank = 0;
  function fit() {
    const box = canvas.getBoundingClientRect(); if (!box.width) return;
    dpr = Math.min(devicePixelRatio || 1, 2, 3200 / box.width); W = box.width; H = box.height;
    const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const hill = foot.querySelector('.hill')?.getBoundingClientRect();
    base = hill?.height ? hill.bottom - box.top : H * .4; bank = Math.max(H * .95, Math.min((hill?.right || H * .8) + H * .9, W * .8));
    draw();
  }
  // Farther fog is the same ink seen through more air.
  const pale = image => { const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d'); x.drawImage(image, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgb(243 238 228 / .42)'; x.fillRect(0, 0, c.width, c.height); return c; };
  const farWest = pale(east), farEast = pale(west);
  const wave = (seconds, phase) => Math.sin((clock / seconds + phase) * Math.PI * 2);
  function side(mirror, near, far) {
    const tall = bank * 480 / 1536, k = mirror ? .37 : 0, edge = (x, w) => mirror ? W - x - w : x;
    // The far bank is the other side's drawing turned round, so the two never match.
    const fw = bank * .86, fh = tall * .86, fx = edge(-fw * .10 + fw * .055 * wave(38, k + .25), fw); pen.globalAlpha = 1;
    pen.save(); pen.translate(fx + fw / 2, 0); pen.scale(-1, 1); pen.drawImage(far, -fw / 2, base - fh * .92, fw, fh); pen.restore();
    pen.globalAlpha = 1; pen.drawImage(near, edge(-bank * .075 + bank * .042 * wave(27, k), bank), base - tall * .73 + tall * .018 * wave(19, k), bank, tall);
  }
  function draw() { pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H); pen.imageSmoothingQuality = 'high'; side(false, west, farWest); side(true, east, farEast); }
  function frame(now) {
    raf = requestAnimationFrame(frame); const gap = now - last; if (gap < 30) return; last = now;
    pace += ((root.dozing?.() ? 0 : 1) - pace) * Math.min(1, gap / 800); if (gap < 250) clock += gap / 1000 * pace;
    crawl = gap > 90 ? crawl + (gap > 300 ? 2 : 1) : Math.max(0, crawl - 1); draw();
    if (pace < .02 && root.dozing?.()) { cancelAnimationFrame(raf); raf = 0; }
    if (crawl >= 5) { cancelAnimationFrame(raf); raf = 0; seen = false; watch.disconnect(); }
  }
  function wake() { const run = seen && !still() && !document.hidden; if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } }
  const watch = new IntersectionObserver(reports => { const e = reports.at(-1); seen = e.isIntersecting; wake(); }); watch.observe(canvas);
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(foot);
  document.addEventListener('visibilitychange', wake); document.addEventListener('site:stir', wake); calm.addEventListener('change', wake);
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['data-still'] });
  fit();
}
