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
  // Personal notes belong to these specific dates, never to a recurring
  // month or a numbered gap. The Hevy refresh can change the gap boundaries.
  const GAP_NOTES = [
    ["2025-10-10", "2025-10-26", "Midterm season"],
    ["2025-12-04", "2025-12-22", "Exam season"],
    ["2026-07-30", "2026-09-12", "Visiting family back home in Egypt"],
    ["2026-10-19", "2026-10-25", "Midterm season"],
    ["2026-12-01", "2026-12-17", "Two weeks of exams in December"]
  ];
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
  const viewport = gym.querySelector(".gym-viewport");
  const bestButton = $("[data-strength-best]");

  function toggleExercise(key) {
    chooseExercise(key, progress.hidden || exercise !== key);
  }

  // A swipe can browse the illustrations without opening the chart.
  const room = $("[data-gym-room]");
  const compactGym = matchMedia("(max-width: 640px)");
  // Touch browsers can synthesize mouse events after tapping a date.
  const canHover = matchMedia("(any-hover: hover)");
  const mouseHover = event => event.pointerType === "mouse" && canHover.matches;
  let drag = null;
  function releaseDrag() {
    drag = null;
    room.classList.remove("dragging");
    room.style.removeProperty("--drag");
    queueWeb();
  }

  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {
      x: event.clientX, y: event.clientY, width: room.clientWidth / stations.length,
      station: event.target.closest("[data-gym-station]")?.dataset.gymStation
    };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener("pointermove", event => {
    if (!drag || !event.isPrimary || !compactGym.matches || reducedMotion.matches) return;
    const distance = event.clientX - drag.x;
    room.classList.add("dragging");
    room.style.setProperty("--drag", Math.max(-drag.width, Math.min(drag.width, distance)) + "px");
    queueWeb();
  });
  viewport.addEventListener("lostpointercapture", releaseDrag);
  viewport.addEventListener("pointerup", event => {
    if (!event.isPrimary || !drag) return;
    const travel = event.clientX - drag.x;
    const vertical = Math.abs(event.clientY - drag.y);
    const target = drag.station;
    releaseDrag();
    if (Math.abs(travel) > 32) {
      if (!compactGym.matches || vertical > Math.abs(travel)) return;
      const next = EXERCISES.indexOf(exercise) - Math.sign(travel);
      chooseExercise(EXERCISES[next], !progress.hidden);
    } else if (target && vertical < 12 && Math.abs(travel) < 12) {
      if (selectedDay !== null) inspectLog(null);
      exerciseButtons[EXERCISES.indexOf(target)].focus({ preventScroll: true });
      toggleExercise(target);
    }
  });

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
      const note = GAP_NOTES.find(([from, to]) => from <= end && to >= start);
      const gap = { start, end, count, reason: note?.[2] || "" };
      gaps.push(gap);
      for (let j = first; j <= i; j++) days[j].gap = gap;
    }
    return { days, gaps };
  }

  function dateSpan(start, end) {
    if (start === end) return dateLabel(end, true);
    return dateLabel(start, start.slice(0, 4) !== end.slice(0, 4)) + " – " + dateLabel(end, true);
  }

  function part(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  const scroller = $("[data-history-scroll]");
  const calendar = $("[data-calendar]");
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
      const group = svgElement("g", { "data-lift": key });
      const links = new Map();
      for (const { date } of series) {
        const cell = dates.get(date);
        if (!cell) continue;
        const path = svgElement("path", { "data-date": date });
        links.set(date, { cell, path });
        group.append(path);
      }
      const pin = svgElement("circle", { r: 2.6 });
      group.append(pin);
      return { key, group, links, pin, station: stations[index], button: exerciseButtons[index] };
    });
    web.replaceChildren(...bundles.map(bundle => bundle.group));
    queueWeb();
  }

  function queueWeb() {
    if (!webFrame && !body.hidden && !strengthView.hidden) webFrame = requestAnimationFrame(drawWeb);
  }

  // Start at the crown of each window and take the last few pixels up
  // the gutter beside the day. Keep both ends inside their scrolling views.
  function drawWeb() {
    webFrame = 0;
    if (body.hidden || !bundles.length || !web.clientWidth) return;
    const box = web.getBoundingClientRect();
    const grid = $(".log-columns").getBoundingClientRect();
    const axis = $(".weekday-labels").getBoundingClientRect();
    const scene = viewport.getBoundingClientRect();
    const bottom = grid.bottom - box.top;
    const y = scene.top - box.top + scene.height * 10 / 330;
    const draw = [];
    for (const { station, links, group, pin } of bundles) {
      const rect = station.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - box.left;
      const visible = x > 0 && x < box.width;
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
          const side = end + Math.sign(x - end) * square.width / 2;
          const depth = (bottom - cy) / grid.height;
          const d = `M${x},${y} C${x + (side - x) * .22},${y - 40 - depth * 34} ${side},${bottom + 56 - depth * 24} ${side},${bottom} V${cy} H${end}`;
          lines.push([path, d]);
        }
      }
      draw.push({ group, pin, x, lines, visible });
    }
    web.style.height = (y + 5) + "px";
    for (const { group, pin, x, lines, visible } of draw) {
      group.style.display = visible && lines.some(([, d]) => d) ? "" : "none";
      if (!visible) continue;
      pin.setAttribute("cx", x);
      pin.setAttribute("cy", y);
      for (const [path, d] of lines) {
        if (d) path.setAttribute("d", d);
        else path.removeAttribute("d");
      }
    }
    if (room.getAnimations().length) queueWeb();
  }
  room.addEventListener("transitionend", event => {
    if (event.target === room && event.propertyName === "transform") queueWeb();
  });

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
      group.classList.toggle("linked", active);
      station.classList.toggle("linked", active);
      button.classList.toggle("linked", active);
      group.querySelector(".linked")?.classList.remove("linked");
      if (!active) continue;
      if (target) {
        const { path, cell } = links.get(target);
        path.classList.add("linked");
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
  const navigation = document.querySelector(".writing-heading");
  let calendarDays = [];
  let highlighted = [];

  function highlightGap(gap) {
    if (gap?.start === highlighted[0]?.dataset.gap) return;
    for (const cell of highlighted) cell.classList.remove("in-gap");
    highlighted = gap ? calendar.querySelectorAll('[data-gap="' + gap.start + '"]') : [];
    for (const cell of highlighted) cell.classList.add("in-gap");
  }

  function gapContext(index) {
    const row = calendarDays[index];
    if (row.estimated) return row.sessions ? "Estimated training day" : "Estimated rest day";
    if (row.gap) return "Day " + ((stamp(row.date) - stamp(row.gap.start)) / DAY + 1) + " of a " + row.gap.count + "-day gap";
    for (let distance = 1; distance <= 7; distance++) {
      const before = calendarDays[index + distance]?.gap;
      const after = calendarDays[index - distance]?.gap;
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
      calendarDays[index].gap?.reason
    ].filter(Boolean).join(". "));
    return cell;
  }

  // Pin a note to the visible part of the break so it stays still as the
  // pointer crosses days. A publication stays pinned to its date.
  function positionPreview() {
    if (preview.hidden || body.hidden || selectedDay === null) return;
    const box = preview.parentElement.getBoundingClientRect();
    const cell = cells[selectedDay].getBoundingClientRect();
    const grid = calendar.getBoundingClientRect();
    let center = cell.left + cell.width / 2 - box.left;
    if (center < 34 || center > box.width) return inspectLog(null);
    const gapOnly = preview.classList.contains("gap-only");
    if (gapOnly) {
      const first = Math.max(34, highlighted[0].getBoundingClientRect().left - box.left);
      const last = Math.min(box.width, highlighted[highlighted.length - 1].getBoundingClientRect().right - box.left);
      center = (first + last) / 2;
    }
    const left = Math.max(-8, Math.min(center - preview.offsetWidth / 2, box.width - preview.offsetWidth + 8));
    const space = preview.offsetHeight + 16;
    const anchor = gapOnly ? grid : cell;
    const lowerRows = cell.top > grid.top + calendar.clientHeight * .6;
    const navBottom = Math.max(0, navigation.getBoundingClientRect().bottom);
    const below = anchor.top - navBottom < space || (!gapOnly && lowerRows && anchor.bottom + space < window.innerHeight);
    preview.classList.toggle("below", below);
    preview.style.left = left + "px";
    preview.style.top = (below ? anchor.bottom + 9 : anchor.top - preview.offsetHeight - 9) - box.top + "px";
    preview.style.setProperty("--pin", center - left + "px");
  }

  function previewDay(index) {
    const row = calendarDays[index];
    const date = row?.date;
    const gap = row?.gap;
    const posts = postsByDate.get(date);
    preview.hidden = !posts && !gap;
    if (preview.hidden) return;
    preview.classList.toggle("gap-only", !posts);
    $("[data-gap-note]").textContent = gap?.reason || "";
    if (!posts) {
      $("[data-post-date]").textContent = dateSpan(gap.start, gap.end) + " · " + gap.count + " days";
      $("[data-post-links]").replaceChildren();
      $("[data-post-context]").textContent = "";
      positionPreview();
      return;
    }
    const sections = new Set(posts.map(post => post.section));
    $("[data-post-date]").textContent = [...sections].join(" & ") + " · " + dateLabel(date, true);
    $("[data-post-links]").replaceChildren(...posts.map(post => {
      const link = post.link.cloneNode(true);
      if (posts.length === 1) link.tabIndex = -1;
      return link;
    }));
    $("[data-post-context]").textContent = gapContext(index);
    if (posts.length > 1) cells[index].setAttribute("aria-expanded", "true");
    positionPreview();
  }

  // Touch has no hover. The first tap reveals a larger title link and a
  // second tap on the same circle follows the original link.
  let previewTap = null;
  calendar.addEventListener("pointerdown", event => {
    const post = event.target.closest("a.published");
    previewTap = event.pointerType === "touch" && post !== cells[selectedDay] ? post : null;
  });
  calendar.addEventListener("click", event => {
    const post = event.target.closest(".published");
    if (post && post === previewTap && event.detail) event.preventDefault();
    previewTap = null;
  });
  document.addEventListener("pointerdown", event => {
    // A swipe can reveal other lifts from the same day.
    if (compactGym.matches && viewport.contains(event.target)) return;
    if (selectedDay !== null && !preview.contains(event.target) && !calendar.contains(event.target)) inspectLog(null);
  }, { passive: true });
  preview.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse" && !calendar.contains(event.relatedTarget)) inspectLog(null);
  });
  preview.addEventListener("focusout", event => {
    if (!preview.contains(event.relatedTarget) && !calendar.contains(event.relatedTarget)) inspectLog(null);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || preview.hidden) return;
    if (preview.contains(event.target)) cells[selectedDay]?.focus({ preventScroll: true });
    inspectLog(null);
  });

  function renderWeeklyAverage() {
    const year = rows.at(-1).date.slice(0, 4);
    const known = rows.filter(row => row.date.startsWith(year) && row.sessions !== null);
    const average = $("[data-log-average]");
    average.hidden = !known.length;
    if (!known.length) return;

    // Count each gym date once. Days off and partial weeks belong in the denominator.
    const visits = known.filter(row => row.sessions > 0).length;
    const rate = (7 * visits / known.length).toFixed(1);
    average.replaceChildren(
      part("strong", "", rate), rate === "1.0" ? " day/week" : " days/week",
      part("span", "", " · " + year)
    );
    average.title = visits + " of " + known.length + " days · " + dateSpan(known[0].date, known.at(-1).date);
  }

  function renderLog() {
    if (body.hidden || logRenderedFor === rows) return;
    // Load the entire strip before the first swipe, including offscreen stations.
    stations.forEach(station => { station.querySelector("img").loading = "eager"; });
    const atEnd = !logRenderedFor || scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2;
    const trained = rows.filter(row => row.sessions > 0).length;
    $("[data-log-summary]").replaceChildren(part("strong", "", number(trained)), trained === 1 ? " day" : " days");
    renderWeeklyAverage();

    // Only the calendar includes estimated dates before the first recorded pair.
    const extra = firstPost && firstPost < rows[0].date
      ? (stamp(rows[0].date) - stamp(firstPost)) / DAY : 0;
    const estimates = Array.from({ length: extra }, (_, i) => ({
      date: day(stamp(firstPost) + i * DAY), estimated: true,
      sessions: (extra - i) % 3 === 1 ? 0 : 1
    }));
    calendarDays = estimates.concat(rows);
    const offset = new Date(stamp(calendarDays[0].date)).getUTCDay();
    const total = Math.ceil((offset + calendarDays.length) / 7);
    scroller.style.setProperty("--week-count", total);
    const labels = part("div", "weekday-labels log-axis");
    ["Sun", "", "Tue", "", "Thu", "", "Sat"].forEach(label => labels.append(part("span", "", label)));
    const grid = part("div", "log-columns");
    let lastLabel = -6;
    let column;
    cells = calendarDays.map((row, index) => {
      const weekday = (offset + index) % 7;
      const week = Math.floor((offset + index) / 7);
      if (index === 0 || weekday === 0) {
        column = part("div", "week-column");
        grid.append(column);
      }
      if (row.date.endsWith("-01") && week - lastLabel >= 4 && week < total - 2) {
        const january = row.date.slice(5, 7) === "01";
        const label = new Date(stamp(row.date)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
        column.append(part("span", "month-label", january ? label + " ’" + row.date.slice(2, 4) : label));
        lastLabel = week;
      }
      const posts = postsByDate.get(row.date);
      const cell = posts ? postCell(index, posts) : part("div", "log-day");
      // Give every date a tap target so mobile browsers don't redirect
      // a press on a rest day to a nearby publication link.
      cell.addEventListener("click", inspectTarget);
      cell.dataset.index = index;
      cell.style.gridRow = 1 + weekday;
      if (row.estimated) cell.classList.add("estimated");
      if (row.sessions === null) cell.classList.add("unknown");
      else if (row.sessions) cell.classList.add("trained");
      else if (row.gap) cell.dataset.gap = row.gap.start;
      column.append(cell);
      return cell;
    });
    calendar.replaceChildren(labels, grid);
    if (atEnd) scroller.scrollLeft = scroller.scrollWidth;
    logRenderedFor = rows;
    buildWeb();
    inspectLog(null);
    updateCalendarNav();
  }

  function revealDay(index) {
    const rect = cells[index].getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    const left = viewport.left + 34;
    if (rect.left < left) scroller.scrollBy({ left: rect.left - left, behavior: "instant" });
    else if (rect.right > viewport.right) scroller.scrollBy({ left: rect.right - viewport.right, behavior: "instant" });
  }

  function inspectLog(index) {
    const row = calendarDays[index];
    const previous = cells[selectedDay];
    previous?.classList.remove("inspecting");
    if (previous?.hasAttribute("aria-expanded")) previous.setAttribute("aria-expanded", "false");
    selectedDay = index;
    cells[index]?.classList.add("inspecting");
    highlightGap(row?.gap);
    traceLifts();

    let reading = "";
    if (row) {
      const status = row.sessions === null ? "Unavailable" : row.sessions ? "Trained" : row.gap ? gapContext(index) : "Skipped";
      reading = [dateLabel(row.date, true), status, row.estimated && "Estimated"].filter(Boolean).join(" · ");
    }
    const detail = $("[data-log-detail]");
    detail.textContent = reading;
    const lifts = row && bundles.filter(bundle => bundle.links.has(row.date)).map(bundle => bundle.button.textContent);
    if (lifts?.length) detail.append(part("span", "health-visually-hidden", ". " + lifts.join(", ")));
    const description = [reading, row?.gap?.reason].filter(Boolean).join(". ");
    const label = cells[index]?.getAttribute("aria-label") || description || "Daily training log";
    calendar.setAttribute("aria-label", label + ". Use arrow keys to explore dates.");
    previewDay(index);
  }

  function inspectTarget(event) {
    const target = event.target.closest("[data-index]");
    if (!target) {
      if (event.type === "pointerover" && highlighted.length && preview.classList.contains("gap-only")) inspectLog(null);
      return;
    }
    const index = Number(target.dataset.index);
    if (event.type === "focusin") revealDay(index);
    if (index !== selectedDay) inspectLog(index);
    if (event.type === "click" && target.type === "button") preview.querySelector("a")?.focus({ preventScroll: true });
  }
  calendar.addEventListener("pointerover", event => { if (mouseHover(event)) inspectTarget(event); });
  calendar.addEventListener("focusin", inspectTarget);
  calendar.addEventListener("pointerleave", event => {
    if (mouseHover(event) && !preview.contains(event.relatedTarget)) inspectLog(null);
  });
  calendar.addEventListener("focusout", event => {
    if (drag && compactGym.matches) return;
    if (!preview.contains(event.relatedTarget) && !calendar.contains(event.relatedTarget)) inspectLog(null);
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
    else if (row?.gap) detail = row.gap.reason || row.gap.count + "-day gap";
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
    strengthChart.setAttribute("aria-label", `${accessible} Use left and right arrows to inspect workout days, Home and End to jump, and Escape to clear.`);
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
    $("[data-strength-variant]").textContent = item?.variant || $("[aria-expanded='true'][data-strength-tab]").textContent;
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
    if (!EXERCISES.includes(key) || (exercise === key && expanded === wasOpen)) return;
    exercise = key;
    strengthSelected = null;
    strengthGeometry = null;
    gym.style.setProperty("--station", EXERCISES.indexOf(key));
    stations.forEach(station => station.classList.toggle("is-active", expanded && station.dataset.gymStation === key));
    exerciseButtons.forEach(button => {
      button.setAttribute("aria-expanded", String(expanded && button.dataset.strengthTab === key));
    });
    $("[data-strength-period]").hidden = !expanded;
    progress.setAttribute("aria-labelledby", "strength-tab-" + key);
    progress.inert = !expanded;
    progress.hidden = !expanded;
    traceLifts();
    queueWeb();
    if (!expanded || !rows.length) return;
    renderStrength();
    if (!wasOpen || reducedMotion.matches) return;
    const options = { duration: 400, easing: "cubic-bezier(.2,.8,.2,1)" };
    $(".strength-readout").animate([{ opacity: .25, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], options);
    strengthChart.querySelectorAll(".strength-point, .strength-ring").forEach(point => {
      const delay = 180 * point.cx.baseVal.value / strengthChart.clientWidth;
      point.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
        { ...options, delay, fill: "backwards" });
    });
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
      // The two feeds can finish loading in either order.
      body.trainingDays = rows;
      body.dispatchEvent(new Event("trainingchange"));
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
    button.addEventListener("click", () => toggleExercise(button.dataset.strengthTab));
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? EXERCISES.length - 1 : (index + (event.key === "ArrowLeft" ? -1 : 1) + EXERCISES.length) % EXERCISES.length;
      chooseExercise(EXERCISES[next], !progress.hidden);
      exerciseButtons[next].focus();
    });
  });
  strengthView.addEventListener("keydown", event => {
    if (event.key !== "Escape" || progress.hidden) return;
    chooseExercise(exercise, false);
    exerciseButtons[EXERCISES.indexOf(exercise)].focus();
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
      const points = strengthGeometry?.points;
      if (!points?.length || !["ArrowLeft", "ArrowRight", "Home", "End", "Escape"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Escape") return inspectStrength(null);
      let index = points.length - 1;
      if (strengthSelected) {
        index = points.findLastIndex(point => point.date <= strengthSelected);
        if (event.key === "ArrowLeft" && points[index]?.date !== strengthSelected) index++;
      }
      const next = event.key === "Home" ? 0 : event.key === "End" ? points.length - 1 : Math.max(0, Math.min(points.length - 1, index + (event.key === "ArrowLeft" ? -1 : 1)));
      inspectStrength(points[next].date);
    });
    document.addEventListener("pointerdown", event => {
      if (!strengthView.hidden && !body.hidden && !event.target.closest(".body-switch, [data-filter]") &&
          !strengthChart.contains(event.target) && !bestButton.contains(event.target)) inspectStrength(null);
    }, { passive: true });
  }
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      if (!publication || body.hidden || !rows.length) return;
      renderStrength();
    });
    new ResizeObserver(updateCalendarNav).observe(scroller);
    const webObserver = new ResizeObserver(queueWeb);
    webObserver.observe(viewport);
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
