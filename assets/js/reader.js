(() => {
  // A still first frame keeps the original comparison legible before playback.
  // Start once on arrival. Both the page and its zoom viewer share the control.
  function animateComparison(link, modal) {
    if (!link) return;
    const thumb = link.querySelector("img");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const control = document.createElement("button");
    control.type = "button";
    control.className = "diagram-motion";
    const viewerControl = control.cloneNode();
    link.after(control);
    modal.querySelector("[data-zoom]").before(viewerControl);
    let viewer, film, playing = false, played = false;

    // Reuse one image across zoom and replay, even on an uncached connection.
    // Leave the poster in place until a full frame is available.
    function draw() {
      if (playing && film?.naturalWidth) (viewer || thumb).replaceWith(film);
      else if (film?.isConnected) film.replaceWith(viewer || thumb);
    }
    function setPlaying(active) {
      playing = active;
      if (active && !film) {
        film = new Image(Number(thumb.getAttribute("width")), Number(thumb.getAttribute("height")));
        film.alt = thumb.alt;
        film.decoding = "async";
        film.onload = draw;
        film.onerror = () => { stop(); film = null; };
        film.src = link.href;
      }
      draw();
      const action = active ? "Stop" : "Play";
      control.textContent = action + " animation · 45 s";
      viewerControl.textContent = action;
      viewerControl.hidden = !viewer;
      viewerControl.setAttribute("aria-label", action + " animation");
    }
    function toggle() {
      played = true;
      setPlaying(!playing);
    }
    function stop() { setPlaying(false); }
    function preference() {
      if (reduce.matches || root.hasAttribute("data-still") || document.hidden) stop();
    }
    setPlaying(false);
    for (const b of [control, viewerControl]) b.addEventListener("click", toggle);
    const changes = new MutationObserver(preference);
    changes.observe(root, { attributes: true, attributeFilter: ["data-still"] });
    reduce.addEventListener("change", preference);
    document.addEventListener("visibilitychange", preference);
    const view = "IntersectionObserver" in window && new IntersectionObserver(reports => { const entry = reports.at(-1);
      if (modal.open) return;
      if (!entry.isIntersecting) return stop();
      if (entry.intersectionRatio < .25 || played || document.hidden) return;
      played = true;
      if (!reduce.matches && !root.hasAttribute("data-still") && !navigator.connection?.saveData) setPlaying(true);
    }, { threshold: [0, .25] });
    if (view) view.observe(link);
    return {
      thumb,
      open(art) {
        if (film?.isConnected) film.replaceWith(thumb);
        viewer = art;
        setPlaying(playing && !!art);
      },
      close() {
        viewer = null;
        setPlaying(playing);
      },
      destroy() {
        if (film) film.onload = film.onerror = null;
        if (view) view.disconnect();
        changes.disconnect();
        reduce.removeEventListener("change", preference);
        document.removeEventListener("visibilitychange", preference);
      }
    };
  }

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
    const animation = animateComparison(reader.querySelector(".enlarge[data-animation]"), modal);
    let drag;

    // Keep the inspected pixel in place even when a comparison has a line of live type above it.
    const panel = () => image.querySelector(".photo-labels + .plate-art") || image;
    const inset = art => art === image ? 0 : art.getBoundingClientRect().top - image.getBoundingClientRect().top;
    function setZoom(zoomed, x = .5, y = .5, native = false) {
      modal.classList.toggle("actual-size", zoomed && native);
      modal.classList.toggle("zoomed", zoomed);
      zoom.textContent = zoomed ? "Fit" : "Zoom in";
      if (zoomed) {
        windowEl.tabIndex = 0;
        windowEl.scrollLeft = x * image.offsetWidth - windowEl.clientWidth / 2;
        const art = panel();
        windowEl.scrollTop = inset(art) + y * art.offsetHeight - windowEl.clientHeight / 2;
        windowEl.focus({ preventScroll: true });
      } else {
        windowEl.removeAttribute("tabindex");
        windowEl.scrollTo(0, 0);
      }
    }

    // The VSA strip is live DOM. Preserve its crop, patch spacing and masks
    // at every magnification instead of enlarging a screenshot.
    const controls = document.createElement("div");
    controls.className = "film-controls";
    let restoreClip, step;
    function openFilm(width, height) {
      drag = null;
      delete windowEl.dataset.ink;
      modal.style.setProperty("--native", width + "px");
      modal.style.setProperty("--ratio", width / height);
      windowEl.after(controls);
      setZoom(false);
      animation?.open(null);
      modal.showModal();
    }
    function trigger(target, label, open) {
      target.setAttribute("role", "button");
      target.setAttribute("aria-haspopup", "dialog");
      target.setAttribute("aria-label", label);
      target.tabIndex = 0;
      target.addEventListener("click", () => { if (!modal.open) open(); });
      target.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!modal.open && !event.repeat) open();
      });
    }
    const films = Array.from(reader.querySelectorAll(".vsa-film"));
    const tiled = films.filter(film => film.querySelector(".vsa-tiles"));
    for (const film of films) {
      film.setAttribute("role", "group");
      const shots = [...film.querySelectorAll(".vsa-shot")];
      const title = film.parentElement.querySelector("strong").textContent;
      shots.forEach((shot, index) => {
        shot.removeAttribute("aria-hidden");
        trigger(shot, "Enlarge " + shot.firstElementChild.firstChild.data + " — " + title, () => {
          const label = document.createElement("span");
          label.setAttribute("aria-live", "polite");
          const arrow = delta => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = delta < 0 ? "←" : "→";
            button.setAttribute("aria-label", delta < 0 ? "Previous frame" : "Next frame");
            button.onclick = () => step(delta);
            return button;
          };
          controls.replaceChildren(arrow(-1), label, arrow(1));
          let current = index, strip = film;
          // Compare the same frame at the same magnification. Every overlay
          // comes from its published strip, including the original query.
          if (tiled.length > 1 && tiled.includes(film)) {
            const stages = document.createElement("div");
            stages.className = "film-stages";
            for (const candidate of tiled) {
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = candidate.parentElement.querySelector("strong").textContent;
              button.setAttribute("aria-pressed", candidate === strip);
              button.onclick = () => {
                if (strip === candidate) return;
                strip = candidate;
                for (const item of stages.children) item.setAttribute("aria-pressed", item === button);
                step(0);
              };
              stages.append(button);
            }
            controls.append(stages);
          }
          step = delta => {
            const frames = strip.querySelectorAll(".vsa-shot");
            current = (current + delta + frames.length) % frames.length;
            const source = frames[current];
            const panel = document.createElement("div");
            panel.className = "vsa-shot";
            for (const name of strip.parentElement.classList)
              if (name !== "vsa-strip") panel.classList.add(name);
            const style = getComputedStyle(source);
            for (const key of ["--sx", "--sy"]) panel.style.setProperty(key, style.getPropertyValue(key));
            panel.append(source.lastElementChild.cloneNode(true));
            const img = panel.querySelector("img");
            if (img) {
              img.loading = "eager";
              img.draggable = false;
            }
            label.textContent = source.firstElementChild.firstChild.data;
            const { scrollLeft, scrollTop } = windowEl;
            image.replaceChildren(panel);
            // Replacing the frame can reset the WebKit scroll container.
            windowEl.scrollTo({ left: scrollLeft, top: scrollTop, behavior: "instant" });
          };
          step(0);
          // At actual size each patch is 201 source pixels plus the
          // paper gutters. The uncut frame has a one-pixel border.
          const tiles = shot.querySelector(".vsa-tiles");
          const gap = tiles ? parseFloat(getComputedStyle(tiles).columnGap) : 0;
          openFilm(tiles ? 2613 + 12 * gap : 2615, tiles ? 1005 + 4 * gap : 1007);
        });
      });
    }
    modal.addEventListener("keydown", event => {
      if (!step || modal.classList.contains("zoomed")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        step(event.key === "ArrowLeft" ? -1 : 1);
      }
    });
    const clip = reader.querySelector(".vsa-clip video");
    if (clip && !clip.controls) {
      const home = clip.parentElement;
      const play = clip.nextElementSibling;
      trigger(clip, "Enlarge clip — " + clip.getAttribute("aria-label"), () => {
        modal.classList.add("film-video");
        clip.removeAttribute("tabindex");
        controls.replaceChildren(play);
        image.replaceChildren(clip);
        restoreClip = () => {
          home.prepend(clip, play);
          modal.classList.remove("film-video");
          clip.dispatchEvent(new Event("viewchange"));
          clip.tabIndex = 0;
          clip.focus({preventScroll:true});
        };
        openFilm(clip.videoWidth || 640, clip.videoHeight || 266);
        clip.dispatchEvent(new Event("viewchange"));
      });
    }

    reader.querySelector(".prose").addEventListener("click", event => {
      const link = event.target.closest("a.enlarge");
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const thumb = link.querySelector("img");
      // Enlarge exactly the selected panel, including its masks and ink.
      const source = link.hasAttribute("data-animation") ? animation.thumb : link.querySelector(".plate-art, .ink-detail, img");
      const art = source.cloneNode(true);
      drag = null;
      if (link.dataset.ink) windowEl.dataset.ink = link.dataset.ink;
      else delete windowEl.dataset.ink;
      image.replaceChildren(art);
      const labels = link.querySelector(".photo-labels");
      if (labels) image.prepend(labels.cloneNode(true));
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
      animation?.open(link.hasAttribute("data-animation") ? art : null);
      const seen = source.getBoundingClientRect();
      modal.showModal();
      // On a phone the fitted figure is no larger than the one just tapped.
      // Start magnified, on the detail under the finger.
      if (innerWidth <= 640 && image.offsetWidth < seen.width * 1.25)
        setZoom(true,
          event.detail ? (event.clientX - seen.left) / seen.width : 0,
          event.detail ? (event.clientY - seen.top) / seen.height : 0);
      if (!link.hasAttribute("data-animation") && !thumb.hasAttribute("data-lossless") && thumb.src !== link.href) {
        const full = new Image();
        full.src = link.href;
        full.decode().then(() => {
          if (modal.open && images[0].isConnected) {
            for (const layer of images) layer.src = full.src;
          }
        }).catch(() => { /* Keep the preview. */ });
      }
    });

    // Preserve the detail being inspected when changing magnification.
    actual.addEventListener("click", () => {
      const center = (offset, viewport, size) => size > viewport ? (offset + viewport / 2) / size : .5;
      const art = panel();
      setZoom(true,
        center(windowEl.scrollLeft, windowEl.clientWidth, image.offsetWidth),
        center(windowEl.scrollTop - inset(art), windowEl.clientHeight, art.offsetHeight), true);
    });
    zoom.addEventListener("click", () => setZoom(!modal.classList.contains("zoomed")));
    image.addEventListener("click", event => {
      if (drag?.moved) return;
      const bounds = panel().getBoundingClientRect();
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
      animation?.close();
      restoreClip?.();
      restoreClip = step = null;
      controls.remove();
      controls.replaceChildren();
      image.replaceChildren();
      drag = null;
    });
    return animation;
  }

  function setupClip(reader) {
    const clip = reader.querySelector(".vsa-clip video");
    if (!clip) return;
    const button = clip.nextElementSibling;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const frames = reader.querySelectorAll(".vsa-crop img");
    const panels = reader.querySelectorAll(".vsa-tiles");
    // A slow connection can show the grids long before the film arrives.
    const notes = Array.from(reader.querySelectorAll(".vsa-shot:first-child > span"),
      label => label.appendChild(new Text(" · Loading frames…")));
    let ready = false, requested = false;
    function film(image) {
      const source = image ? 'url("' + image.src + '")' : "";
      for (const panel of panels) panel.style.setProperty("--sheet", source);
    }
    function settled(image) {
      if (ready) return;
      ready = !!image.naturalWidth;
      for (const note of notes) note.data = ready ? "" : " · Frames unavailable";
      if (requested) film(ready ? image : null);
      if (!ready) return;
      // A later crop can recover a request that failed at the first one.
      for (const frame of frames) if (frame.complete && !frame.naturalWidth) frame.src = image.src;
    }
    for (const frame of frames) {
      if (frame.complete) settled(frame);
      else {
        frame.addEventListener("load", () => settled(frame), {once:true});
        frame.addEventListener("error", () => settled(frame), {once:true});
      }
    }
    function showTiles() {
      requested = true;
      if (!ready) frames[0].loading = "eager";
      if (ready || !frames[0].complete) film(frames[0]);
    }
    if (!("IntersectionObserver" in window)) return showTiles();
    // A restored scroll position may land at the last set of tiles, far
    // beyond the lazy image in frame one. Approach from either direction.
    const near = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        showTiles();
        near.disconnect();
      }
    }, {rootMargin:"900px 0px"});
    panels.forEach(panel => near.observe(panel));

    // A GIF-like loop, with a still poster until the reader reaches it.
    let visible = false, manual = false, paused = false;
    function label() {
      button.textContent = clip.paused ? "Play clip" : "Pause";
    }
    function sync() {
      const blocked = motion.matches || root.hasAttribute("data-still") || navigator.connection?.saveData;
      if ((!visible && !clip.closest("dialog[open]")) || document.hidden || paused || (blocked && !manual)) clip.pause();
      else clip.play().catch(() => {
        if (clip.error) {
          clip.controls = true;
          button.hidden = true;
        }
      });
    }
    function toggle() {
      paused = !clip.paused;
      manual = !paused;
      sync();
    }
    function preferences() {
      manual = false;
      sync();
    }
    clip.controls = false;
    button.hidden = false;
    clip.addEventListener("play", label);
    clip.addEventListener("pause", label);
    button.addEventListener("click", toggle);
    clip.addEventListener("viewchange", sync);
    if (!reader.querySelector("dialog")?.showModal) clip.addEventListener("click", toggle);
    const observer = new IntersectionObserver(reports => { const entry = reports.at(-1);
      visible = entry.intersectionRatio >= .2;
      sync();
    }, {threshold:[0,.2]});
    observer.observe(clip.parentElement);
    const changes = new MutationObserver(preferences);
    changes.observe(root, {attributes:true,attributeFilter:["data-still"]});
    motion.addEventListener("change", preferences);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clip.pause();
      observer.disconnect();
      changes.disconnect();
      motion.removeEventListener("change", preferences);
      document.removeEventListener("visibilitychange", sync);
      near.disconnect();
    };
  }

  // On rotation, keep the block in the middle of the reading area in view.
  const blocks = ".prose :is(h2, h3, h4, h5, li, p, figure, pre, section, table, details, blockquote, .weave, .vsa-strip, .ana-loupe)";
  const middle = reader => (innerHeight + reader.querySelector(".running.top").getBoundingClientRect().bottom) / 2;
  function rememberBlock({ currentTarget: reader, detail }) {
    delete detail.bookmark;
    const y = middle(reader);
    const block = document.elementFromPoint(innerWidth / 2, y)?.closest(blocks);
    if (!block || !reader.contains(block)) return;
    const r = block.getBoundingClientRect();
    const index = [...reader.querySelectorAll(blocks)].indexOf(block);
    if (r.height) detail.bookmark = { width: innerWidth, index, at: (y - r.top) / r.height };
  }

  // A new article can change height as its figure controls, CSS and fonts
  // arrive. Keep browser history positions and never follow a reader's input.
  function settleFragment(reader, sheet, mounted, life) {
    const route = location.hash;
    const direct = reader.matches("main.reader");
    const fragment = direct ? route.slice(1) : route.split("/")[2];
    const bookmark = !direct && history.state?.bookmark;
    const reflow = bookmark && bookmark.width !== innerWidth;
    let target;
    if (!reflow) {
      if (!fragment || history.state?.savedY != null ||
          (direct && performance.getEntriesByType("navigation")[0]?.type !== "navigate")) return;
      try { target = document.getElementById(decodeURIComponent(fragment)); } catch { return; }
      if (!reader.contains(target)) return;
    }

    const guard = new AbortController();
    const cancel = () => guard.abort();
    const options = { signal: guard.signal, capture: true, passive: true };
    life.addEventListener("abort", cancel, options);
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "pagehide", "hashchange"]) {
      window.addEventListener(event, cancel, options);
    }
    async function settle() {
      await mounted;
      await document.fonts.ready;
      if (reflow) await new Promise(requestAnimationFrame);
      if (guard.signal.aborted) return;
      cancel();
      if (location.hash !== route) return;
      if (reflow) {
        const r = reader.querySelectorAll(blocks)[bookmark.index]?.getBoundingClientRect();
        if (r?.height) window.scrollBy({ top: r.top + r.height * bookmark.at - middle(reader), behavior: "instant" });
      } else if (target.isConnected && history.state?.savedY == null) {
        target.scrollIntoView({ behavior: "instant" });
      }
    }
    if (!sheet || sheet.sheet) settle();
    else {
      sheet.addEventListener("load", settle, options);
      sheet.addEventListener("error", settle, options);
    }
  }

  // Plot only the recorded latencies. The thin rule marks Triton in every row.
  function plotIterations(reader) {
    const table = reader.querySelector("table.iterations");
    if (!table) return;
    const cells = [...table.querySelectorAll("td:nth-child(3)")];
    const times = cells.map(cell => Number(cell.textContent.replaceAll(",", "")));
    if (!times.length || times.some(t => !(t > 0 && Number.isFinite(t)))) return;
    const longest = Math.max(...times);
    table.style.setProperty("--baseline", (100 * times[0] / longest) + "%");
    cells.forEach((cell, i) => {
      cell.style.setProperty("--elapsed", (100 * times[i] / longest) + "%");
      if (times[i] < times[0]) cell.classList.add("faster");
    });
    table.classList.add("measured");
  }

  function enhance(reader) {
    const artwork = reader.querySelector('link[data-plate]');
    const life = new AbortController();
    // Restore the visible listing before measuring the block it contains.
    const rules = Array.from(reader.querySelectorAll(".delta-comparison input, .wave-study input"));
    const folds = Array.from(reader.querySelectorAll(".prose details:not([class]), .prose .wave-study, .prose pre"));
    if ((rules.length || folds.length) && !reader.matches("main.reader")) {
      for (const i of history.state?.folds || []) {
        const node = folds[i];
        if (node?.matches("pre")) node.classList.add("wrapped");
        else if (node) node.open = true;
      }
      for (const input of rules) {
        if (history.state?.rules?.[input.name] === input.value) input.checked = true;
      }
      reader.addEventListener("reader:remember", ({ detail }) => {
        detail.folds = folds.flatMap((node, i) => node.matches("[open], .wrapped") ? [i] : []);
        detail.rules = Object.fromEntries(rules.filter(input => input.checked)
          .map(input => [input.name, input.value]));
      }, { signal: life.signal });
    }
    reader.addEventListener("reader:remember", rememberBlock, { signal: life.signal });
    if (artwork) {
      const mounted = artwork.dataset.art && import(artwork.dataset.art).then(({ mount }) => {
        if (!life.signal.aborted) mount(reader, life.signal);
      }).catch(error => console.warn('Using static figure', error));
      settleFragment(reader, artwork, mounted, life.signal);
    } else if (history.state?.bookmark) settleFragment(reader, null, null, life.signal);
    const ferry = reader.querySelector("[data-ferry]");
    if (ferry && "IntersectionObserver" in window) {
      const watch = new IntersectionObserver(reports => { const entry = reports.at(-1);
        if (!entry.isIntersecting) return;
        watch.disconnect();
        import(ferry.dataset.ferry).then(({ mount }) => {
          if (!life.signal.aborted) mount(ferry, life.signal);
        }).catch(error => console.warn("Ferry unavailable", error));
      }, { rootMargin: "300px" });
      watch.observe(ferry.parentElement);
      life.signal.addEventListener("abort", () => watch.disconnect());
    }
    plotIterations(reader);
    const stopClip = setupClip(reader);
    const chapters = reader.querySelector(".chapters");
    for (const heading of reader.querySelectorAll(".prose h2, .prose h3")) {
      if (heading.closest(".botany, .anatomy") || !heading.id || !heading.textContent.trim()) continue;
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

    const animation = setupFigures(reader);
    const wraps = new Map();
    for (const pre of reader.querySelectorAll("pre")) {
      const tools = document.createElement("div");
      tools.className = "code-tools";
      // Some original exports put the language before an empty div and the code.
      const marker = pre.previousElementSibling;
      const label = marker?.previousSibling;
      if (!pre.dataset.language && marker?.matches("div:first-child:empty") &&
          label?.nodeType === Node.TEXT_NODE && label.data === "python") {
        tools.append(label);
      } else {
        tools.textContent = pre.dataset.language || "Code";
      }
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
      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.textContent = "Wrap";
      wrap.hidden = true;
      wrap.setAttribute("aria-pressed", String(pre.classList.contains("wrapped")));
      wrap.addEventListener("click", () => {
        const on = pre.classList.toggle("wrapped");
        wrap.setAttribute("aria-pressed", String(on));
        pre.scrollLeft = 0;
        setOverflow(pre, pre.scrollWidth > pre.clientWidth + 1);
      });
      wraps.set(pre, wrap);
      tools.append(wrap, button);
      pre.before(tools);
    }
    // Keyboard readers only need a tab stop when a line exceeds the page.
    // An equation inside an HTML frame uses the frame's single tab stop.
    const wideLines = reader.querySelectorAll(
      'pre, .scroll, .katex-display, math[display="block"]:not(.scroll > math, .katex-display > math)'
    );
    function setOverflow(line, overflow) {
      const wrap = wraps.get(line);
      if (wrap) wrap.hidden = !overflow && !line.classList.contains("wrapped");
      if (overflow) line.tabIndex = 0;
      else line.removeAttribute("tabindex");
    }
    function updateLines() {
      // Measure every block before showing any additional controls.
      const wide = Array.from(wideLines, line => line.scrollWidth > line.clientWidth + 1);
      wideLines.forEach((line, i) => setOverflow(line, wide[i]));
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
    // A note opens beside its marker: under a pointer, on focus, or at a tap.
    const marks = reader.querySelectorAll(".note-mark");
    let card = null, closing;
    function closeNote() { clearTimeout(closing); card?.remove(); card = null; }
    function openNote(mark) {
      clearTimeout(closing);
      if (card?.mark === mark) return;
      closeNote();
      const note = reader.querySelector(mark.hash), prose = mark.closest(".prose");
      if (!note || !prose) return;
      card = Object.assign(document.createElement("div"), { className: "note-card", innerHTML: note.innerHTML, mark });
      card.setAttribute("aria-hidden", "true");
      card.querySelector(".note-back")?.remove();
      for (const link of card.querySelectorAll("a")) link.tabIndex = -1;
      prose.append(card);
      const frame = prose.getBoundingClientRect(), box = mark.getBoundingClientRect(), gap = 8;
      const left = Math.max(0, Math.min(frame.width - card.offsetWidth, box.left + box.width / 2 - frame.left - card.offsetWidth / 2));
      const above = box.bottom + gap + card.offsetHeight > innerHeight - 12;
      card.style.left = left + "px";
      card.style.top = (above ? box.top - gap - card.offsetHeight : box.bottom + gap) - frame.top + "px";
      card.addEventListener("pointerenter", () => clearTimeout(closing));
      card.addEventListener("pointerleave", leaveNote);
    }
    function leaveNote() { clearTimeout(closing); closing = setTimeout(closeNote, 220); }
    for (const mark of marks) {
      mark.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") openNote(mark); }, { signal: life.signal });
      mark.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") leaveNote(); }, { signal: life.signal });
      mark.addEventListener("focus", () => { if (mark.matches(":focus-visible")) openNote(mark); }, { signal: life.signal });
      mark.addEventListener("blur", leaveNote, { signal: life.signal });
      // The first tap reads the note here. A second goes down to it.
      mark.addEventListener("click", e => { if (matchMedia("(hover: none)").matches && card?.mark !== mark) { e.preventDefault(); e.stopPropagation(); openNote(mark); } else closeNote(); }, { signal: life.signal });
    }
    if (marks.length) {
      document.addEventListener("pointerdown", e => { if (card && !card.contains(e.target) && !e.target.closest?.(".note-mark")) closeNote(); }, { signal: life.signal });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && card) { e.stopImmediatePropagation(); closeNote(); } }, { signal: life.signal, capture: true });
      addEventListener("resize", closeNote, { signal: life.signal });
    }
    // Large text may wrap the date or enlarge the row of section names.
    const heading = reader.querySelector(".running.top");
    const menu = reader.matches("#mind-reader") && document.querySelector(".writing-heading");
    const selectors = reader.querySelectorAll(".delta-comparison fieldset");
    function measure() {
      const style = menu && getComputedStyle(menu);
      const pin = style?.position === "sticky" ? Math.round(menu.getBoundingClientRect().height + parseFloat(style.top)) : 0;
      reader.style.setProperty("--pin", pin + "px");
      reader.style.setProperty("--running-height", heading.offsetHeight + "px");
      for (const row of selectors) row.parentElement.style.setProperty("--choices-height", row.offsetHeight + "px");
      reader.style.setProperty("--running", Math.max(62, heading.offsetHeight + 12) + "px");
      updateLines();
    }
    const observer = window.ResizeObserver && new ResizeObserver(() => requestAnimationFrame(() => { measure(); retrack(); }));
    observer?.observe(reader);
    if (menu) observer?.observe(menu);
    observer?.observe(heading);
    for (const row of selectors) observer?.observe(row);
    measure();
    // The cable car runs from the way back to the date as the page is read.
    const bar = reader.querySelector(".paper-edge"), car = reader.querySelector(".ride");
    let rail = null;
    function track() {
      if (car) car.hidden = false;
      const nav = heading.getBoundingClientRect(), from = heading.querySelector("a").getBoundingClientRect().right - nav.left + 12;
      const to = heading.querySelector("span").getBoundingClientRect().left - nav.left - 12, run = to - from - (car?.offsetWidth || 0);
      rail = { from, run: Math.max(0, run) };
      if (car) car.hidden = run < 24;
      bar.style.left = from + "px"; bar.style.right = nav.width - to + "px";
    }
    function retrack() { rail = null; progress(); }
    function progress() {
      if (!rail) track();
      const box = reader.getBoundingClientRect(), length = box.height - innerHeight + 120;
      const read = Math.min(1, Math.max(0, -box.top / Math.max(1, length)));
      bar.style.transform = "scaleX(" + read + ")";
      if (car) car.style.transform = "translateX(" + (rail.from + read * rail.run) + "px)";
    }
    addEventListener("scroll", progress, { passive: true });
    addEventListener("resize", retrack);
    progress();
    document.fonts?.ready.then(retrack);
    return () => {
      life.abort();
      stopClip?.();
      animation?.destroy();
      observer?.disconnect();
      removeEventListener("scroll", progress);
      removeEventListener("resize", retrack);
    };
  }

  // Only stand-alone visits from the map have this way back.
  function returnToMap(reader) {
    const back = reader.querySelector('.running.top [data-all-posts]');
    if (!back || !document.referrer) return;
    const map = new URL('mind/map/', back.href);
    const from = new URL(document.referrer);
    if (from.origin !== map.origin || from.pathname !== map.pathname) return;

    const slug = location.pathname.split('/').filter(Boolean).at(-1);
    const landing = document.getElementById(location.hash.slice(1));
    map.hash = slug + (landing?.matches('.prose :is(h2,h3,h4,h5,h6)') ? '/' + landing.id : '');
    back.textContent = '← Mind map';
    back.href = map.href;

    // Skip this article's own fragment jumps, never another page.
    const trail = window.navigation;
    if (!trail?.traverseTo || !trail.currentEntry) return;
    const prior = trail.entries().slice(0, trail.currentEntry.index).reverse()
      .find(entry => entry.url?.split('#')[0] !== location.href.split('#')[0]);
    if (!prior?.url || prior.url.split('#')[0] !== map.origin + map.pathname) return;
    // When several fragments are skipped Firefox can assign the final scroll
    // position to the first entry on Forward. Preserve both ends of that trip.
    const primary = e => !e.defaultPrevented && e.button === 0 &&
      !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
    const first = () => trail.currentEntry.index === prior.index + 1;
    function remember() {
      history.replaceState({ ...history.state, mapPlace: [scrollY, innerWidth] }, '');
    }
    function restore() {
      const { mapPlace, ...state } = history.state || {};
      if (!mapPlace) return;
      history.replaceState(state, '');
      const [top, width] = mapPlace;
      const key = trail.currentEntry.key;
      requestAnimationFrame(() => {
        if (key === trail.currentEntry.key && width === innerWidth && Math.abs(top - scrollY) > 1)
          window.scrollTo({ top, behavior: 'instant' });
      });
    }
    window.addEventListener('pageshow', restore);
    window.addEventListener('popstate', restore);
    reader.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (link && link.hash && link.hash !== location.hash && first() && primary(event)) remember();
    });
    back.addEventListener('click', event => {
      if (!primary(event) || !trail.entries().some(entry => entry.key === prior.key)) return;
      event.preventDefault();
      if (!first()) remember();
      trail.traverseTo(prior.key);
    });
  }

  const standalone = document.querySelector("main.reader");
  if (standalone) {
    returnToMap(standalone);
    return enhance(standalone);
  }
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
