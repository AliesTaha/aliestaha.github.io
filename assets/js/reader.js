(() => {
  const reader = document.querySelector('.reader');
  if (!reader) return;
  const chapters = reader.querySelector('.chapters');
  const headings = reader.querySelectorAll('.prose h2, .prose h3');
  for (const heading of headings) {
    if (!heading.id || !heading.textContent.trim()) continue;
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    li.append(link);
    chapters.querySelector('ol').append(li);
  }
  chapters.hidden = chapters.querySelectorAll('li').length < 2;
  const bar = reader.querySelector('.paper-edge');
  function progress() {
    const length = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / Math.max(1, length))) + ')';
  }
  addEventListener('scroll', progress, {passive:true});
  addEventListener('resize', progress);
  progress();
  const modal = reader.querySelector('dialog');
  if (modal.showModal) {
    for (const link of reader.querySelectorAll('a.enlarge')) {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const img = modal.querySelector('img');
        img.alt = link.querySelector('img').alt;
        img.src = modal.querySelector('a').href = link.href;
        modal.showModal();
      });
    }
    modal.addEventListener('click', event => { if (event.target === modal) modal.close(); });
  }
  for (const pre of reader.querySelectorAll('pre')) {
    const tools = document.createElement('div');
    tools.className = 'code-tools';
    tools.textContent = pre.dataset.language || 'Code';
    const button = document.createElement('button');
    button.textContent = 'Copy';
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent);
        button.textContent = 'Copied';
      } catch {
        const selection = getSelection();
        selection.selectAllChildren(pre);
        button.textContent = 'Selected';
      }
      setTimeout(() => {button.textContent = 'Copy';}, 1800);
    });
    tools.append(button);
    pre.before(tools);
  }
})();
