(() => {
  const shell = document.querySelector(".site-shell");
  const buttons = Array.from(document.querySelectorAll("[data-filter]"));
  const waterline = document.querySelector(".city-line");
  const nav = document.querySelector(".writing-heading");
  const writing = document.querySelector(".writing");
  const pages = Array.from(document.querySelectorAll(".writing-page"));
  const bodyPanel = document.querySelector("#body-panel");
  const aliases = { technical: "mind", personal: "soul", heart: "soul", health: "body" };
  if (!buttons.length || !pages.length || !bodyPanel) return;

  // No training code or polling on a writing-only visit. Start on intent
  // and on direct navigation. Both modules also handle an already-open tab.
  const source = new URL(document.currentScript.src);
  const requested = new Set();
  function prepareBody() {
    for (const file of ["hevy.js", "health.js"]) {
      if (requested.has(file)) continue;
      const script = document.createElement("script");
      requested.add(file);
      script.src = new URL(file + source.search, source).href;
      script.onerror = () => requested.delete(file);
      document.head.append(script);
    }
  }
  const bodyButton = buttons.find(button => button.dataset.filter === "body");
  for (const event of ["pointerenter", "focus", "pointerdown"]) {
    bodyButton.addEventListener(event, prepareBody);
  }

  const tabs = Array.from(bodyPanel.querySelectorAll(".body-switch [role=tab]"));
  const toolbar = bodyPanel.querySelector(".body-toolbar");
  const views = bodyPanel.querySelector(".body-views");
  const currentView = () => tabs.find(tab => tab.getAttribute("aria-selected") === "true").getAttribute("aria-controls");
  const soul = document.getElementById("soul-posts");
  const reader = soul.querySelector(".soul-reader");
  const entries = new Map(Array.from(reader.querySelectorAll("[data-entry]"), entry => [entry.dataset.entry, entry]));
  const titles = Array.from(soul.querySelectorAll(".post-row a[data-soul-post]"));
  const mind = window.mindReader;
  const siteTitle = document.title;
  let activeEntry = null;

  // The pages share a grid cell. Only the visible page can receive input.
  function show(element, active) {
    element.inert = !active;
    element.hidden = !active;
  }

  function setBodyView(view) {
    tabs.forEach(tab => {
      const id = tab.getAttribute("aria-controls");
      const active = id === view;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      show(document.getElementById(id), active);
    });
  }

  function selectView(view) {
    if (view === currentView()) return;
    history.replaceState(null, "", "#" + view);
    setBodyView(view);
    hangDrawings(view);
    bodyPanel.dispatchEvent(new Event("bodyviewchange"));
  }

  function revealTraining() {
    if (getComputedStyle(nav).position !== "sticky") return;
    const controls = toolbar.getBoundingClientRect();
    const top = views.getBoundingClientRect().top;
    if (top < controls.bottom) {
      // The old chart was scrolled underneath the pinned controls. Reveal
      // the first row of the new one without moving an already visible row.
      window.scrollBy({ top: Math.floor(top - controls.bottom - 8), behavior: "instant" });
    } else if (controls.top > window.innerHeight / 2) {
      toolbar.scrollIntoView({ block: "start" });
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      selectView(tab.getAttribute("aria-controls"));
      revealTraining();
    });
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1) : tabs[1 - index];
      selectView(next.getAttribute("aria-controls"));
      next.focus({ preventScroll: true });
      revealTraining();
    });
  });

  bodyPanel.querySelector(".body-intro a").addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    selectView("strength");
    tabs[0].focus({ preventScroll: true });
    revealTraining();
  });

  function showEntry(entry) {
    if (entry === activeEntry) return;
    if (activeEntry) activeEntry.hidden = true;
    activeEntry = entry;
    reader.hidden = !entry;
    soul.classList.toggle("reading", !!entry);
    soul.querySelector(".filter-status").hidden = !!entry;
    for (const title of titles) {
      title.closest(".post-row").hidden = title.dataset.soulPost === entry?.dataset.entry;
    }
    if (entry) entry.hidden = false;
    document.title = entry ? entry.querySelector("h2").textContent + " · " + siteTitle : siteTitle;
  }

  // The gym paintings and anatomy plate share the existing lazy load.
  // Desktop retains the gym in a hidden grid for sizing. A lazy img
  // there can still fetch its drawing on the very first page. Each view
  // hangs its own, when it opens or its tab is about to be pressed.
  // The small paintings already cover every pixel of a 1x screen.
  const small = matchMedia("(max-width: 640px), (max-resolution: 1dppx)");
  const hung = new Set();
  function hangDrawings(view) {
    hung.add(view);
    bodyPanel.querySelectorAll(`#${view} img[data-day]:not([src])`).forEach(figure => {
      const compact = figure.previousElementSibling;
      compact.srcset = compact.dataset.srcset;
      figure.src = figure.dataset.day;
    });
    bodyPanel.querySelectorAll(view === "vitals" ? "#vitals image[data-src]" : ".gym-definitions image[data-src]").forEach(image => {
      const source = small.matches ? image.dataset.src.replace("/images/", "/images/mobile/") : image.dataset.src;
      if (image.getAttribute("href") !== source) image.setAttribute("href", source);
    });
  }

  small.addEventListener("change", () => hung.forEach(hangDrawings));
  for (const tab of tabs) {
    for (const type of ["pointerenter", "focus", "pointerdown"]) {
      tab.addEventListener(type, () => hangDrawings(tab.getAttribute("aria-controls")));
    }
  }

  function applySection(section, view, entry = null, article = false) {
    if (mind?.active && !article) mind.close();
    showEntry(entry);
    shell.dataset.section = section;
    const stop = buttons.findIndex(button => button.dataset.filter === section);
    waterline.setAttribute("aria-valuenow", stop);
    waterline.setAttribute("aria-valuetext", buttons[stop].textContent.trim());
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.filter === section)));
    pages.forEach(page => show(page, page.dataset.page === section));
    if (section === "body") {
      prepareBody();
      setBodyView(view);
      hangDrawings(view);
    }
    show(bodyPanel, section === "body");
    document.dispatchEvent(new CustomEvent("site:sectionchange", { detail: { section } }));
  }

  function openEntry(entry) {
    const previous = activeEntry;
    history.pushState(null, "", entry ? "#soul/" + entry.dataset.entry : "#soul");
    applySection("soul", currentView(), entry);
    const focus = entry ? entry.querySelector("h2") : titles.find(title => title.dataset.soulPost === previous?.dataset.entry);
    focus?.focus({ preventScroll: true });

    // Short notes can already fit below the windows. Avoid scrolling the
    // masthead halfway offscreen just to reveal the footer.
    if (entry && getComputedStyle(nav).position === "sticky" &&
        entry.getBoundingClientRect().bottom + scrollY <= innerHeight) {
      if (scrollY) window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    revealWriting(!!entry);
  }

  // Only the labels and boat remain pinned once the windows scroll past.
  function revealWriting(reading = false) {
    const style = getComputedStyle(nav);
    const pinned = style.position === "sticky";
    const inset = pinned ? nav.offsetHeight + parseFloat(style.top) : 0;
    const delta = writing.getBoundingClientRect().top - inset;
    if (delta < 0 || (reading && pinned)) window.scrollTo({ top: window.scrollY + delta, behavior: "instant" });
  }

  // Preserve both the timeline position and the position in the previous
  // article. Browser Back can return to either, even after a slow fetch.
  function rememberPosition() {
    const state = { ...history.state, savedY: scrollY };
    document.getElementById("mind-reader").dispatchEvent(new CustomEvent("reader:remember", { detail: state }));
    history.replaceState(state, "");
  }

  // The drawing beside a title becomes the one above its article. Without
  // support for it, or with motion turned down, the page simply changes.
  const postLink = slug => [...document.querySelectorAll("#mind-posts a[data-mind-post]")].find(link => mind.slugFor(link) === slug);
  const prefetched = new Set();
  document.getElementById("mind-posts").addEventListener("pointerover", event => {
    const link = event.target.closest?.("a[data-mind-post]");
    if (!link || prefetched.has(link.href) || navigator.connection?.saveData) return;
    prefetched.add(link.href);
    fetch(link.href).catch(() => {});
    new Image().src = new URL("../images/posts/" + mind.slugFor(link) + "-820.webp" + source.search, source).href;
  });
  async function carry(slug, opening, change) {
    document.dispatchEvent(new Event("site:carry"));
    const small = postLink(slug)?.querySelector(".mind-sketch");
    const seen = element => { const box = element?.getBoundingClientRect(); return box?.width && box.bottom > 0 && box.top < innerHeight; };
    const from = opening ? small : document.querySelector("#mind-reader .frontispiece");
    if (!document.startViewTransition || !seen(from) || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-still")) return change();
    let to;
    from.style.viewTransitionName = "piece";
    const transition = document.startViewTransition(async () => {
      await Promise.race([change(), new Promise(resolve => setTimeout(resolve, 900))]);
      from.style.viewTransitionName = "";
      to = opening ? document.querySelector("#mind-reader .frontispiece") : small;
      if (opening && to && !to.complete) await Promise.race([to.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 500))]);
      if (seen(to)) to.style.viewTransitionName = "piece";
    });
    transition.ready.catch(() => {});
    try { await transition.finished; } catch { /* A faster click skips the rest. */ }
    from.style.viewTransitionName = "";
    if (to) to.style.viewTransitionName = "";
  }

  function openArticle(slug, fragment) {
    const hash = "#mind/" + slug + (fragment ? "/" + fragment : "");
    if (location.hash !== hash) {
      const origin = mind.active ? history.state?.origin :
        { slug, y: shell.dataset.section === "mind" ? scrollY : 0 };
      rememberPosition();
      history.pushState({ origin }, "", hash);
    }
    if (!mind.active && !fragment) return carry(slug, true, readLocation);
    readLocation();
  }

  function allPosts() {
    if (mind.active) return carry(mind.active, false, showPosts);
    showPosts();
  }

  function showPosts() {
    const origin = history.state?.origin;
    const slug = origin?.slug || mind.active;
    rememberPosition();
    history.pushState(null, "", "#mind");
    applySection("mind", currentView());
    const links = document.querySelectorAll("#mind-posts a[data-mind-post]");
    const link = Array.from(links).find(link => mind.slugFor(link) === slug) || links[0];
    link?.focus({ preventScroll: true });
    if (!origin && link?.matches(":focus-visible")) {
      link.scrollIntoView({ block: "center", behavior: "instant" });
    } else window.scrollTo({ top: origin?.y || 0, behavior: "instant" });
  }

  // Calendar entries copy the original links. Leave modified clicks and
  // standalone permalinks available for opening the writing in a new tab.
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a");
    if (!link || link.target || link.hasAttribute("download")) return;
    if (link.hasAttribute("data-training")) {
      event.preventDefault();
      history.replaceState({ ...history.state, savedY: scrollY }, "");
      history.pushState(null, "", "#strength");
      applySection("body", "strength");
      buttons.find(b => b.dataset.filter === "body")?.focus({ preventScroll: true });
      return revealWriting(true);
    }
    if (mind && !link.dataset.soulPost && link.matches("[data-mind-post], #mind-reader a")) {
      if (link.hasAttribute("data-all-posts")) {
        event.preventDefault();
        return allPosts();
      }
      const slug = mind.slugFor(link);
      if (!slug) return;
      event.preventDefault();
      return openArticle(slug, link.hash.slice(1));
    }
    const entry = entries.get(link.dataset.soulPost);
    if (!entry && !link.matches(".soul-back")) return;
    event.preventDefault();
    if (mind?.active) rememberPosition();
    openEntry(entry || null);
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    if (activeEntry) openEntry(null);
    else if (mind?.active) allPosts();
  });

  buttons.forEach(button => button.addEventListener("click", () => {
    const section = button.dataset.filter;
    if (section === "soul" && activeEntry) return openEntry(null);
    if (section === "mind" && mind?.active) return allPosts();
    if (mind?.active) rememberPosition();
    if (shell.dataset.section === section) return;
    const view = currentView();
    history.pushState(null, "", "#" + (section === "body" && view === "vitals" ? view : section));
    applySection(section, view);
    if (getComputedStyle(nav).position === "sticky") revealWriting();
  }));

  // Drag the scenery freely. Only commit a section and history entry on release.
  const selectStop = stop => {
    if (buttons[stop] && buttons[stop].dataset.filter !== shell.dataset.section) buttons[stop].click();
  };
  function positionOnLine(event) {
    const { left, width } = waterline.getBoundingClientRect();
    const position = (event.clientX - left) / width * buttons.length - 0.5;
    return Math.max(0, Math.min(buttons.length - 1, position));
  }

  let startX = null;
  waterline.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    waterline.setPointerCapture(event.pointerId);
  });
  waterline.addEventListener("pointermove", event => {
    if (!waterline.hasPointerCapture(event.pointerId)) return;
    if (startX !== null && Math.abs(event.clientX - startX) < 4) return;
    startX = null;
    shell.classList.add("scrubbing");
    shell.style.setProperty("--stop", positionOnLine(event));
  });
  waterline.addEventListener("pointerup", event => {
    if (waterline.hasPointerCapture(event.pointerId)) selectStop(Math.round(positionOnLine(event)));
  });
  waterline.addEventListener("lostpointercapture", () => {
    shell.classList.remove("scrubbing");
    shell.style.removeProperty("--stop");
  });
  waterline.addEventListener("keydown", event => {
    const here = Number(waterline.getAttribute("aria-valuenow"));
    const destination = {
      ArrowLeft: here - 1, ArrowDown: here - 1, Home: 0,
      ArrowRight: here + 1, ArrowUp: here + 1, End: buttons.length - 1
    }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    selectStop(destination);
  });

  async function readLocation() {
    const route = location.hash;
    const hash = route.slice(1).toLowerCase();
    const [sectionName, slug, fragment] = route.slice(1).split("/");
    if (sectionName === "mind" && slug && mind?.has(slug)) {
      const changed = mind.active !== slug;
      if (changed) applySection("mind", currentView(), null, true);
      await mind.open(slug);
      if (location.hash !== route || mind.active !== slug) return;
      if (!fragment || fragment === "start") revealWriting(true);
      mind.focus(fragment);
      if (history.state?.savedY != null) window.scrollTo({ top: history.state.savedY, behavior: "instant" });
      return;
    }
    if (hash.startsWith("soul/")) {
      applySection("soul", currentView(), entries.get(hash.slice(5)));
      if (history.state?.savedY != null) window.scrollTo({ top: history.state.savedY, behavior: "instant" });
      return;
    }
    const section = hash === "vitals" || hash === "strength" ? "body" :
      buttons.some(button => button.dataset.filter === hash) ? hash : aliases[hash] || "mind";
    const closed = section === "mind" && mind?.active;
    applySection(section, hash === "vitals" ? "vitals" : "strength");
    if (closed) [...document.querySelectorAll("#mind-posts a[data-mind-post]")].find(link => mind.slugFor(link) === closed)?.focus({ preventScroll: true });
    if (aliases[hash]) history.replaceState(null, "", "#" + section);
    if (history.state?.savedY != null) window.scrollTo({ top: history.state.savedY, behavior: "instant" });
  }

  window.addEventListener("hashchange", readLocation);
  readLocation();
  // Set the first scene without travelling from the Mind stop on deep links.
  requestAnimationFrame(() => requestAnimationFrame(() => shell.classList.add("ready")));
})();
