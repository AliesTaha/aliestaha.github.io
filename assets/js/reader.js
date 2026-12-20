(() => {
  // Use the very same article for its permalink and the in-page reader.
  function enhance(reader) {
    const chapters = reader.querySelector(".chapters");
    for (const heading of reader.querySelectorAll(".prose h2, .prose h3")) {
      if (!heading.id || !heading.textContent.trim()) continue;
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#" + encodeURIComponent(heading.id);
      const label = heading.cloneNode(true);
      label.querySelector(".article-heading__marker")?.remove();
      link.textContent = label.textContent.trim();
      li.append(link);
      chapters.querySelector("ol").append(li);
    }
    chapters.hidden = chapters.querySelectorAll("li").length < 2;

    const modal = reader.querySelector("dialog");
    if (modal.showModal) {
      for (const link of reader.querySelectorAll("a.enlarge")) {
        link.addEventListener("click", event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          const img = modal.querySelector("img");
          img.alt = link.querySelector("img").alt;
          img.src = modal.querySelector("a").href = link.href;
          modal.showModal();
        });
      }
      modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
    }
    for (const pre of reader.querySelectorAll("pre")) {
      const tools = document.createElement("div");
      tools.className = "code-tools";
      tools.textContent = pre.dataset.language || "Code";
      const button = document.createElement("button");
      button.textContent = "Copy";
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(pre.textContent);
          button.textContent = "Copied";
        } catch {
          getSelection().selectAllChildren(pre);
          button.textContent = "Selected";
        }
        setTimeout(() => { button.textContent = "Copy"; }, 1800);
      });
      tools.append(button);
      pre.before(tools);
    }
    const bar = reader.querySelector(".paper-edge");
    function progress() {
      const length = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = "scaleX(" + Math.min(1, Math.max(0, scrollY / Math.max(1, length))) + ")";
    }
    addEventListener("scroll", progress, { passive: true });
    addEventListener("resize", progress);
    progress();
    return () => {
      removeEventListener("scroll", progress);
      removeEventListener("resize", progress);
    };
  }

  const standalone = document.querySelector("main.reader");
  if (standalone) return enhance(standalone);
  const reader = document.getElementById("mind-reader");
  if (!reader) return;

  const mind = reader.closest(".writing-page");
  const catalog = document.importNode(document.getElementById("mind-catalog").content, true);
  const editions = new Map(Array.from(catalog.querySelectorAll("a"), link =>
    [link.pathname.split("/").filter(Boolean).at(-1), link]));
  const title = document.title;
  let request, cleanup, active;

  function close() {
    request?.abort();
    cleanup?.();
    cleanup = request = active = null;
    reader.replaceChildren();
    reader.hidden = true;
    mind.classList.remove("reading");
    document.title = title;
  }

  async function open(slug) {
    if (active === slug && cleanup) return;
    close();
    active = slug;
    const edition = editions.get(slug);
    request = new AbortController();
    const { signal } = request;
    document.title = edition.textContent + " · " + title;
    reader.hidden = false;
    mind.classList.add("reading");
    const status = document.createElement("p");
    status.className = "reader-status";
    status.setAttribute("role", "status");
    status.textContent = "Opening “" + edition.textContent + "”…";
    reader.replaceChildren(status);
    try {
      // Only fetch known Jekyll pages. A template keeps the rest of the
      // document inert, including its scripts and unrelated images.
      const response = await fetch(edition.pathname, { signal, mode: "same-origin" });
      if (!response.ok) throw new Error("Article unavailable");
      const template = document.createElement("template");
      template.innerHTML = await response.text();
      if (signal.aborted) return;
      const article = template.content.querySelector("main.reader");
      if (!article?.querySelector(".prose")) throw new Error("Article missing");
      reader.replaceChildren(...article.childNodes);
      cleanup = enhance(reader);
      // A copied section link should also work outside the portfolio.
      for (const link of reader.querySelectorAll('a[href^="#"]')) {
        link.href = edition.pathname + link.hash;
      }
    } catch (error) {
      if (signal.aborted) return;
      const source = document.createElement("a");
      source.href = edition.dataset.source || edition.href;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      source.textContent = "Open “" + edition.textContent + "” in a new tab ↗";
      const back = document.createElement("a");
      back.href = "#mind";
      back.dataset.allPosts = "";
      back.textContent = "← All posts";
      status.replaceChildren(back, document.createElement("br"), "Couldn’t load the article. ", source);
      reader.replaceChildren(status);
    }
  }

  window.mindReader = {
    open, close,
    get active() { return active; },
    has: slug => editions.has(slug),
    slugFor(link) {
      const slug = link.pathname?.split("/").filter(Boolean).at(-1);
      if (link.origin === location.origin && editions.get(slug)?.pathname === link.pathname) return slug;
    },
    focus(fragment) {
      let target;
      if (fragment && fragment !== "start") {
        try { target = document.getElementById(decodeURIComponent(fragment)); } catch { /* Malformed hash */ }
        if (!reader.contains(target)) target = null;
      }
      const focus = target || reader.querySelector("h1, .reader-status");
      if (!focus) return;
      if (!focus.hasAttribute("tabindex")) focus.tabIndex = -1;
      focus.focus({ preventScroll: true });
      if (target) target.scrollIntoView({ behavior: "instant" });
    }
  };
})();
