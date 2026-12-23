// Find a passage in any post. The text (search.json) is fetched only when a
// reader reaches for Search. Without this file the control stays hidden.
(() => {
  const page = document.getElementById('mind-posts'), bar = page?.querySelector('.topics'), form = page?.querySelector('.search');
  if (!form || !window.mindReader) return;
  const opener = bar.querySelector('.search-open'), field = form.querySelector('input'), finds = page.querySelector('.finds'), status = page.querySelector('[data-topic-status]');
  const source = new URL(document.currentScript.src), file = new URL('../../search.json' + source.search, source);
  opener.hidden = false;

  /* ---------- the text ---------- */
  // One character stays one character, so a place in the folded text is the
  // same place in the original.
  const fold = text => Array.from({ length: text.length }, (_, i) => {
    const c = text[i]; if (c < '\x80') return c.toLowerCase();
    if ('‐‑‒–—−'.includes(c)) return '-'; if ('‘’'.includes(c)) return "'"; if (/\s/.test(c)) return ' ';
    return c.normalize('NFKD')[0].toLowerCase();
  }).join('');
  const wordy = c => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  const end = (text, at, term) => { let i = at + term.length; if (!wordy(text[at - 1])) while (wordy(text[i])) i++; return i; }; // mark the whole word
  const scrap = document.createElement('textarea'), decode = text => { if (!text.includes('&')) return text; scrap.innerHTML = text; return scrap.value; };
  let library;
  const load = () => library ||= fetch(file, { mode: 'same-origin' }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(posts => {
    const words = new Map();
    for (const post of posts) {
      let heading = ''; post.fold = fold(post.title); post.blocks = [];
      for (let text of post.text.split('␞')) {
        text = text.trim(); const head = text.startsWith('␟'); if (head) text = text.slice(text.indexOf('>') + 1).trim(); text = decode(text); if (!text) continue;
        if (head) heading = text;
        const block = { text, fold: fold(text), heading: head ? '' : heading, head }; block.under = fold(block.heading); post.blocks.push(block);
        for (const word of block.fold.match(/[\p{L}\p{N}]{4,}/gu) || []) words.set(word, (words.get(word) || 0) + 1);
      }
      delete post.text;
    }
    return { posts, words };
  }).catch(error => { library = null; throw error; });

  /* ---------- looking ---------- */
  // Every place a term begins a word; inside a word only when nothing begins with it.
  function places(text, term) {
    const starts = [], inside = [];
    for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + term.length)) (wordy(text[i - 1]) && wordy(term[0]) ? inside : starts).push(i);
    return starts.length ? { at: starts, worth: starts.some(i => !wordy(text[i + term.length])) ? 5 : 3 } : inside.length && term.length > 3 ? { at: inside, worth: 1 } : null;
  }
  function look({ posts }, terms) {
    const phrase = terms.join(' '), found = [];
    for (const post of posts) {
      const inTitle = terms.map(term => places(post.fold, term)), hits = [];
      for (const block of post.blocks) {
        let score = 0, own = 0; const marks = [];
        const all = terms.every((term, i) => {
          const here = places(block.fold, term);
          if (here) { own++; score += here.worth + Math.min(2, here.at.length * .3); for (const at of here.at) marks.push([at, end(block.fold, at, term)]); return true; }
          if (block.under && places(block.under, term)) { score += 1.5; return true; }
          if (inTitle[i]) { score += .5; return true; }
        });
        if (!all || !own) continue;
        if (terms.length > 1 && block.fold.includes(phrase)) score += 8;
        if (block.head) score += 6;
        hits.push({ block, score: score + own, marks });
      }
      const titled = inTitle.every(Boolean); if (!hits.length && !titled) continue;
      hits.sort((a, b) => b.score - a.score);
      found.push({ post, hits, score: (titled ? 24 : 0) + (hits[0]?.score || 0) + Math.log2(1 + hits.length) });
    }
    return found.sort((a, b) => b.score - a.score);
  }
  // A slip of the finger: the commonest word one letter away, two in a long one.
  function near(words, term) {
    if (term.length < 4 || words.has(term)) return term; const most = term.length > 7 ? 2 : 1; let best = term, least = most + 1, times = 0;
    for (const [word, n] of words) { if (Math.abs(word.length - term.length) > most || word[0] !== term[0]) continue;
      let row = Array.from({ length: word.length + 1 }, (_, i) => i), prior;
      for (let i = 1; i <= term.length; i++) { const next = [i]; for (let j = 1; j <= word.length; j++) { next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (term[i - 1] !== word[j - 1])); if (i > 1 && j > 1 && term[i - 1] === word[j - 2] && term[i - 2] === word[j - 1]) next[j] = Math.min(next[j], prior[j - 2] + 1); } prior = row; row = next; }
      const d = row[word.length]; if (d < least || d === least && n > times) { best = word; least = d; times = n; } }
    return least <= most ? best : term;
  }

  /* ---------- showing ---------- */
  const make = (tag, name, ...inner) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...inner); return e; };
  function excerpt({ block: { text }, marks }) {
    marks = marks.sort((a, b) => a[0] - b[0]); const first = marks[0][0], room = 170, line = make('span', 'excerpt');
    let from = text.length <= room ? 0 : Math.max(0, first - 60), to = Math.min(text.length, from + room);
    if (from) from = text.indexOf(' ', from) + 1 || from; if (from > first) from = first; if (to < text.length) to = Math.max(text.lastIndexOf(' ', to), first + 1);
    if (from) line.append('… '); let at = from;
    for (const [a, b] of marks) { if (a < at || a >= to) continue; to = Math.max(to, b); line.append(text.slice(at, a), make('mark', '', text.slice(a, b))); at = b; }
    line.append(text.slice(at, to)); if (to < text.length) line.append(' …'); return line;
  }
  function link(post, name, ...inner) { const a = make('a', name, ...inner), slug = post.url.split('/').filter(Boolean).at(-1); a.href = post.url; if (post.kind === 'soul') a.dataset.soulPost = slug; else a.dataset.mindPost = ''; return a; }
  function passage(post, hit) {
    const a = link(post, 'passage'); if (hit.block.heading) a.append(make('small', '', hit.block.heading)); a.append(excerpt(hit)); a.goal = hit; return a;
  }
  function entry({ post, hits }) {
    const slug = post.url.split('/').filter(Boolean).at(-1), row = [...document.querySelectorAll('.post-row a')].find(a => a.pathname === post.url), sketch = row?.querySelector('svg, .mind-sketch, .soul-sketch')?.cloneNode(true);
    const title = link(post, '', post.title), box = make('article', 'find', make('div', 'find-art', ...(sketch ? [sketch] : [])), make('div', 'find-text', make('h3', '', title), make('time', '', post.date)));
    box.dataset.slug = slug; const text = box.lastChild, few = hits.length === 4 ? 4 : 3; text.append(...hits.slice(0, few).map(hit => passage(post, hit)));
    if (hits.length > few) { const more = make('button', 'more', `${hits.length - few} more in this post`); more.type = 'button'; more.onclick = () => { const rest = hits.slice(few, 40).map(hit => passage(post, hit)); more.replaceWith(...rest); rest[0].focus(); }; text.append(more); }
    return box;
  }
  let asked = '', turn = 0;
  async function search() {
    const words = field.value.trim(), ticket = ++turn; asked = words;
    const url = new URL(location.href); if (words) url.searchParams.set('q', words); else url.searchParams.delete('q'); if (url.href !== location.href) history.replaceState(history.state, '', url);
    if (fold(words).replace(/[^\p{L}\p{N}]/gu, '').length < 2) { rest(); return; }
    let books; try { books = await load(); } catch { if (ticket === turn) { rest(); say('Search could not load. Try again.'); } return; }
    if (ticket !== turn) return;
    let terms = [...new Set(fold(words).split(/\s+/).filter(term => /[\p{L}\p{N}]/u.test(term)))], found = look(books, terms), note = '';
    if (!found.length) { const mended = terms.map(term => near(books.words, term)); if (mended.join() !== terms.join()) { found = look(books, mended); if (found.length) note = `Showing “${mended.join(' ')}”. `; } }
    const n = found.reduce((sum, { hits }) => sum + hits.length, 0), many = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
    page.toggleAttribute('data-finding', true); finds.hidden = false; finds.replaceChildren(...found.map(entry));
    say(note + (found.length ? n ? `${many(n, 'passage')} in ${many(found.length, 'post')}` : many(found.length, 'post') : 'Nothing found'));
  }
  function say(text) { form.querySelector('output').textContent = text; }
  function rest() { page.removeAttribute('data-finding'); finds.hidden = true; finds.replaceChildren(); say(''); }

  /* ---------- opening and closing ---------- */
  function open() { bar.hidden = true; form.hidden = false; opener.setAttribute('aria-expanded', 'true'); field.focus({ preventScroll: true }); load().catch(() => {}); }
  function shut(focus = true) { field.value = ''; turn++; search(); form.hidden = true; bar.hidden = false; opener.setAttribute('aria-expanded', 'false'); if (focus) opener.focus({ preventScroll: true }); }
  for (const type of ['pointerenter', 'focus']) opener.addEventListener(type, () => { if (!navigator.connection?.saveData) load().catch(() => {}); });
  opener.addEventListener('click', open);
  form.querySelector('button').addEventListener('click', () => shut());
  let wait; field.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(search, 70); });
  form.addEventListener('submit', async event => { event.preventDefault(); clearTimeout(wait); if (field.value.trim() !== asked) await search(); (finds.querySelector('.passage') || finds.querySelector('a'))?.click(); });
  const stops = () => [field, ...finds.querySelectorAll('a, button')];
  for (const area of [form, finds]) area.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); if (event.target !== field) field.focus(); else if (field.value) { field.value = ''; search(); } else shut(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (!step) return;
    const list = stops(), next = list[list.indexOf(document.activeElement) + step]; if (next) { event.preventDefault(); next.focus(); }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    event.preventDefault(); if (page.hidden || mindReader.active) document.querySelector('[data-filter=mind]').click();
    setTimeout(() => { open(); form.scrollIntoView({ block: 'nearest' }); field.select(); }, mindReader.active ? 700 : 0);
  });

  /* ---------- to the very paragraph ---------- */
  const plain = text => fold(text).replace(/[^\p{L}\p{N}]/gu, '');
  finds.addEventListener('click', event => {
    const a = event.target.closest('a'); if (!a?.goal || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const { block, marks } = a.goal, slug = a.pathname.split('/').filter(Boolean).at(-1), needle = plain(block.text), began = performance.now(), terms = [...new Set(marks.map(([x, y]) => block.fold.slice(x, y)))]; let moved = false;
    const stop = () => { moved = true; }; for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(type, stop, { once: true, passive: true, capture: true });
    (function seek() {
      if (moved || performance.now() - began > 8000) return;
      const room = a.dataset.soulPost ? document.querySelector('.post-journal:not([hidden]) .post-body') : mindReader.active === slug && document.querySelector('#mind-reader .prose');
      if (!room || !room.closest('main').contains(document.activeElement) || finds.contains(document.activeElement)) return requestAnimationFrame(seek);
      const like = [...room.querySelectorAll('p, li, h2, h3, h4, pre, figcaption, tr')].map(e => [e, plain(e.textContent)]);
      const spot = (like.find(([, text]) => text === needle) || like.filter(([, text]) => text.includes(needle.slice(0, 60))).sort((x, y) => x[1].length - y[1].length)[0] || like.find(([, text]) => text && text.startsWith(needle.slice(0, 18))))?.[0]; if (!spot) return;
      for (let d = spot.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
      const go = () => { if (!moved) scrollTo({ top: Math.max(0, spot.getBoundingClientRect().top + scrollY - innerHeight * .3), behavior: 'instant' }); };
      go(); for (const t of [120, 450, 1100]) setTimeout(go, t); if (!spot.matches('pre')) { spot.tabIndex = -1; spot.focus({ preventScroll: true }); } spot.classList.add('found'); setTimeout(() => spot.classList.remove('found'), 3200);
      if (window.Highlight && CSS.highlights) { const ranges = [], walk = document.createTreeWalker(spot, 4); let node; while (node = walk.nextNode()) { const text = fold(node.data); for (const term of terms) for (const at of places(text, term)?.at || []) { const range = new Range(); range.setStart(node, at); range.setEnd(node, end(text, at, term)); ranges.push(range); } } CSS.highlights.set('found', new Highlight(...ranges)); }
    })();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') window.CSS?.highlights?.delete('found'); });

  const first = new URLSearchParams(location.search).get('q'); if (first && !mindReader.active) { bar.hidden = true; form.hidden = false; opener.setAttribute('aria-expanded', 'true'); field.value = first; search(); }
})();
