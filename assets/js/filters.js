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
  const desk = matchMedia('(min-width: 641px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  if (matchMedia('(any-hover: hover)').matches && !navigator.connection?.saveData) {
    for (const svg of document.querySelectorAll('#mind-posts .mind-sketch')) {
      const slug = svg.querySelector('use')?.href.baseVal.split('#')[1];
      if (!['turboquant', 'quantization-aware-distillation-for-qwen-2512', 'waterloo-intern-head-of-infra', 'matrix-multiplication-on-blackwell-part-2'].includes(slug)) continue;
      const link = svg.closest('a');
      const canMove = () => desk.matches && !document.documentElement.hasAttribute('data-still') && !document.hidden;
      let run;
      function intent() {
        if (!link.matches(':hover, :focus-visible')) { run = null; return; }
        if (run || !canMove()) return;
        const ticket = run = {};
        const active = () => run === ticket && canMove();
        setTimeout(() => {
          if (!active()) return;
          import(new URL('mind-motion.js' + source.search, source).href)
            .then(({ play }) => play(svg, slug, active))
            .catch(() => { if (run === ticket) run = null; });
        }, 70);
      }
      for (const type of ['pointerenter', 'pointerleave', 'focus', 'blur']) link.addEventListener(type, intent);
    }
  }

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
  // Never apply the night knockout filter to a day drawing or show a
  // dark square on paper while the other edition is in flight. Keep a
  // toned copy of the current drawing until its replacement decodes.
  let lightingVersion = 0;
  // The transition takes a snapshot as soon as the new tone is painted.
  // Decode visible foreground art alongside the incoming city so that the
  // snapshot already contains the right silhouettes. Reuse an in-flight
  // decode if the lighting deadline expires first.
  const drawings = new Map();
  function decodeDrawing(url) {
    if (!drawings.has(url)) {
      const image = new Image();
      image.src = url;
      const job = image.decode().then(() => image);
      drawings.set(url, job);
      job.catch(() => { if (drawings.get(url) === job) drawings.delete(url); });
    }
    return drawings.get(url);
  }

  function changeDrawing(url, replace) {
    const version = lightingVersion;
    decodeDrawing(url).then(() => {
      if (version === lightingVersion) replace();
    }).catch(() => { /* The previous drawing remains readable offline. */ });
  }

  function liftSource(source, night) {
    const mobile = source.nextElementSibling;
    if (night) return source.srcset;
    return matchMedia("(max-width: 640px)").matches ? mobile.dataset.srcset : mobile.nextElementSibling.dataset.day;
  }

  document.addEventListener("site:prepare", ({detail: {tone, jobs}}) => {
    drawings.clear();
    if (shell.dataset.section !== "body") return;
    bodyPanel.querySelectorAll("source[data-sketch]").forEach(source => {
      const bounds = source.parentElement.querySelector("img").getBoundingClientRect();
      if (bounds.width && bounds.bottom > 0 && bounds.top < innerHeight) {
        jobs.push(decodeDrawing(liftSource(source, tone === "night")));
      }
    });
  });

  function lightStudio() {
    ++lightingVersion;
    const compact = matchMedia("(max-width: 640px)").matches;
    const night = document.documentElement.dataset.tone === "night";
    bodyPanel.querySelectorAll("source[data-sketch]").forEach(source => {
      const media = night ? "all" : "not all";
      // Desktop retains the gym in a hidden grid for sizing. A lazy img
      // there can still fetch its day drawing on the very first page.
      const mobile = source.nextElementSibling;
      const figure = mobile.nextElementSibling;
      function apply() {
        if (!night && !figure.hasAttribute("src")) {
          mobile.srcset = mobile.dataset.srcset;
          figure.src = figure.dataset.day;
        }
        if (source.media !== media) source.media = media;
      }
      if (source.media !== media && figure.naturalWidth && figure.getClientRects().length) {
        changeDrawing(liftSource(source, night), apply);
      } else apply();
    });
    bodyPanel.querySelectorAll("image[data-src]").forEach(image => {
      const day = image.dataset.src;
      const source = night && image.dataset.night ? image.dataset.night :
        compact ? day.replace("/images/", "/images/mobile/") : day;
      const apply = () => {
        image.toggleAttribute("data-night-ink", night);
        image.setAttribute("href", source);
      };
      if (!image.hasAttribute("href")) apply();
      else if (image.getAttribute("href") !== source) changeDrawing(source, apply);
    });
    drawings.clear();
  }
  document.addEventListener("site:lighting", () => {
    if (shell.dataset.section === "body") lightStudio();
  });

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
      lightStudio();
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

  function openArticle(slug, fragment) {
    const hash = "#mind/" + slug + (fragment ? "/" + fragment : "");
    if (location.hash !== hash) {
      const origin = mind.active ? history.state?.origin :
        { slug, y: shell.dataset.section === "mind" ? scrollY : 0 };
      rememberPosition();
      history.pushState({ origin }, "", hash);
    }
    readLocation();
  }

  function allPosts() {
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
    applySection(section, hash === "vitals" ? "vitals" : "strength");
    if (aliases[hash]) history.replaceState(null, "", "#" + section);
    if (history.state?.savedY != null) window.scrollTo({ top: history.state.savedY, behavior: "instant" });
  }

  window.addEventListener("hashchange", readLocation);
  readLocation();
  // Set the first scene without travelling from the Mind stop on deep links.
  requestAnimationFrame(() => requestAnimationFrame(() => shell.classList.add("ready")));
})();
