(() => {
  function setupFigures(reader) {
    const modal = reader.querySelector("dialog");
    if (!modal?.showModal) return;

    const windowEl = modal.querySelector(".figure-window");
    const zoom = modal.querySelector("[data-zoom]");
    // A cached article may still have a link to the unstyled source.
    const original = modal.querySelector("a");
    const actual = modal.querySelector("[data-native]") || document.createElement("button");
    if (original) {
      actual.type = "button";
      actual.dataset.native = "";
      actual.textContent = "Actual size";
      original.replaceWith(actual);
    }
    const image = windowEl?.querySelector(".enlargement");
    if (!image || !zoom) return;
    let drag;

    function setZoom(zoomed, x = .5, y = .5, native = false) {
      modal.classList.toggle("actual-size", zoomed && native);
      modal.classList.toggle("zoomed", zoomed);
      zoom.textContent = zoomed ? "Fit" : "Zoom in";
      if (zoomed) {
        windowEl.tabIndex = 0;
        windowEl.scrollLeft = x * image.offsetWidth - windowEl.clientWidth / 2;
        windowEl.scrollTop = y * image.offsetHeight - windowEl.clientHeight / 2;
        windowEl.focus({ preventScroll: true });
      } else {
        windowEl.removeAttribute("tabindex");
        windowEl.scrollTo(0, 0);
      }
    }

    reader.querySelector(".prose").addEventListener("click", event => {
      const link = event.target.closest("a.enlarge");
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const thumb = link.querySelector("img");
      // Enlarge exactly the selected panel, including its masks and ink.
      const art = link.querySelector(".plate-art, .ink-detail, img").cloneNode(true);
      drag = null;
      if (link.dataset.ink) windowEl.dataset.ink = link.dataset.ink;
      else delete windowEl.dataset.ink;
      image.replaceChildren(art);
      const images = image.querySelectorAll("img");
      for (const layer of images) {
        layer.loading = "eager";
        layer.draggable = false;
      }

      const unit = name => Number(art.style.getPropertyValue("--" + name));
      const width = Number(thumb.getAttribute("width")) || thumb.naturalWidth;
      const height = Number(thumb.getAttribute("height")) || thumb.naturalHeight;
      const panel = art.classList.contains("plate-art");
      modal.style.setProperty("--native", (panel ? width * unit("w") / unit("canvas") : width) + "px");
      modal.style.setProperty("--ratio", panel ? unit("w") / unit("h") : width / height);
      setZoom(false);
      modal.showModal();
      if (thumb.src !== link.href) {
        const full = new Image();
        full.src = link.href;
        full.decode().then(() => {
          if (modal.open && images[0].isConnected) {
            for (const layer of images) layer.src = full.src;
          }
        }).catch(() => { /* Keep the preview. */ });
      }
    });

    actual.addEventListener("click", () => setZoom(true, .5, .5, true));
    zoom.addEventListener("click", () => setZoom(!modal.classList.contains("zoomed")));
    image.addEventListener("click", event => {
      if (drag?.moved) return;
      const bounds = image.getBoundingClientRect();
      setZoom(!modal.classList.contains("zoomed"),
        (event.clientX - bounds.left) / bounds.width,
        (event.clientY - bounds.top) / bounds.height);
    });
    // Fingers pan the scroll container natively. Allow dragging with a mouse.
    image.addEventListener("pointerdown", event => {
      drag = null;
      if (event.pointerType !== "mouse" || event.button || !modal.classList.contains("zoomed")) return;
      image.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, y: event.clientY, left: windowEl.scrollLeft, top: windowEl.scrollTop };
    });
    image.addEventListener("pointermove", event => {
      if (!drag || !image.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        windowEl.scrollLeft = drag.left - dx;
        windowEl.scrollTop = drag.top - dy;
      }
    });
    modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
    modal.addEventListener("close", () => {
      if (modal.open) return;
      image.replaceChildren();
      drag = null;
    });
  }

  // Use the very same article for its permalink and the in-page reader.
  // Carry the one lighting button into the running head when the masthead
  // scrolls out of view. Neither slot changes size as the button travels.
  function readingLight(reader) {
    const home = document.querySelector(".site-header .light-control");
    const light = home?.querySelector("button");
    if (!light || !("IntersectionObserver" in window)) return;
    const slot = reader.querySelector(".running.top .light-control");
    if (!slot) return;

    function move(to) {
      if (light.parentNode === to) return;
      const focused = document.activeElement === light;
      to.append(light);
      if (focused) light.focus({ preventScroll: true });
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!slot.isConnected) return;
      const rect = entry.boundingClientRect;
      move(rect.height && rect.bottom <= 0 ? slot : home);
    });
    observer.observe(home.closest(".site-header"));
    return () => {
      observer.disconnect();
      move(home);
    };
  }

  function enhance(reader) {
    const restoreLight = readingLight(reader);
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
    if (chapters.querySelectorAll("li").length < 2) chapters.remove();
    else chapters.hidden = false;

    setupFigures(reader);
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
    // Keyboard readers only need a tab stop when a line exceeds the page.
    // An equation inside an HTML frame uses the frame's single tab stop.
    const wideLines = reader.querySelectorAll(
      'pre, .scroll, .katex-display, math[display="block"]:not(.scroll > math, .katex-display > math)'
    );
    function updateLines() {
      for (const line of wideLines) {
        if (line.scrollWidth > line.clientWidth + 1) line.tabIndex = 0;
        else line.removeAttribute("tabindex");
      }
    }
    // WebKit can focus an overflowing MathML element without scrolling it.
    function panLine(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.target !== event.currentTarget || event.target.tabIndex !== 0) return;
      event.preventDefault();
      event.currentTarget.scrollLeft += event.key === "ArrowRight" ? 48 : -48;
    }
    for (const line of wideLines) line.addEventListener("keydown", panLine);
    const observer = window.ResizeObserver && new ResizeObserver(updateLines);
    observer?.observe(reader);
    updateLines();
    const bar = reader.querySelector(".paper-edge");
    function progress() {
      const length = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = "scaleX(" + Math.min(1, Math.max(0, scrollY / Math.max(1, length))) + ")";
    }
    addEventListener("scroll", progress, { passive: true });
    addEventListener("resize", progress);
    progress();
    return () => {
      restoreLight?.();
      observer?.disconnect();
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
    let article;
    try {
      // Only fetch known Jekyll pages. A template keeps the rest of the
      // document inert, including its scripts and unrelated images.
      const response = await fetch(edition.pathname, { signal, mode: "same-origin" });
      if (!response.ok) throw new Error("Article unavailable");
      const template = document.createElement("template");
      template.innerHTML = await response.text();
      if (signal.aborted) return;
      article = template.content.querySelector("main.reader");
      if (!article?.querySelector(".prose")) throw new Error("Article missing");
    } catch (error) {
      if (signal.aborted) return;
      const source = document.createElement("a");
      source.href = edition.href;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      source.textContent = "Open “" + edition.textContent + "” in a new tab ↗";
      const back = document.createElement("a");
      back.href = "#mind";
      back.dataset.allPosts = "";
      back.textContent = "← All posts";
      status.replaceChildren(back, document.createElement("br"), "Couldn’t load the article. ", source);
      reader.replaceChildren(status);
      return;
    }

    // A failed enhancement must never replace a successfully loaded article.
    reader.replaceChildren(...article.childNodes);
    try {
      cleanup = enhance(reader);
      for (const link of reader.querySelectorAll('a[href^="#"]')) {
        link.href = edition.pathname + link.hash;
      }
    } catch (error) {
      console.error("Couldn’t enable all reader controls", error);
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
