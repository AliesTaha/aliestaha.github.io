// Narrow the timeline to one subject. The list is complete without this.
(() => {
  const page = document.getElementById('mind-posts');
  const buttons = [...page.querySelectorAll('[data-topic]')];
  const rows = [...page.querySelectorAll('.post-row')];
  const status = page.querySelector('[data-topic-status]');
  function show(topic, announce) {
    let n = 0;
    for (const row of rows) {
      row.hidden = Boolean(topic) && !row.dataset.topics.split(' ').includes(topic);
      // Keep the posts alternating along the line.
      if (!row.hidden) row.dataset.side = n++ % 2 ? 'right' : 'left';
    }
    page.toggleAttribute('data-narrowed', Boolean(topic));
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    if (announce) status.textContent = n + (n === 1 ? ' post' : ' posts');
  }
  for (const button of buttons) button.addEventListener('click', () => {
    const topic = button.dataset.topic, url = new URL(location.href);
    if (topic) url.searchParams.set('topic', topic); else url.searchParams.delete('topic');
    history.replaceState(history.state, '', url);
    show(topic, true);
  });
  const asked = new URLSearchParams(location.search).get('topic');
  if (buttons.some(button => button.dataset.topic === asked)) show(asked);
})();
