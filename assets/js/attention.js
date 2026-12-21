export function mount(reader, signal) {
  const root = reader.querySelector('#compare');
  const links = reader.querySelectorAll('.bot-crown a');
  const branches = reader.querySelectorAll('[data-wood]');
  links.forEach((link, i) => {
    const branch = branches[i];
    branch.addEventListener('click', () => link.click());
    for (const node of [branch, link]) {
      const events = ['pointerenter', 'pointerleave'];
      if (node === link) events.push('focus', 'blur');
      for (const event of events) {
        node.addEventListener(event, () => {
          const active = event === 'pointerenter' || event === 'focus';
          branch.classList.toggle('bot-current', active);
          link.classList.toggle('bot-current', active);
        });
      }
    }
  });
  // Keep the originating branch or model with the history entry that opened it.
  function markBranch(choice, focus) {
    if (!choice) return;
    links.forEach((link, i) => {
      const selected = link.hash === choice.hash;
      branches[i].classList.toggle('bot-chosen', selected);
      if (selected) {
        link.setAttribute('aria-current', 'location');
        if (focus && choice.keyboard) link.focus({ preventScroll: true });
      } else link.removeAttribute('aria-current');
    });
  }
  function restoreLink() {
    const choice = history.state?.attentionLink;
    // Some browsers keep focus on the diagram through Forward. The next
    // Tab should continue at the passage that is now on screen.
    if (!choice && document.activeElement?.closest('#attention-tree, #compare')) {
      const heading = document.getElementById(location.hash.slice(1));
      if (heading?.nextElementSibling?.matches('.branch-links')) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    if (choice) requestAnimationFrame(() => {
      if (signal.aborted) return;
      if (choice.model) {
        const models = Array.from(root.querySelectorAll('a'));
        models.find(link => link.hash === choice.model)?.focus({ preventScroll: true });
      } else markBranch(choice, true);
    });
  }
  reader.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (!link) return;
    const keyboard = event.isTrusted && (event.detail === 0 || link.matches(':focus-visible'));
    if (root.contains(link) && link.origin === location.origin && link.hash) {
      const attentionLink = keyboard ? { model: link.hash } : null;
      history.replaceState({ ...history.state, attentionLink }, '');
    } else if (link.closest('#attention-tree') && link.hash !== '#compare') {
      const attentionLink = { hash: link.hash, keyboard };
      history.replaceState({ ...history.state, attentionLink }, '');
      markBranch(attentionLink, false);
    } else if (link.hash === '#attention-tree' && link.closest('.branch-links')) {
      const attentionLink = { hash: '#' + link.parentElement.previousElementSibling.id, keyboard };
      // Both the reader and ordinary fragment links finish navigating before the next paint.
      requestAnimationFrame(() => {
        if (signal.aborted || !location.hash.endsWith('attention-tree')) return;
        history.replaceState({ ...history.state, attentionLink }, '');
        markBranch(attentionLink, true);
      });
    }
  }, { signal });
  window.addEventListener('hashchange', restoreLink, { signal });
  window.addEventListener('pageshow', restoreLink, { signal });
  restoreLink();

  const list = (selector, scope = root) => Array.from(scope.querySelectorAll(selector));

  function slider(scope, render) {
    const input = scope.querySelector('input');
    const prev = scope.querySelector('[data-prev]');
    const next = scope.querySelector('[data-next]');
    function paint() {
      prev.setAttribute('aria-disabled', input.value === input.min);
      next.setAttribute('aria-disabled', input.value === input.max);
      const label = render(input.valueAsNumber);
      input.setAttribute('aria-valuetext', label);
    }
    input.addEventListener('input', paint);
    prev.addEventListener('click', () => {
      if (input.value === input.min) return;
      input.stepDown();
      paint();
    });
    next.addEventListener('click', () => {
      if (input.value === input.max) return;
      input.stepUp();
      paint();
    });
    return value => {
      input.value = value;
      paint();
    };
  }

  const saved = history.state?.attention;
  const models = list('.bot-model');
  for (const article of models) {
    const marks = list('.bot-rings span', article);
    const name = article.dataset.model;
    const readout = article.querySelector('.bot-layer span');
    const select = slider(article, n => {
      const mark = marks[n - 1];
      const kind = !mark.classList.contains('bot-full') ? 'KDA' :
        name === 'gpt' ? 'Softmax attention' : name === 'linear' ? 'MLA' : 'Gated MLA';
      article.querySelector('.bot-position')?.classList.remove('bot-position');
      mark.classList.add('bot-position');
      readout.textContent = n + ' / ' + marks.length + ' · ' + kind;
      return 'Layer ' + n + ' of ' + marks.length + ', ' + kind;
    });
    select(saved?.layers?.[name] ?? marks.length);
    article.querySelector('input').hidden = false;
    article.querySelector('.bot-layer').hidden = false;
  }

  const choices = list('.bot-choose select');
  function compare() {
    const [left, right] = choices.map(choice => choice.selectedIndex);
    const names = models.map(model => model.querySelector('h3').textContent);
    models.forEach((model, i) => { model.hidden = i !== left && i !== right; });
    // Reading order matches the two selections, including for keyboard users.
    const rows = root.querySelector('.bot-models');
    rows.prepend(models[left], models[right]);
    // Approximate totals in billions. Keep the essay’s precision for GPT-2 vs. K3.
    const counts = [.124, 48, 2800];
    const a = Math.min(left, right), b = Math.max(left, right);
    const ratio = a === 0 && b === 2 ? '22,580' :
      Number((counts[b] / counts[a]).toPrecision(2)).toLocaleString('en-US');
    root.querySelector('.bot-difference').textContent =
      names[b] + ' / ' + names[a] + ' ≈ ' + ratio + '× · total parameters';
  }
  choices.forEach((choice, side) => {
    choice.addEventListener('change', () => {
      const other = choices[1 - side];
      if (choice.value === other.value) other.value = choice.dataset.last;
      compare();
      for (const field of choices) field.dataset.last = field.value;
    });
    choice.selectedIndex = saved?.pair[side] ?? (side ? 2 : 0);
    choice.dataset.last = choice.value;
  });
  compare();
  root.querySelector('.bot-choose').hidden = false;
  root.querySelector('[data-tip]').hidden = false;

  function snapshot() {
    return {
      pair: choices.map(choice => choice.selectedIndex),
      layers: Object.fromEntries(models.map(model =>
        [model.dataset.model, model.querySelector('input').valueAsNumber]))
    };
  }
  if (reader.matches('main.reader')) {
    root.addEventListener('click', event => {
      if (event.target.closest('a')) history.replaceState({ ...history.state, attention: snapshot() }, '');
    });
  } else {
    reader.addEventListener('reader:remember', ({ detail }) => { detail.attention = snapshot(); }, { signal });
  }
}
