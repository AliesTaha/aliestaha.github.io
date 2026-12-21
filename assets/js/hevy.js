/* Public Hevy summaries. API credentials stay in the private Mac updater. */
(() => {
  "use strict";
  const panel = document.querySelector("[data-lifting-url]");
  if (!panel) return;
  const body = panel.closest("#body-panel");
  const $ = selector => body.querySelector(selector);
  const strengthView = $("#strength");
  const progress = $("#strength-panel");
  const exerciseButtons = Array.from(strengthView.querySelectorAll("[data-strength-tab]"));
  const rangeButtons = strengthView.querySelectorAll("[data-strength-range]");
  const strengthChart = $("[data-strength-chart]");
  const status = $(".lifting-status");
  const DAY = 86400000;
  const LB_PER_KG = 1 / 0.45359237;
  const DAYS = { W: 7, M: 30 };
  const MIN_GAP_DAYS = 7;
  // A gap can span several notes. Match the most specific date first,
  // with a short version for the narrower readout on the strength chart.
  const GAP_NOTES = [
    ["2025-10-10", "2025-10-16", "Third-year midterms. I sacrificed the gym for grades.", "Third-year midterms"],
    ["2025-10-18", "2025-10-26", "Still midterm season."],
    ["2025-12-04", "2025-12-14", "Third-year finals at Waterloo. Grades over the gym, again :)", "Waterloo finals"],
    ["2025-12-16", "2025-12-22", "Still writing finals."],
    ["2025-12-31", "2026-01-07", "First move to SF. Got my place and gym sorted for my Baseten internship.", "Moving to SF"],
    ["2026-02-07", "2026-02-16", "complacency"],
    ["2026-03-26", "2026-04-07", "complacency"],
    ["2026-06-29", "2026-07-06", "Shipping my end-of-internship project.", "Shipping my project"],
    ["2026-07-30", "2026-08-08", "complacency"],
    ["2026-08-10", "2026-08-14", "Work travel for the Baseten offsite.", "Baseten offsite"],
    ["2026-09-01", "2026-09-01", "Egypt to Spain."],
    ["2026-08-16", "2026-09-01", "Back home in Egypt visiting family.", "Family in Egypt"],
    ["2026-09-01", "2026-09-06", "A trip to Spain."],
    ["2026-09-07", "2026-09-12", "Moved back to Waterloo and joined a gym.", "Moving to Waterloo"],
    ["2026-07-30", "2026-09-12", "I let this break go on way too long.", ""],
    ["2026-10-19", "2026-10-25", "Midterm season."],
    ["2026-11-24", "2026-12-17", "I sacrificed the gym for exams. Again.", "Final exams"]
  ].map(([start, end, text, short = text]) => ({ start, end, text, short }));
  const EXERCISES = exerciseButtons.map(button => button.dataset.strengthTab);
  const finite = value => typeof value === "number" && Number.isFinite(value) && value >= 0;
  const pounds = value => finite(value) ? value * LB_PER_KG : null;
  const stamp = date => Date.parse(`${date}T00:00:00Z`);
  const day = value => new Date(value).toISOString().slice(0, 10);
  const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(stamp(value)) && day(stamp(value)) === value;
  const dateLabel = (date, year = false) => new Date(stamp(date)).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
  const number = (value, digits = 0) => finite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: digits }) : "–";
  let publication = null;
  let rows = [];
  let gaps = [];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const compactLog = matchMedia("(max-width: 640px)");
  const noteButton = $(".body-intro button");
  noteButton.addEventListener("click", () => {
    const open = noteButton.getAttribute("aria-expanded") === "true";
    noteButton.setAttribute("aria-expanded", String(!open));
    noteButton.textContent = open ? "Why the gaps?" : "Hide note";
  });
  let inFlight = false;
  let refreshFailed = false;
  let strength = [];
  let strengthRange = "ALL";
  let exercise = EXERCISES[0];
  let strengthSelected = null;
  let strengthGeometry = null;
  let strengthWidth = 0;

  const gym = $("[data-gym]");
  const stations = Array.from(gym.querySelectorAll("[data-gym-station]"));
  const showAll = $("[data-lift-index]");
  const steps = Array.from(gym.querySelectorAll("[data-lift-step]"));
  const bestButton = $("[data-strength-best]");
  const canHover = matchMedia("(any-hover: hover)");
  const mouseHover = event => event.pointerType === "mouse" && canHover.matches;

  // Keep the printed plate until both motion layers are painted. A station
  // owns the floor for one repetition, including its move into detail.
  const motionBase = new URL(document.currentScript.src);
  const quiet = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const root = document.documentElement;
  const movingLifts = new Set(EXERCISES);
  const canPlay = () => viewport && !quiet.matches && !root.hasAttribute("data-still") &&
    !document.hidden && !body.hidden && !strengthView.hidden;
  let rep;
  const viewport = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting && entry.target === rep?.station) finishRep();
    }
  });
  function finishRep() {
    if (!rep) return;
    clearTimeout(rep.timer);
    cancelAnimationFrame(rep.frame);
    rep.resize?.disconnect();
    viewport.unobserve(rep.station);
    rep.station.removeAttribute("data-rep");
    rep.layers?.forEach(layer => layer.remove());
    rep = null;
  }
  function startRep(button, reason) {
    const key = button.dataset.strengthTab;
    const station = button.querySelector("[data-gym-station]");
    if (rep?.station === station && (rep.layers || reason !== "select")) return;
    finishRep();
    if (!canPlay() || !movingLifts.has(key)) return;
    const job = rep = {station, reason};
    const img = station.querySelector("img");
    const picture = img.parentElement;
    job.timer = setTimeout(async () => {
      try {
        const source = new URL("reps/" + key + ".js" + motionBase.search, motionBase);
        const [pose] = await Promise.all([import(source.href), img.decode()]);
        if (rep !== job) return;
        if (!canPlay() || !station.offsetWidth) return finishRep();
        const night = root.dataset.tone === "night";
        if (night !== img.currentSrc.includes("/midnight/")) return finishRep();
        const stock = img.currentSrc;
        const paper = getComputedStyle(station).getPropertyValue("--paper");
        const resolution = () => {
          // Keep the source’s 2:1 reduction exact as the drawing approaches half size.
          const pixels = Math.ceil(picture.clientWidth * devicePixelRatio);
          const half = img.naturalWidth / 2;
          return Math.min(1448, Math.max(360, pixels, pixels > half / 2 ? half : 0));
        };
        let size = resolution(), requested = size;
        // Opening the detail view can enlarge a rep already under way.
        // Queue the new size and clear both buffers only on a drawing frame.
        if (window.ResizeObserver) {
          job.resize = new ResizeObserver(() => { requested = resolution(); });
          job.resize.observe(picture);
        }
        const layers = job.layers = ["ground","ink"].map(name => {
          const layer = document.createElement("canvas");
          layer.className = "rep-" + name;
          layer.width = layer.height = size;
          return layer;
        });
        const [base, pen] = layers.map(layer => layer.getContext("2d"));
        const duration = pose.duration || 2950;
        let start, due = 0;
        const stroke = (ctx, paint) => {
          ctx.clearRect(0,0,size,size);
          ctx.save();
          ctx.scale(size/724,size/724);
          ctx.lineCap = ctx.lineJoin = "round";
          ctx.fillStyle = paper;
          paint(ctx);
          ctx.restore();
        };
        function frame(now) {
          if (job !== rep) return;
          start ??= now;
          const u = (now-start)/duration;
          if (u >= 1 || !canPlay() || img.currentSrc !== stock) return finishRep();
          if (now >= due) {
            due = now + 30;
            const down = pose.turn || .54;
            const phase = Math.min(1,u < down ? u/down : (1-u)/(1-down));
            const t = (1-Math.cos(Math.PI*phase))/2;
            try {
              if (requested > size) {
                size = requested;
                for (const layer of layers) layer.width = layer.height = size;
              }
              stroke(base, ctx => pose.ground(ctx,night,t));
              stroke(pen, ctx => {
                pose.draw(ctx,img,night,t);
                // Settle into the exact original engraving at both ends.
                const blend = Math.min(1, Math.min(u,1-u)*duration/135);
                if (blend < 1) {
                  ctx.globalCompositeOperation = "destination-in";
                  ctx.globalAlpha = blend;
                  ctx.fillRect(0,0,724,724);
                  ctx.globalCompositeOperation = "lighter";
                  ctx.globalAlpha = 1-blend;
                  ctx.drawImage(img,0,0,724,724);
                }
              });
              if (!station.hasAttribute("data-rep")) {
                picture.append(...layers);
                station.setAttribute("data-rep", "");
                viewport.observe(station);
              }
            } catch { return finishRep(); }
          }
          job.frame = requestAnimationFrame(frame);
        }
        job.frame = requestAnimationFrame(frame);
      } catch { if (rep === job) finishRep(); }
    }, reason === "select" ? 385 : 210);
  }
  for (const button of exerciseButtons) {
    // A lighting transition can put the button under a motionless pointer.
    let moved = false;
    button.addEventListener("pointermove", e => {
      if (moved || !mouseHover(e)) return;
      moved = true;
      startRep(button,"hover");
    });
    button.addEventListener("pointerleave", () => {
      moved = false;
      if (rep?.reason === "hover" && button.contains(rep.station) && !rep.layers) finishRep();
    });
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible") && progress.hidden) startRep(button,"key");
    });
    button.addEventListener("blur", () => {
      if (progress.hidden && rep?.reason === "key" && button.contains(rep.station)) finishRep();
    });
  }
  for (const event of ["visibilitychange","site:lighting","site:sectionchange"]) {
    document.addEventListener(event, finishRep);
  }
  window.addEventListener("pagehide", finishRep);
  quiet.addEventListener("change", finishRep);
  const halt = new MutationObserver(finishRep);
  halt.observe(root, {attributes:true,attributeFilter:["data-still","data-tone"]});
  halt.observe(strengthView, {attributes:true,attributeFilter:["hidden"]});
  const adjacent = step => (EXERCISES.indexOf(exercise) + step + EXERCISES.length) % EXERCISES.length;
  const liftLabel = button => button.querySelector(".lift-label").textContent;

  // Keyboard jumps can span all three rows. Keep the label and arch
  // together, clear of both sticky headers, without moving a visible lift.
  function revealLift(button, returning = false) {
    if (!progress.hidden || !button.matches(":focus-visible") && !(returning && compactLog.matches)) return;
    const toolbar = $(".body-toolbar");
    const style = getComputedStyle(toolbar);
    const inset = style.position === "sticky" ? parseFloat(style.top) + toolbar.offsetHeight + 4 : 4;
    const rect = button.getBoundingClientRect();
    if (rect.top < inset || rect.bottom > innerHeight - 4) {
      const delta = Math.min(rect.top - inset, Math.max(0, rect.bottom - innerHeight + 4));
      window.scrollBy({ top: Math.round(delta), behavior: "instant" });
    }
  }

  function closeLift() {
    // Return focus while the detail is still open so Escape never starts a new rep.
    const button = exerciseButtons[EXERCISES.indexOf(exercise)];
    button.focus({ preventScroll: true });
    chooseExercise(exercise, false);
  }

  showAll.addEventListener("click", closeLift);
  steps.forEach(button => button.addEventListener("click", () => {
    chooseExercise(EXERCISES[adjacent(Number(button.dataset.liftStep))], true);
  }));

  // Only the single-lift view accepts a horizontal swipe. A vertical pan
  // stays with the browser, and the gallery always has ten real buttons.
  let startTouch = null;
  gym.addEventListener("touchstart", event => {
    startTouch = !progress.hidden && event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  gym.addEventListener("touchend", event => {
    if (!startTouch || progress.hidden) return;
    const dx = event.changedTouches[0].clientX - startTouch.clientX;
    const dy = event.changedTouches[0].clientY - startTouch.clientY;
    startTouch = null;
    if (Math.abs(dx) < 42 || Math.abs(dy) > Math.abs(dx)) return;
    event.preventDefault();
    chooseExercise(EXERCISES[adjacent(-Math.sign(dx))], true);
  }, { passive: false });
  gym.addEventListener("touchcancel", () => { startTouch = null; }, { passive: true });

  function shadeGaps(svg, period, x, pad, height, width) {
    const dayWidth = (width - pad.left - pad.right) / ((stamp(period.end) - stamp(period.start)) / DAY || 1);
    const defs = svgElement("defs");
    const hatch = svgElement("pattern", {
      id: "gap-hatch", patternUnits: "userSpaceOnUse", width: 6, height: 6
    });
    hatch.append(svgElement("path", { d: "M-1 1 1 -1 M0 6 6 0 M5 7 7 5" }));
    defs.append(hatch);
    svg.append(defs);
    for (const gap of gaps) {
      if (gap.end < period.start || gap.start > period.end) continue;
      const left = Math.max(pad.left, x(gap.start) - dayWidth / 2);
      const right = Math.min(width - pad.right, x(gap.end) + dayWidth / 2);
      svg.append(svgElement("rect", {
        class: "lifting-gap", x: left, width: right - left,
        y: pad.top, height: height - pad.top - pad.bottom
      }));
      if (right - left > 32 && gap.start >= period.start && gap.end <= period.end) {
        svg.append(svgElement("text", {
          class: "lifting-gap-label", x: (left + right) / 2, y: pad.top + 13, "text-anchor": "middle"
        }, gap.count + (right - left > 45 ? " days" : "d")));
      }
    }
  }

  function drawStrengthAxes(svg, window, x, y, low, high, pad, width, height) {
    const bottom = height - pad.bottom;
    for (const value of [low, (low + high) / 2, high]) {
      svg.append(svgElement("line", { class: "lifting-axis", x1: pad.left, x2: width - pad.right, y1: y(value), y2: y(value) }));
      svg.append(svgElement("text", { class: "lifting-axis-label", x: 0, y: y(value) + 3 }, number(value, 1)));
    }
    const start = stamp(window.start);
    const end = stamp(window.end);
    const duration = (end - start) / DAY;
    const monthTicks = duration > 100;
    const stride = Math.ceil((monthTicks ? duration / 30 : duration) / Math.max(1, Math.floor((width - pad.left) / 55)));
    const tick = new Date(start);
    if (monthTicks) {
      tick.setUTCDate(1);
      if (tick < start) tick.setUTCMonth(tick.getUTCMonth() + 1);
    }
    do {
      const date = day(tick);
      const label = monthTicks ? tick.toLocaleString("en-US", { timeZone: "UTC", month: "short" }) : dateLabel(date);
      const position = Math.min(x(date), width - 21);
      svg.append(svgElement("text", { class: "lifting-axis-label", x: position, y: bottom + 19, "text-anchor": "middle" }, label));
      if (monthTicks) tick.setUTCMonth(tick.getUTCMonth() + stride);
      else tick.setUTCDate(tick.getUTCDate() + Math.max(1, stride));
    } while (tick <= end);
  }

  // Only explicit rest days count. An unknown date must split the log.
  function buildCalendar(history) {
    if (!history.length) return { days: [], gaps: [] };
    const start = stamp(history[0].date);
    const end = stamp(history.at(-1).date);
    if ((end - start) / DAY >= 12000) throw new Error("Invalid log span");
    const byDate = new Map(history.map(row => [row.date, row]));
    const days = [];
    for (let t = start; t <= end; t += DAY) {
      const date = day(t);
      days.push(byDate.get(date) || { date, sessions: null, minutes: null });
    }

    const gaps = [];
    for (let i = 0; i < days.length; i++) {
      if (days[i].sessions !== 0) continue;
      const first = i;
      while (days[i + 1]?.sessions === 0) i++;
      const count = i - first + 1;
      if (count < MIN_GAP_DAYS) continue;
      const start = days[first].date;
      const end = days[i].date;
      const gap = { start, end, count };
      gaps.push(gap);
      // Clip notes to the actual break if a workout is added retroactively.
      const notes = GAP_NOTES.filter(note => note.start <= end && note.end >= start)
        .map(note => ({ ...note, start: note.start < start ? start : note.start, end: note.end > end ? end : note.end }));
      for (let j = first; j <= i; j++) {
        const row = days[j];
        row.gap = gap;
        row.note = notes.find(note => note.start <= row.date && row.date <= note.end);
      }
    }
    return { days, gaps };
  }

  function dateSpan(start, end) {
    if (start === end) return dateLabel(end, true);
    return dateLabel(start, start.slice(0, 4) !== end.slice(0, 4)) + " – " + dateLabel(end, true);
  }

  function noteDates({ start, end }) {
    if (start === end) return dateLabel(start, true);
    if (start.slice(0, 7) !== end.slice(0, 7)) return dateSpan(start, end);
    return dateLabel(start) + "–" + Number(end.slice(-2)) + ", " + end.slice(0, 4);
  }

  function part(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  const scroller = $("[data-history-scroll]");
  const calendar = $("[data-calendar]");
  const periods = $("[data-log-periods]");
  const years = $("[data-log-years]");
  let logPeriod = "past";
  let cells = [];
  let selectedDay = null;
  let logRenderedFor;

  const earlier = $('[data-week-step="-1"]');
  const later = $('[data-week-step="1"]');

  // Join the lift series to real Hevy dates. Calendar estimates have no
  // exercise history, even when the estimated routine says "trained".
  const web = $("[data-lift-web]");
  let bundles = [];
  let hoveredLift = null;
  let webFrame = 0;

  function buildWeb() {
    const dates = new Map();
    calendarDays.forEach((row, i) => {
      if (!row.estimated && row.sessions > 0) dates.set(row.date, cells[i]);
    });
    bundles = strength.map(({ key, series }) => {
      const index = EXERCISES.indexOf(key);
      // Phones highlight the calendar cells directly. Keep the date lookup
      // there without creating hundreds of invisible connecting paths.
      const group = compactLog.matches ? null : svgElement("g", { "data-lift": key });
      const links = new Map();
      for (const { date } of series) {
        const cell = dates.get(date);
        if (!cell) continue;
        const path = group && svgElement("path", { "data-date": date });
        links.set(date, { cell, path });
        group?.append(path);
      }
      const pin = group && svgElement("circle", { r: 2.6 });
      const stem = group && svgElement("path", { class: "lift-stem" });
      group?.append(stem, pin);
      return { key, group, links, pin, stem, station: stations[index], button: exerciseButtons[index] };
    });
    web.replaceChildren(...bundles.map(bundle => bundle.group).filter(Boolean));
    queueWeb();
  }

  function queueWeb() {
    if (!webFrame && !body.hidden && !strengthView.hidden && web.childElementCount) webFrame = requestAnimationFrame(drawWeb);
  }

  // Start at the crown of each window and take the last few pixels up
  // the gutter beside the day. Keep both ends inside their scrolling views.
  function drawWeb() {
    webFrame = 0;
    if (body.hidden || !web.childElementCount || !web.clientWidth) return;
    const box = web.getBoundingClientRect();
    const grid = $(".log-columns").getBoundingClientRect();
    const axis = $(".weekday-labels").getBoundingClientRect();
    const scene = gym.getBoundingClientRect();
    const bottom = grid.bottom - box.top;
    const top = scene.top - box.top;
    const draw = [];
    for (const { station, button, links, group, pin, stem } of bundles) {
      const slot = button.getBoundingClientRect();
      // Anchor to the resting arch, independent of hover or entry transforms.
      const x = slot.left + slot.width / 2 - box.left;
      const y = slot.top + station.offsetTop + station.offsetHeight / 30 - box.top;
      const visible = slot.width > 0 && x > 0 && x < box.width;
      // Bundle lower rows into one fine line between windows before fanning
      // out to the log. This keeps the upper illustrations unobscured.
      const lower = slot.top > scene.top + 1;
      const jointX = lower ? x + (x > box.width / 2 ? 1 : -1) * slot.width * .47 : x;
      const jointY = lower ? top : y;
      const lines = [];
      if (visible) {
        for (const { cell, path } of links.values()) {
          const square = cell.getBoundingClientRect();
          const cx = square.left + square.width / 2;
          if (cx < axis.right || cx > box.right) {
            if (path.hasAttribute("d")) lines.push([path, null]);
            continue;
          }
          const end = cx - box.left;
          const cy = grid.top - box.top + cell.offsetTop + square.height / 2;
          const side = end + Math.sign(jointX - end) * square.width / 2;
          const depth = (bottom - cy) / grid.height;
          const d = `M${jointX},${jointY} C${jointX + (side - jointX) * .22},${jointY - 40 - depth * 34} ${side},${bottom + 56 - depth * 24} ${side},${bottom} V${cy} H${end}`;
          lines.push([path, d]);
        }
      }
      const trunk = lower ? `M${x},${y} C${x},${y-24} ${jointX},${y-5} ${jointX},${y-60} V${jointY}` : "";
      draw.push({ group, pin, stem, trunk, x, y, lines, visible });
    }
    web.style.height = (top + scene.height) + "px";
    for (const { group, pin, stem, trunk, x, y, lines, visible } of draw) {
      group.style.display = visible && lines.some(([, d]) => d) ? "" : "none";
      if (!visible) continue;
      stem.setAttribute("d", trunk);
      pin.setAttribute("cx", x);
      pin.setAttribute("cy", y);
      for (const [path, d] of lines) {
        if (d) path.setAttribute("d", d);
        else path.removeAttribute("d");
      }
    }
  }

  function traceLifts() {
    const date = calendarDays[selectedDay]?.date;
    const focused = gym.querySelector("[data-strength-tab]:focus-visible")?.dataset.strengthTab;
    const lift = date || strengthView.hidden ? null : hoveredLift || focused || (!progress.hidden && exercise);
    const target = date || (lift === exercise && strengthSelected);
    web.classList.toggle("tracing", Boolean(lift || target));
    web.classList.toggle("one-day", Boolean(target));
    for (const cell of calendar.querySelectorAll(".linked")) cell.classList.remove("linked");
    for (const { key, group, button, station, links } of bundles) {
      const active = (!lift || lift === key) && (target ? links.has(target) : !!lift);
      group?.classList.toggle("linked", active);
      station.classList.toggle("linked", active);
      button.classList.toggle("linked", active);
      group?.querySelector(".linked")?.classList.remove("linked");
      if (!active) continue;
      if (target) {
        const { path, cell } = links.get(target);
        path?.classList.add("linked");
        cell.classList.add("linked");
      } else {
        for (const { cell } of links.values()) cell.classList.add("linked");
      }
    }
  }

  gym.addEventListener("pointerover", event => {
    if (!mouseHover(event)) return;
    const next = event.target.closest("[data-gym-station]")?.dataset.gymStation ||
      event.target.closest("[data-strength-tab]")?.dataset.strengthTab;
    if (next === hoveredLift) return;
    hoveredLift = next;
    traceLifts();
  });
  gym.addEventListener("pointerleave", () => { hoveredLift = null; traceLifts(); });
  gym.addEventListener("focusin", traceLifts);
  gym.addEventListener("focusout", traceLifts);

  function updateCalendarNav() {
    if (body.hidden || !scroller.clientWidth) return;
    queueWeb();
    const overflow = scroller.scrollWidth - scroller.clientWidth;
    earlier.hidden = later.hidden = overflow <= 1;
    earlier.disabled = scroller.scrollLeft <= 1;
    later.disabled = scroller.scrollLeft >= overflow - 1;
    if (selectedDay !== null) {
      const rect = cells[selectedDay].getBoundingClientRect();
      const view = scroller.getBoundingClientRect();
      if (rect.right <= view.left + 34 || rect.left >= view.right) inspectLog(null);
      else positionPreview();
    }
  }

  scroller.addEventListener("scroll", updateCalendarNav, { passive: true });
  for (const button of [earlier, later]) {
    button.addEventListener("click", () => {
      inspectLog(null);
      scroller.scrollBy({
        left: (scroller.clientWidth - 34) * Number(button.dataset.weekStep),
        behavior: reducedMotion.matches ? "instant" : "smooth"
      });
    });
  }

  // Use the same publication dates and destinations as the two writing timelines.
  const postsByDate = new Map();
  document.querySelectorAll("#post-list .post-row").forEach(post => {
    const date = post.querySelector("time").dateTime;
    const link = post.querySelector("h3 a");
    const section = post.dataset.category === "personal" ? "Soul" : "Mind";
    if (!postsByDate.has(date)) postsByDate.set(date, []);
    postsByDate.get(date).push({ section, link });
  });

  const firstPost = [...postsByDate.keys()].filter(validDate).sort()[0];
  const preview = $("#post-preview");
  const footnote = $(".gap-footnote");
  const dayStatus = $("[data-day-status]");
  const navigation = document.querySelector(".writing-heading");
  let calendarDays = [];
  let activeNote;

  const gapDay = row => (stamp(row.date) - stamp(row.gap.start)) / DAY + 1;

  function showFootnote(row) {
    const note = row?.note ?? row?.gap;
    if (note) $("[data-gap-progress]").textContent = "Day " + gapDay(row) + " of " + row.gap.count;
    if (note === activeNote) return;
    activeNote = note;
    footnote.hidden = !note;
    dayStatus.classList.toggle("health-visually-hidden", !!note);
    for (const cell of calendar.querySelectorAll(".in-gap")) cell.classList.remove("in-gap");
    if (!note) return;
    $("[data-note-dates]").textContent = noteDates(note);
    $("[data-gap-note]").textContent = note.text || "";
    const first = Math.max(0, (stamp(note.start) - stamp(calendarDays[0].date)) / DAY);
    const last = Math.min(cells.length - 1, (stamp(note.end) - stamp(calendarDays[0].date)) / DAY);
    for (let i = first; i <= last; i++) cells[i].classList.add("in-gap");
  }

  function gapContext(index) {
    const row = calendarDays[index];
    if (row.estimated) return row.sessions ? "Estimated training day" : "Estimated rest day";
    if (row.gap) return "Day " + gapDay(row) + " of a " + row.gap.count + "-day gap";
    const position = (stamp(row.date) - stamp(rows[0].date)) / DAY;
    for (let distance = 1; distance <= 7; distance++) {
      const before = rows[position + distance]?.gap;
      const after = rows[position - distance]?.gap;
      if (before || after) {
        return distance + (distance === 1 ? " day " : " days ") +
          (before ? "before" : "after") + " a " + (before || after).count + "-day gap";
      }
    }
    return "";
  }

  function postCell(index, posts) {
    // A single publication has a real link, including native keyboard and
    // open-in-new-tab behavior. Shared dates offer a choice of titles.
    const cell = posts.length === 1 ? posts[0].link.cloneNode(false) : part("button", "");
    if (posts.length > 1) {
      cell.type = "button";
      cell.setAttribute("aria-controls", preview.id);
      cell.setAttribute("aria-expanded", "false");
    }
    cell.className = "log-day published";
    cell.setAttribute("aria-label", [
      dateLabel(calendarDays[index].date, true),
      ...posts.map(post => post.section + " · " + post.link.textContent),
      gapContext(index),
      calendarDays[index].note?.text
    ].filter(Boolean).join(". "));
    return cell;
  }

  // Only publication links float above the calendar. Leave the footnote clear.
  function positionPreview() {
    if (preview.hidden || body.hidden || selectedDay === null) return;
    const box = preview.parentElement.getBoundingClientRect();
    const cell = cells[selectedDay].getBoundingClientRect();
    const grid = calendar.getBoundingClientRect();
    const center = cell.left + cell.width / 2 - box.left;
    if (center < 34 || center > box.width) return inspectLog(null);
    const left = Math.max(-8, Math.min(center - preview.offsetWidth / 2, box.width - preview.offsetWidth + 8));
    const space = preview.offsetHeight + 16;
    const lowerRows = cell.top > grid.top + calendar.clientHeight * .6;
    const navBottom = Math.max(0, navigation.getBoundingClientRect().bottom);
    const bottom = footnote.hidden ? cell.bottom : box.bottom;
    const above = cell.top - navBottom;
    const room = window.innerHeight - bottom;
    const below = above < space ? room > above : footnote.hidden && lowerRows && room > space;
    preview.classList.toggle("below", below);
    preview.style.left = left + "px";
    preview.style.top = (below ? bottom + 9 : cell.top - preview.offsetHeight - 9) - box.top + "px";
    preview.style.setProperty("--pin", center - left + "px");
  }

  function previewDay(index) {
    const row = calendarDays[index];
    const date = row?.date;
    const posts = postsByDate.get(date);
    preview.hidden = !posts;
    if (!posts) return;
    const sections = new Set(posts.map(post => post.section));
    $("[data-post-date]").textContent = [...sections].join(" & ") + " · " + dateLabel(date, true);
    $("[data-post-links]").replaceChildren(...posts.map(post => {
      // Leave the margin sketches on the journal page.
      const link = post.link.cloneNode(false);
      link.textContent = post.link.textContent.trim();
      if (posts.length === 1) link.tabIndex = -1;
      return link;
    }));
    $("[data-post-context]").textContent = row.note ? "" : gapContext(index);
    if (posts.length > 1) cells[index].setAttribute("aria-expanded", "true");
    positionPreview();
  }

  // Touch has no hover. The first tap reveals a larger title link and a
  // second tap on the same circle follows the original link.
  let previewTap = null;
  let touchStart = null;
  calendar.addEventListener("pointerdown", event => {
    const post = event.target.closest("a.published");
    previewTap = event.pointerType === "touch" && post !== cells[selectedDay] ? post : null;
    if (compactLog.matches && event.pointerType === "touch" && event.isPrimary) touchStart = event.clientX;
  });
  // A finger can cover several small squares. Slide across a row to fine
  // tune the date. Vertical gestures still scroll the page normally.
  calendar.addEventListener("pointermove", event => {
    if (touchStart === null || event.pointerType !== "touch" || !event.isPrimary) return;
    if (!calendar.hasPointerCapture(event.pointerId)) {
      if (Math.abs(event.clientX - touchStart) < 6) return;
      calendar.setPointerCapture(event.pointerId);
    }
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest(".log-day");
    if (cell && Number(cell.dataset.index) !== selectedDay) inspectLog(Number(cell.dataset.index));
  });
  for (const type of ["pointerup", "pointercancel"]) {
    calendar.addEventListener(type, () => { touchStart = null; });
  }
  calendar.addEventListener("click", event => {
    const post = event.target.closest(".published");
    if (post && post === previewTap && event.detail) event.preventDefault();
    previewTap = null;
  });
  // WebKit can blur a preview link before dispatching its click. Dismiss
  // only when a tap or keyboard focus actually lands outside the log.
  for (const type of ["pointerdown", "focusin"]) {
    document.addEventListener(type, event => {
      if (selectedDay !== null && !preview.contains(event.target) && !calendar.contains(event.target)) inspectLog(null);
    }, { passive: true });
  }
  // Scrolling a focused date under a stationary cursor can send WebKit
  // a mouse leave. Keep the preview available for the keyboard.
  function previewFocused() {
    return document.activeElement === cells[selectedDay] || preview.contains(document.activeElement);
  }

  // Crossing a neighboring square on the way to the title must not replace it.
  let pendingDay;
  function delayDay(index) {
    clearTimeout(pendingDay);
    pendingDay = setTimeout(() => inspectLog(index), 125);
  }
  preview.addEventListener("pointerenter", () => clearTimeout(pendingDay));
  preview.addEventListener("pointerleave", event => {
    if (previewFocused()) return;
    if (event.pointerType === "mouse" && !calendar.contains(event.relatedTarget)) delayDay(null);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || selectedDay === null) return;
    if (preview.contains(event.target)) cells[selectedDay]?.focus({ preventScroll: true });
    inspectLog(null);
  });

  function choosePeriod(period) {
    if (!rows.length || !period || logPeriod === period) return;
    logPeriod = period;
    logRenderedFor = null;
    renderLog();
  }

  periods.addEventListener("click", event => choosePeriod(event.target.closest("[data-log-period]")?.dataset.logPeriod));
  years.addEventListener("change", event => choosePeriod(event.target.value));

  function renderPeriods(startYear, endYear) {
    // Keep the control on one line as more years accumulate.
    const span = startYear + "-" + endYear;
    if (years.dataset.span !== span) {
      years.dataset.span = span;
      years.replaceChildren();
      let older;
      if (endYear - startYear > 2) {
        older = part("select", "");
        older.setAttribute("aria-label", "Earlier training years");
        const prompt = new Option("Earlier", "");
        prompt.disabled = true;
        older.add(prompt);
        years.append(older);
      }
      for (let year = startYear; year <= endYear; year++) {
        if (older && year < endYear - 1) {
          older.add(new Option(year, year));
        } else {
          const button = part("button", "", year);
          button.type = "button";
          button.dataset.logPeriod = year;
          years.append(button);
        }
      }
    }
    const selectedYear = Number(logPeriod);
    if (Number.isInteger(selectedYear) && (selectedYear < startYear || selectedYear > endYear)) logPeriod = "past";
    for (const button of periods.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.logPeriod === logPeriod));
    }
    const older = years.querySelector("select");
    if (older) older.value = selectedYear < endYear - 1 ? logPeriod : "";
  }

  function logRange(first, last) {
    if (logPeriod === "all") return [first, last];
    if (logPeriod !== "past") return [logPeriod + "-01-01", logPeriod + "-12-31"];
    // Count back twelve months from the last published day, including leap days.
    const anniversary = (Number(last.slice(0, 4)) - 1) + last.slice(4).replace("-02-29", "-02-28");
    const start = day(stamp(anniversary) + DAY);
    return [start < first ? first : start, last];
  }

  function renderLogTotals() {
    const known = calendarDays.filter(row => !row.estimated && row.sessions !== null);
    const visits = known.filter(row => row.sessions > 0).length;
    $("[data-log-summary]").replaceChildren(part("strong", "", number(visits)), visits === 1 ? " day" : " days");
    const average = $("[data-log-average]");
    // Don't project a single January workout as seven days a week.
    average.hidden = known.length < 7;
    if (average.hidden) return;

    // Count each gym date once. Days off and partial weeks belong in the denominator.
    const rate = (7 * visits / known.length).toFixed(1);
    average.replaceChildren(part("strong", "", rate), rate === "1.0" ? " day/week" : " days/week");
    average.title = visits + " of " + known.length + " days · " + dateSpan(known[0].date, known.at(-1).date);
  }

  function layoutCalendar() {
    if (body.hidden || !calendar.clientWidth) return;
    calendar.querySelectorAll(".log-columns").forEach(layoutStrip);
    updateCalendarNav();
  }

  function layoutStrip(grid) {
    const width = grid.clientWidth;
    const breaks = grid.querySelectorAll(".year-start:not(:first-child)").length;
    const gutter = Math.min(16, width / (8 * (breaks + 1)));
    const step = (width - gutter * breaks) / grid.childElementCount;
    grid.style.setProperty("--year-gutter", gutter + "px");
    grid.style.setProperty("--marker-size", Math.max(2, Math.min(8, step - 1.5)) + "px");

    // Year labels get first choice of space, even in a narrow All view.
    const occupied = [];
    const stride = step >= 7 ? 1 : step >= 3 ? 3 : 6;
    const labels = [...grid.querySelectorAll(".month-label")].map(label => ({
      label, anchor: label.parentElement.offsetLeft
    }));
    const yearLabels = labels.filter(({ label }) => label.classList.contains("year-label"));
    let right = width;
    for (const { label, anchor } of yearLabels.reverse()) {
      // Reserve room for the first year, which may have only a few days.
      const left = anchor ? 28 : 0;
      const full = right - Math.max(left, anchor) >= 50 && step >= 8;
      const size = full ? 46 : 24;
      const x = Math.max(left, Math.min(anchor, width - size));
      label.hidden = x + size > right;
      if (label.hidden) continue;
      label.dataset.prefix = full ? label.dataset.name + " " : "";
      label.style.left = (x - anchor) + "px";
      occupied.push([x, x + size]);
      right = x - 4;
    }
    for (const { label, anchor } of labels) {
      if (label.classList.contains("year-label")) continue;
      const x = Math.min(anchor, width - 22);
      label.hidden = Number(label.dataset.month) % stride !== 0 ||
        occupied.some(([a, b]) => x < b + 4 && x + 26 > a);
      if (!label.hidden) {
        label.style.left = (x - anchor) + "px";
        occupied.push([x, x + 22]);
      }
    }
  }

  compactLog.addEventListener("change", () => {
    logRenderedFor = null;
    if (rows.length) renderLog();
  });

  function renderLog() {
    if (body.hidden) return;
    if (logRenderedFor === rows) return layoutCalendar();
    stations.forEach(station => { station.querySelector("img").loading = "eager"; });
    const atEnd = !logRenderedFor || scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2;
    inspectLog(null);

    // Only the calendar includes estimated dates before the first recorded pair.
    const extra = firstPost && firstPost < rows[0].date
      ? (stamp(rows[0].date) - stamp(firstPost)) / DAY : 0;
    const estimates = Array.from({ length: extra }, (_, i) => ({
      date: day(stamp(firstPost) + i * DAY), estimated: true,
      sessions: (extra - i) % 3 === 1 ? 0 : 1
    }));
    const history = estimates.concat(rows);
    renderPeriods(Number(history[0].date.slice(0, 4)), Number(history.at(-1).date.slice(0, 4)));
    const [start, end] = logRange(history[0].date, history.at(-1).date);
    calendarDays = history.filter(row => row.date >= start && row.date <= end);
    renderLogTotals();

    const labels = part("div", "weekday-labels log-axis");
    ["Sun", "", "Tue", "", "Thu", "", "Sat"].forEach(label => labels.append(part("span", "", label)));
    const grid = part("div", "log-columns");
    const multiYear = start.slice(0, 4) !== end.slice(0, 4);
    const firstDay = stamp(calendarDays[0].date);
    const lastDay = stamp(end);
    let column;
    cells = [];
    for (let t = stamp(start); t <= lastDay; t += DAY) {
      const date = day(t);
      const weekday = new Date(t).getUTCDay();
      const january = date.endsWith("-01-01");
      // Split even a partial week at New Year's Day, preserving weekday alignment.
      if (!column || weekday === 0 || january) {
        column = part("div", "week-column");
        if (january && date !== start) column.classList.add("year-start");
        grid.append(column);
      }
      if (date === start || date.endsWith("-01")) {
        const name = new Date(t).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
        const year = multiYear && (date === start || january);
        const label = part("span", year ? "month-label year-label" : "month-label", year ? date.slice(0, 4) : name);
        label.dataset.name = name;
        label.dataset.month = new Date(t).getUTCMonth();
        column.append(label);
      }

      const index = (t - firstDay) / DAY;
      const row = calendarDays[index];
      // A partial year keeps its full scale without treating future dates as skipped.
      if (!row) {
        const placeholder = part("span", "log-placeholder");
        placeholder.setAttribute("aria-hidden", "true");
        placeholder.style.gridRow = 1 + weekday;
        column.append(placeholder);
        continue;
      }
      const posts = postsByDate.get(date);
      const cell = posts ? postCell(index, posts) : part("div", "log-day");
      // Give every date a tap target so mobile browsers don't redirect
      // a press on a rest day to a nearby publication link.
      cell.addEventListener("click", inspectTarget);
      cell.dataset.index = index;
      cell.dataset.date = date;
      cell.style.gridRow = 1 + weekday;
      if (row.estimated) cell.classList.add("estimated");
      if (row.sessions === null) cell.classList.add("unknown");
      else if (row.sessions) cell.classList.add("trained");
      else if (row.gap) cell.dataset.gap = row.gap.start;
      column.append(cell);
      cells.push(cell);
    }
    scroller.style.setProperty("--week-count", grid.childElementCount);
    calendar.classList.toggle("all-time", logPeriod === "all");
    calendar.replaceChildren(labels, grid);
    // Fold at the month closest to the middle, never through a week.
    // Move the columns so dates, publication links and notes stay intact.
    if (compactLog.matches && grid.childElementCount > 26) {
      const columns = [...grid.children];
      const middle = Math.ceil(columns.length / 2);
      const split = columns.reduce((best, week, i) =>
        week.querySelector(".month-label") && Math.abs(i - middle) < Math.abs(best - middle) ? i : best, 0);
      const rest = part("div", "log-columns");
      rest.append(...columns.slice(split || middle));
      calendar.append(labels.cloneNode(true), rest);
    }
    logRenderedFor = rows;
    buildWeb();
    traceLifts();
    if (atEnd) scroller.scrollLeft = 0;
    layoutCalendar();
    if (atEnd && logPeriod !== "all") revealDay(cells.length - 1);
  }

  function revealDay(index) {
    const rect = cells[index].getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    const left = viewport.left + 34;
    if (rect.left < left) scroller.scrollBy({ left: rect.left - left, behavior: "instant" });
    else if (rect.right > viewport.right) scroller.scrollBy({ left: rect.right - viewport.right, behavior: "instant" });
  }

  function inspectLog(index) {
    clearTimeout(pendingDay);
    const row = calendarDays[index];
    const previous = cells[selectedDay];
    previous?.classList.remove("inspecting");
    if (previous?.hasAttribute("aria-expanded")) previous.setAttribute("aria-expanded", "false");
    selectedDay = index;
    cells[index]?.classList.add("inspecting");
    showFootnote(row);
    traceLifts();

    let reading = "";
    if (row) {
      const status = row.sessions === null ? "Unavailable" : row.sessions ? "Trained" : row.gap ? gapContext(index) : "Skipped";
      reading = [dateLabel(row.date, true), status, row.estimated && "Estimated"].filter(Boolean).join(" · ");
    }
    dayStatus.textContent = reading;
    const lifts = row && bundles.filter(bundle => bundle.links.has(row.date)).map(bundle => liftLabel(bundle.button));
    if (lifts?.length) dayStatus.append(part("span", "health-visually-hidden", ". " + lifts.join(", ")));
    const description = [reading, row?.note?.text].filter(Boolean).join(". ");
    const label = cells[index]?.getAttribute("aria-label") || description || "Daily training log";
    calendar.setAttribute("aria-label", label + ". Use arrow keys to explore dates.");
    previewDay(index);
  }

  function inspectTarget(event) {
    const target = event.target.closest("[data-index]");
    if (!target) {
      if (event.type === "pointerover" && activeNote && preview.hidden) inspectLog(null);
      return;
    }
    const index = Number(target.dataset.index);
    clearTimeout(pendingDay);
    if (event.type === "pointerover" && !preview.hidden && index !== selectedDay) return delayDay(index);
    if (event.type === "focusin") revealDay(index);
    if (index !== selectedDay) inspectLog(index);
    if (event.type === "click" && target.type === "button") preview.querySelector("a")?.focus({ preventScroll: true });
  }
  calendar.addEventListener("pointerover", event => { if (mouseHover(event)) inspectTarget(event); });
  calendar.addEventListener("focusin", inspectTarget);
  calendar.addEventListener("pointerleave", event => {
    if (mouseHover(event) && !previewFocused() && !preview.contains(event.relatedTarget)) {
      if (preview.hidden) inspectLog(null);
      else delayDay(null);
    }
  });
  calendar.addEventListener("keydown", event => {
    if (event.key === "Escape") return inspectLog(null);
    if (event.key === "Enter" && event.target === calendar) {
      cells[selectedDay]?.click();
      return;
    }
    const last = calendarDays.length - 1;
    const index = selectedDay ?? last;
    const targets = {
      ArrowLeft: index - 7, ArrowRight: index + 7, ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: last
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(last, targets[event.key]));
    revealDay(next);
    calendar.focus({ preventScroll: true });
    inspectLog(next);
  });

  function normalize(data) {
    if (![1, 2].includes(data.schema_version) || !Array.isArray(data.daily) || data.daily.length > 12000) throw new Error("Invalid lifting summary");
    if (!Number.isFinite(Date.parse(data.generated_at))) throw new Error("Invalid publication time");
    const seen = new Set();
    const clean = data.daily.map(row => {
      if (!row || !validDate(row.date) || seen.has(row.date)) throw new Error("Invalid daily history");
      seen.add(row.date);
      const result = { date: row.date };
      ["sessions", "minutes"].forEach(key => { result[key] = finite(row[key]) ? row[key] : null; });
      return result;
    }).sort((a, b) => a.date.localeCompare(b.date));
    return clean;
  }
  function normalizeStrength(items) {
    if (!Array.isArray(items)) return [];
    return EXERCISES.flatMap(key => {
      const item = items.find(item => item?.key === key);
      if (!item || typeof item.variant !== "string" || item.variant.length > 160 || !Array.isArray(item.series) || item.series.length > 12000) return [];
      if (key === "pullups" && !["Best set", "Reps per workout"].includes(item.metric_label)) return [];
      const seen = new Set();
      const series = [];
      for (const point of item.series) {
        if (!point || !validDate(point.date) || seen.has(point.date)) return [];
        seen.add(point.date);
        const value = key === "pullups" ? (finite(point.value) ? point.value : null) : pounds(point.value);
        series.push({ date: point.date, value, weight_lb: pounds(point.weight_kg), reps: Number.isInteger(point.reps) && point.reps > 0 ? point.reps : null });
      }
      return [{ key, variant: item.variant, metric_label: key === "pullups" ? item.metric_label : "Estimated 1RM", workout_total: key === "pullups" && item.metric_label === "Reps per workout", unit: key === "pullups" ? "reps" : "lb", series: series.sort((a, b) => a.date.localeCompare(b.date)) }];
    });
  }
  function rangeWindow(selectedRange) {
    if (!rows.length) return { start: null, end: null };
    const end = rows[rows.length - 1].date;
    const start = selectedRange === "ALL" ? rows[0].date : day(Math.max(stamp(rows[0].date), stamp(end) - (DAYS[selectedRange] - 1) * DAY));
    return { start, end };
  }
  function svgElement(tag, attrs = {}, text = null) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== null) element.textContent = text;
    return element;
  }
  function inspectStrength(date) {
    strengthSelected = date;
    if (!strengthGeometry) return;
    traceLifts();
    const { item, points, svg, line, dot, x, y, description } = strengthGeometry;
    const point = date ? points.find(point => point.date === date) : points.at(-1);
    const row = date ? rows.find(row => row.date === date) : null;
    const measured = finite(point?.value);
    const value = $("[data-strength-value]");
    value.textContent = number(point?.value, item.unit === "lb" ? 1 : 0);
    value.title = measured ? `${number(point.value, 2)} ${item.unit}` : "";
    const set = point && measured && item.unit === "lb" && finite(point.weight_lb) && point.reps
      ? `${number(point.weight_lb, 2)} lb × ${point.reps} reps` : "";
    const aggregation = item.workout_total ? "Most reps in one workout each day" : "";
    const missing = item.workout_total ? "No complete workout total" : "No comparable set";
    let detail = "No measurements for this lift in this period";
    if (point) detail = measured ? set : missing;
    else if (row?.sessions === null) detail = "Log unavailable";
    else if (row?.gap) detail = row.note?.short || row.gap.count + "-day gap";
    else if (row) detail = row.sessions === 0 ? "Skipped" : "Lift not logged";
    const label = date || point?.date;
    $("[data-strength-detail]").textContent = [label && dateLabel(label, true), detail].filter(Boolean).join(" · ");
    $("[data-strength-unit]").hidden = !measured;
    line.setAttribute("visibility", date ? "visible" : "hidden");
    dot.setAttribute("visibility", date && measured ? "visible" : "hidden");
    if (date) {
      line.setAttribute("x1", x(date));
      line.setAttribute("x2", x(date));
      if (measured) {
        dot.setAttribute("cx", x(date));
        dot.setAttribute("cy", y(point.value));
      }
    }
    const accessible = date && point
      ? `${item.variant}. ${dateLabel(point.date, true)}. ${measured ? `${item.metric_label}: ${number(point.value, 2)} ${item.unit}.${set ? ` Logged set: ${set}.` : ""}${aggregation ? ` ${aggregation}.` : ""}` : `${missing}.`}`
      : date ? dateLabel(date, true) + ". " + detail : description;
    svg.setAttribute("aria-label", accessible);
    const stops = points.length ? "workout days" : "dates in this range";
    strengthChart.setAttribute("aria-label", `${accessible} Use left and right arrows to inspect ${stops}, Home and End to jump, and Escape to return to all lifts.`);
  }
  // One observation per measured lift day. Compute before cropping the date
  // range so switching from All to Month never changes an overlapping EMA.
  function strengthCurves(series, period) {
    const alpha = 2 / (5 + 1);
    const byDate = new Map(series.map(point => [point.date, point.value]));
    const curves = [];
    let average = null;
    let curve = [];
    for (const row of rows) {
      if (row.date > period.end) break;
      const value = byDate.get(row.date);
      if (row.gap || row.sessions === null || value === null) {
        curve = [];
        average = null;
        continue;
      }
      if (value === undefined) continue;
      average = average === null ? value : average + alpha * (value - average);
      if (row.date < period.start) continue;
      curve.push({ date: row.date, value: average });
      if (curve.length === 2) curves.push(curve);
    }
    return curves;
  }

  // Monotone cubic interpolation. Flatten at reversals so the curve never
  // invents a peak or a dip between two irregularly spaced observations.
  function curvePath(curve, x, y) {
    const points = curve.map(p => ({ x: x(p.date), y: y(p.value) }));
    const slopes = points.slice(1).map((p, i) => (p.y - points[i].y) / (p.x - points[i].x));
    const tangent = i => {
      if (i === 0) return slopes[0];
      if (i === slopes.length) return slopes.at(-1);
      const a = slopes[i - 1], b = slopes[i];
      return a * b > 0 ? 2 * a * b / (a + b) : 0;
    };
    let path = "M" + points[0].x + "," + points[0].y;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const dx = (b.x - a.x) / 3;
      path += ` C${a.x + dx},${a.y + dx * tangent(i - 1)} ${b.x - dx},${b.y - dx * tangent(i)} ${b.x},${b.y}`;
    }
    return path;
  }

  function renderStrength() {
    if (progress.hidden || body.hidden || !strengthChart.clientWidth) return;
    const item = strength.find(item => item.key === exercise);
    const height = strengthChart.clientHeight;
    if (strengthGeometry && strengthGeometry.item === item && strengthGeometry.range === strengthRange &&
        strengthWidth === strengthChart.clientWidth && strengthGeometry.height === height) return;
    const window = rangeWindow(strengthRange);
    if (!window.start) return;
    rangeButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.strengthRange === strengthRange)));
    $("[data-strength-period]").textContent = dateSpan(window.start, window.end);
    bestButton.hidden = true;
    $("[data-strength-variant]").textContent = item?.variant || liftLabel($("[aria-expanded='true'][data-strength-tab]"));
    $("[data-strength-metric]").textContent = item?.metric_label || (exercise === "pullups" ? "Reps per workout" : "Estimated 1RM");
    $("[data-strength-unit]").textContent = item?.unit || (exercise === "pullups" ? "reps" : "lb");
    if (!item) {
      $("[data-strength-value]").textContent = "–";
      $("[data-strength-value]").title = "";
      $("[data-strength-unit]").hidden = true;
      $("[data-strength-detail]").textContent = "Strength history unavailable";
      strengthChart.replaceChildren();
      strengthChart.setAttribute("aria-label", "Strength history unavailable");
      strengthGeometry = null;
      return;
    }
    strengthWidth = strengthChart.clientWidth;
    const width = Math.max(200, strengthWidth);
    const pad = { left: 34, right: 8, top: 14, bottom: 26 };
    const plotWidth = width - pad.left - pad.right;
    const points = item.series.filter(point => point.date >= window.start && point.date <= window.end);
    const measured = points.filter(point => finite(point.value));
    const curves = strengthCurves(item.series, window);
    const values = measured.concat(curves.flat()).map(point => point.value);
    const unit = item.unit === "lb" ? 5 : 1;
    const low = measured.length ? Math.max(0, Math.floor((Math.min(...values) - 0.01) / unit) * unit) : 0;
    const high = measured.length ? Math.ceil((Math.max(...values) + 0.01) / unit) * unit : 1;
    const duration = stamp(window.end) - stamp(window.start);
    const x = date => duration ? pad.left + (stamp(date) - stamp(window.start)) / duration * plotWidth : width / 2;
    const y = value => pad.top + (height - pad.top - pad.bottom) * (1 - (value - low) / (high - low));
    const description = `${item.variant}. ${item.metric_label} in ${item.unit}, ${dateLabel(window.start, true)} to ${dateLabel(window.end, true)}. ${measured.length} measured workout days; ${points.length - measured.length} workout days without ${item.workout_total ? "a complete workout total" : "a comparable set"}. ${item.workout_total ? "Most reps in one workout each day. " : ""}Each dot represents a measured lift day.${curves.length ? " The curve shows the five-session exponential moving average." : ""}`;
    const svg = svgElement("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": description });
    shadeGaps(svg, window, x, pad, height, width);
    if (measured.length) {
      drawStrengthAxes(svg, window, x, y, low, high, pad, width, height);
      for (const curve of curves) {
        svg.append(svgElement("path", { class: "strength-ema", d: curvePath(curve, x, y) }));
      }
      const best = measured.reduce((best, row) => row.value >= best.value ? row : best);
      bestButton.hidden = false;
      bestButton.dataset.date = best.date;
      bestButton.textContent = "Best · " + number(best.value, item.unit === "lb" ? 1 : 0) + " " + item.unit;
      bestButton.title = "Show best recorded value on " + dateLabel(best.date, true);
      for (const point of measured) {
        const marker = svgElement("circle", {
          class: "strength-point", cx: x(point.date), cy: y(point.value),
          r: strengthRange === "ALL" ? 2.8 : 3.8
        });
        if (point === best) {
          svg.append(svgElement("circle", { class: "strength-ring", cx: x(point.date), cy: y(point.value), r: 6 }));
        }
        svg.append(marker);
      }
    } else {
      let message = "No measurements for this lift";
      if (points.length) message = item.workout_total ? "No complete workout totals" : "No comparable sets";
      svg.append(svgElement("text", {
        class: "lifting-empty", x: width / 2, y: height / 2, "text-anchor": "middle"
      }, message));
    }
    const line = svgElement("line", { class: "lifting-hover-line", y1: pad.top, y2: height - pad.bottom, visibility: "hidden" });
    const dot = svgElement("circle", { class: "lifting-hover-dot", r: 4, visibility: "hidden" });
    svg.append(line, dot);
    strengthChart.replaceChildren(svg);
    strengthGeometry = { item, range: strengthRange, points, svg, line, dot, x, y, width, height, pad, plotWidth, window, description };
    inspectStrength(points.some(point => point.date === strengthSelected) ? strengthSelected : null);
  }
  function chooseExercise(key, expanded) {
    const wasOpen = !progress.hidden;
    const index = EXERCISES.indexOf(key);
    if (index < 0 || (exercise === key && expanded === wasOpen)) return;
    const art = stations[index];
    if (expanded) startRep(exerciseButtons[index],"select");
    else finishRep();
    const before = art.getBoundingClientRect();
    const direction = index === adjacent(1) ? 1 : -1;
    exercise = key;
    hoveredLift = null;
    strengthSelected = null;
    strengthGeometry = null;
    gym.classList.toggle("examining", expanded);
    exerciseButtons.forEach(button => {
      const active = expanded && button.dataset.strengthTab === key;
      button.setAttribute("aria-expanded", String(active));
      button.setAttribute("aria-label", liftLabel(button) + (active ? " · Return to all lifts" : ""));
    });
    steps.forEach(button => {
      const step = Number(button.dataset.liftStep);
      const label = liftLabel(exerciseButtons[adjacent(step)]);
      button.textContent = label;
      button.setAttribute("aria-label", (step < 0 ? "Previous lift, " : "Next lift, ") + label);
      button.hidden = !expanded;
    });
    showAll.hidden = !expanded;
    $("[data-strength-period]").hidden = !expanded;
    progress.hidden = !expanded;
    traceLifts();
    queueWeb();
    if (expanded && rows.length) renderStrength();
    // Measure the return after the grid has scrolled clear of the toolbar.
    if (!expanded) revealLift(exerciseButtons[index], true);
    // A first-row tap can leave the chart below the fold. A last-row
    // tap can leave the drawing behind the pinned controls instead.
    if (expanded && !wasOpen) {
      const covered = compactLog.matches && gym.getBoundingClientRect().top < Math.max(
        $(".body-toolbar").getBoundingClientRect().bottom, document.querySelector(".writing-heading").getBoundingClientRect().bottom
      );
      if (covered || progress.getBoundingClientRect().bottom + (compactLog.matches ? 60 : 0) > innerHeight) {
        progress.scrollIntoView({ block: compactLog.matches ? "end" : "nearest", behavior: reducedMotion.matches ? "instant" : "smooth" });
      }
    }
    if (reducedMotion.matches || root.hasAttribute("data-still")) return;

    // Move the selected drawing from its actual grid position, so it stays
    // recognizable on the way into and out of the detail view.
    // The grid hover transition may still be running against the new geometry.
    for (const motion of art.getAnimations()) {
      if (motion.transitionProperty === "transform" || motion.id === "lift-move") motion.cancel();
    }
    const after = art.getBoundingClientRect();
    // Match the station's 50% 90% origin and compose with its final hover pose.
    const x = 100 * (before.left - after.left + .5 * (before.width - after.width)) / after.width;
    const y = 100 * (before.top - after.top + .9 * (before.height - after.height)) / after.height;
    const move = wasOpen && expanded
      ? "translateX(" + direction * 12 + "px)"
      : "translate(" + x + "%," + y + "%) scale(" + before.width / after.width + ")";
    art.animate({ transform: [move, "none"] }, {
      id: "lift-move", composite: "add", duration: 360, easing: "cubic-bezier(.23,.78,.25,1)"
    });
    if (wasOpen && expanded) {
      progress.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 260 });
    }
  }
  function strengthPointer(event) {
    if (!strengthGeometry) return;
    const { svg, width, pad, plotWidth, window, points } = strengthGeometry;
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width) return;
    const pixel = (event.clientX - bounds.left) * width / bounds.width;
    const fraction = Math.max(0, Math.min(1, (pixel - pad.left) / plotWidth));
    const target = stamp(window.start) + fraction * (stamp(window.end) - stamp(window.start));
    const exact = day(stamp(window.start) + Math.round((target - stamp(window.start)) / DAY) * DAY);
    const row = rows[(stamp(exact) - stamp(rows[0].date)) / DAY];
    let date = exact;
    if (points.length && finite(row?.sessions) && !row.gap) {
      const closest = points.reduce((best, point) => Math.abs(stamp(point.date) - target) < Math.abs(stamp(best.date) - target) ? point : best);
      if (Math.abs(strengthGeometry.x(closest.date) - pixel) <= 7) date = closest.date;
    }
    if (date !== strengthSelected) inspectStrength(date);
  }
  function render() {
    if (!publication) return;
    body.querySelectorAll("[data-lifting-content]").forEach(content => { content.hidden = !rows.length; });
    if (!rows.length) {
      strengthGeometry = null;
      strengthSelected = null;
      strengthChart?.replaceChildren();
      return;
    }
    renderLog();
    renderStrength();
  }
  function freshness() {
    if (!publication) return;
    const updated = new Date(publication.generated_at);
    const stale = Date.now() - updated.getTime() > 3 * 3600000;
    const label = updated.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    status.dataset.stale = String(stale);
    $("[data-lifting-status]").textContent = `Hevy · Updated ${label}${!rows.length ? " · No workouts logged yet" : ""}${stale ? " · Update delayed" : ""}${refreshFailed ? " · Refresh unavailable; showing saved data" : ""}`;
  }
  async function load() {
    if (inFlight) return;
    inFlight = true;
    $("[data-lifting-retry]").hidden = true;
    if (!publication) $("[data-lifting-status]").textContent = "Hevy · Loading…";
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(panel.dataset.liftingUrl, { cache: "no-store", credentials: "omit", signal: controller.signal });
      if (!response.ok) throw new Error("Lifting summary unavailable");
      const data = await response.json();
      if (publication && publication.generated_at === data.generated_at) {
        refreshFailed = false;
        status.removeAttribute("data-error");
        freshness();
        return;
      }
      const received = buildCalendar(normalize(data));
      const exercises = normalizeStrength(data.strength);
      publication = data;
      rows = received.days;
      gaps = received.gaps;
      strength = exercises;
      refreshFailed = false;
      status.removeAttribute("data-error");
      freshness();
      render();
    } catch (_) {
      refreshFailed = true;
      status.dataset.error = "true";
      if (publication) freshness();
      else $("[data-lifting-status]").textContent = "Hevy · Workout data temporarily unavailable";
      $("[data-lifting-retry]").hidden = false;
    } finally {
      window.clearTimeout(timeout);
      inFlight = false;
      panel.removeAttribute("aria-busy");
    }
  }
  bestButton.addEventListener("click", () => {
    inspectStrength(bestButton.dataset.date);
  });
  rangeButtons.forEach(button => button.addEventListener("click", () => {
    if (strengthRange === button.dataset.strengthRange) return;
    strengthRange = button.dataset.strengthRange;
    strengthSelected = null;
    renderStrength();
  }));
  $("[data-lifting-retry]").addEventListener("click", load);
  exerciseButtons.forEach((button, index) => {
    button.addEventListener("focus", () => revealLift(button));
    button.addEventListener("click", () => {
      if (selectedDay !== null) inspectLog(null);
      const key = button.dataset.strengthTab;
      chooseExercise(key, progress.hidden || exercise !== key);
    });
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? EXERCISES.length - 1 : (index + (event.key === "ArrowLeft" ? -1 : 1) + EXERCISES.length) % EXERCISES.length;
      if (!progress.hidden) chooseExercise(EXERCISES[next], true);
      exerciseButtons[next].focus({ preventScroll: true });
    });
  });
  // WebKit may leave focus on the page after clicking a lift. Escape
  // should still return to the grid, without closing a second open control.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || progress.hidden ||
        body.hidden || strengthView.hidden || document.querySelector("dialog[open]")) return;
    if (event.target === document.body || strengthView.contains(event.target)) closeLift();
  });
  if (strengthChart) {
    strengthChart.addEventListener("pointermove", strengthPointer, { passive: true });
    strengthChart.addEventListener("pointerdown", strengthPointer, { passive: true });
    strengthChart.addEventListener("pointerleave", event => { if (event.pointerType !== "touch") inspectStrength(null); });
    strengthChart.addEventListener("pointercancel", () => inspectStrength(null));
    strengthChart.addEventListener("focus", () => {
      if (strengthGeometry?.points.length && !strengthSelected) inspectStrength(strengthGeometry.points.at(-1).date);
    });
    strengthChart.addEventListener("blur", () => inspectStrength(null));
    strengthChart.addEventListener("keydown", event => {
      if (!strengthGeometry || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!["ArrowLeft", "ArrowRight", "Home", "End", "Escape"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Escape") return inspectStrength(null);
      const { points, window: range } = strengthGeometry;
      // With no lift days, let the keyboard inspect the same daily log
      // as the pointer. Home and End still belong to the focused chart.
      if (!points.length) {
        if (event.key === "Home") return inspectStrength(range.start);
        if (event.key === "End") return inspectStrength(range.end);
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        const next = stamp(strengthSelected || range.end) + direction * DAY;
        return inspectStrength(day(Math.max(stamp(range.start), Math.min(next, stamp(range.end)))));
      }
      let index = points.length - 1;
      if (strengthSelected) {
        index = points.findLastIndex(point => point.date <= strengthSelected);
        if (event.key === "ArrowLeft" && points[index]?.date !== strengthSelected) index++;
      }
      const next = event.key === "Home" ? 0 : event.key === "End" ? points.length - 1 : Math.max(0, Math.min(points.length - 1, index + (event.key === "ArrowLeft" ? -1 : 1)));
      inspectStrength(points[next].date);
    });
    document.addEventListener("pointerdown", event => {
      if (!strengthView.hidden && !body.hidden && !event.target.closest(".body-switch, [data-filter], [data-log-periods]") &&
          !strengthChart.contains(event.target) && !bestButton.contains(event.target)) inspectStrength(null);
    }, { passive: true });
  }
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      if (!publication || body.hidden || !rows.length) return;
      renderStrength();
    });
    new ResizeObserver(layoutCalendar).observe(scroller);
    const webObserver = new ResizeObserver(queueWeb);
    webObserver.observe(gym);
    webObserver.observe($(".log-footer"));
    webObserver.observe($(".body-toolbar"));
    if (strengthChart) observer.observe(strengthChart);
  }
  window.setInterval(freshness, 60000);
  window.setInterval(() => { if (!document.hidden && !body?.hidden) load(); }, 5 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !body?.hidden) load(); });
  body.addEventListener("bodyviewchange", () => {
    hoveredLift = null;
    traceLifts();
    if (!strengthView.hidden) {
      renderStrength();
      queueWeb();
    }
  });
  document.addEventListener("site:sectionchange", event => {
    if (event.detail?.section === "body") {
      render();
      traceLifts();
      queueWeb();
      if (!document.hidden && !publication) load();
    } else {
      hoveredLift = null;
      if (selectedDay !== null) inspectLog(null);
    }
  });
  if (!body.hidden) load();
})();
