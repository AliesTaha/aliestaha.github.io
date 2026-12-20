/* Public Hevy summaries. API credentials stay in the private Mac updater. */
(() => {
  "use strict";
  const panel = document.querySelector("[data-lifting-url]");
  if (!panel) return;
  const body = panel.closest("#body-panel");
  const $ = selector => panel.querySelector(selector);
  const chart = $("[data-lifting-chart]");
  const strengthChart = $("[data-strength-chart]");
  const status = $(".lifting-status");
  const DAY = 86400000;
  const LB_PER_KG = 1 / 0.45359237;
  const DAYS = { W: 7, M: 30 };
  const KEYS = ["sessions", "working_sets", "volume_lb"];
  const EXERCISES = ["bench", "squat", "pullups", "curls", "rows"];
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
  let range = "M";
  let selected = null;
  let geometry = null;
  let inFlight = false;
  let refreshFailed = false;
  let renderedWidth = 0;
  let strength = [];
  let strengthRange = "ALL";
  let exercise = "bench";
  let strengthSelected = null;
  let strengthGeometry = null;
  let strengthWidth = 0;

  const gym = $("[data-gym]");
  const stations = Array.from(gym.querySelectorAll("[data-gym-station]"));
  const viewport = gym.querySelector(".gym-viewport");
  const bestButton = $("[data-strength-best]");

  function showStation(key) {
    const index = EXERCISES.indexOf(key);
    gym.style.setProperty("--station", index);
    stations.forEach(station => station.classList.toggle("is-active", station.dataset.gymStation === key));
    panel.querySelectorAll("[data-strength-tab]").forEach(button => {
      const active = button.dataset.strengthTab === key;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    $("#strength-panel").setAttribute("aria-labelledby", "strength-tab-" + key);
  }

  // The scene and its tab strip share a single keyboard focus stop.
  const room = $("[data-gym-room]");
  const compactGym = matchMedia("(max-width: 640px)");
  let drag = null;
  function releaseDrag() {
    drag = null;
    room.classList.remove("dragging");
    room.style.removeProperty("--drag");
  }

  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = {
      x: event.clientX, width: room.clientWidth / stations.length,
      station: event.target.closest("[data-gym-station]")?.dataset.gymStation
    };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener("pointermove", event => {
    if (!drag || !event.isPrimary || !compactGym.matches || reducedMotion.matches) return;
    const distance = event.clientX - drag.x;
    room.classList.add("dragging");
    room.style.setProperty("--drag", Math.max(-drag.width, Math.min(drag.width, distance)) + "px");
  });
  viewport.addEventListener("lostpointercapture", releaseDrag);
  viewport.addEventListener("pointerup", event => {
    if (!event.isPrimary || !drag) return;
    const travel = event.clientX - drag.x;
    const target = drag.station;
    releaseDrag();
    if (Math.abs(travel) > 32) {
      const next = EXERCISES.indexOf(exercise) - Math.sign(travel);
      chooseExercise(EXERCISES[next]);
    } else {
      chooseExercise(target);
    }
  });

  function shadeGaps(svg, period, x, pad, height, width) {
    const dayWidth = (width - pad.left - pad.right) / ((stamp(period.end) - stamp(period.start)) / DAY || 1);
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
      days.push(byDate.get(date) || { date, sessions: null, working_sets: null, volume_lb: null });
    }

    const minimumBreak = 10;
    const restAroundVisit = 6;
    const runs = [];
    for (let i = 0; i < days.length;) {
      const from = i;
      while (days[i]?.sessions === 0) i++;
      if (i - from >= restAroundVisit) runs.push({ from, to: i });
      i++;
    }

    const gaps = [];
    for (let i = 0; i < runs.length; i++) {
      let { from, to } = runs[i];
      const next = runs[i + 1];
      // Join at most two runs. Several weekly visits are a training pattern.
      const isolated = next?.from === to + 1 && days[to].sessions > 0;
      if (isolated) to = runs[++i].to;
      if (to - from < minimumBreak) continue;
      const gap = {
        start: days[from].date, end: days[to - 1].date,
        from, count: to - from
      };
      gaps.push(gap);
      for (let j = from; j < to; j++) days[j].gap = gap;
    }
    return { days, gaps };
  }

  function dateSpan(start, end) {
    if (start === end) return dateLabel(end, true);
    return dateLabel(start, start.slice(0, 4) !== end.slice(0, 4)) + " – " + dateLabel(end, true);
  }

  function sessionsLabel(count) {
    return number(count) + (count === 1 ? " session" : " sessions");
  }

  function part(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  const scroller = $("[data-history-scroll]");
  const calendar = $("[data-calendar]");
  const bars = $("[data-weeks]");
  let weeks = [];
  let cells = [];
  let selectedDay = null;
  let selectedWeek = null;
  let logRenderedFor;

  const earlier = $('[data-week-step="-1"]');
  const later = $('[data-week-step="1"]');

  function showVisibleWeeks() {
    if (body.hidden || !weeks.length || !scroller.clientWidth) return;
    const width = scroller.clientWidth - 34;
    const step = (scroller.scrollWidth - 34) / weeks.length;
    const left = Math.max(0, Math.min(scroller.scrollLeft, scroller.scrollWidth - scroller.clientWidth));
    const first = Math.min(weeks.length - 1, Math.round(left / step));
    const end = Math.min(weeks.length, Math.max(first + 1, Math.round((left + width) / step)));
    const overflow = scroller.scrollWidth > scroller.clientWidth + 1;
    earlier.hidden = later.hidden = !overflow;
    earlier.disabled = first === 0;
    later.disabled = end === weeks.length;
    positionPreview();
    if (selectedWeek === null) {
      $("[data-week-summary]").textContent = dateSpan(weeks[first].days[0].date, weeks[end - 1].days.at(-1).date);
    }
  }

  scroller.addEventListener("scroll", showVisibleWeeks, { passive: true });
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
  let calendarDays = [];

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
      gapContext(index)
    ].filter(Boolean).join(". "));
    const star = svgElement("svg", { viewBox: "0 0 20 20", "aria-hidden": "true", focusable: "false" });
    star.append(svgElement("path", { d: "M10 1 12.7 7 19.3 7.7 14.3 12.2 15.7 18.7 10 15.3 4.3 18.7 5.7 12.2 .7 7.7 7.3 7Z" }));
    cell.append(star);
    return cell;
  }

  // Position outside the scrolling plots, keeping the pointer on the date
  // even when the title has to move away from the edge of a narrow screen.
  function positionPreview() {
    if (preview.hidden || body.hidden || selectedDay === null) return;
    const box = preview.parentElement.getBoundingClientRect();
    const star = cells[selectedDay].getBoundingClientRect();
    const center = star.left + star.width / 2 - box.left;
    if (center < 34 || center > box.width) return inspectLog(null);
    const left = Math.max(-8, Math.min(center - preview.offsetWidth / 2, box.width - preview.offsetWidth + 8));
    const space = preview.offsetHeight + 16;
    const lowerRows = star.top > calendar.getBoundingClientRect().top + calendar.clientHeight * .6;
    const below = star.top < space || (lowerRows && star.bottom + space < window.innerHeight);
    preview.classList.toggle("below", below);
    preview.style.left = left + "px";
    preview.style.top = (below ? star.bottom + 9 : star.top - preview.offsetHeight - 9) - box.top + "px";
    preview.style.setProperty("--pin", center - left + "px");
  }

  function previewPost(index) {
    const date = calendarDays[index]?.date;
    const posts = postsByDate.get(date);
    preview.hidden = !posts;
    if (!posts) return;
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
  // second tap on the same star follows the original link.
  let previewTap = null;
  calendar.addEventListener("pointerdown", event => {
    const star = event.target.closest("a.published");
    previewTap = event.pointerType === "touch" && star !== cells[selectedDay] ? star : null;
  });
  calendar.addEventListener("click", event => {
    const star = event.target.closest(".published");
    if (star && star === previewTap && event.detail) event.preventDefault();
    previewTap = null;
  });
  document.addEventListener("pointerdown", event => {
    if (!preview.hidden && !preview.contains(event.target) && !calendar.contains(event.target)) inspectLog(null);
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
      part("strong", "", rate), rate === "1.0" ? " gym day per week" : " gym days per week",
      part("span", "", " · " + year + " average")
    );
    average.title = visits + " of " + known.length + " days · " + dateSpan(known[0].date, known.at(-1).date);
  }

  function renderLog() {
    if (body.hidden || logRenderedFor === rows) return;
    // Load the entire strip before the first swipe, including offscreen stations.
    stations.forEach(station => { station.querySelector("img").loading = "eager"; });
    const atEnd = !logRenderedFor || scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2;
    const count = rows.reduce((sum, row) => sum + (row.sessions ?? 0), 0);
    const trained = rows.filter(row => row.sessions > 0).length;
    const unknown = rows.filter(row => row.sessions === null).length;
    $("[data-log-summary]").replaceChildren(
      part("strong", "", number(count)), count === 1 ? " session on " : " sessions on ",
      part("strong", "", number(trained)), trained === 1 ? " day" : " days",
      unknown ? " · " + number(unknown) + " days unavailable" : ""
    );
    renderWeeklyAverage();
    // Project the two-on, one-off routine backwards from the first logged
    // pair. Only the calendar and weekly bars consume these estimates.
    const extra = firstPost && firstPost < rows[0].date
      ? (stamp(rows[0].date) - stamp(firstPost)) / DAY : 0;
    const estimates = Array.from({ length: extra }, (_, i) => ({
      date: day(stamp(firstPost) + i * DAY), estimated: true,
      sessions: (extra - i) % 3 === 1 ? 0 : 1
    }));
    calendarDays = estimates.concat(rows);
    body.querySelector("[data-routine-note]").hidden = !extra;
    body.querySelector("[data-first-entry]").textContent = dateLabel(rows[0].date, true);
    preview.hidden = true;
    const offset = new Date(stamp(calendarDays[0].date)).getUTCDay();
    const total = Math.ceil((offset + calendarDays.length) / 7);
    weeks = Array.from({ length: total }, (_, index) => {
      const from = index * 7 - offset;
      const days = calendarDays.slice(Math.max(0, from), from + 7);
      const sessions = days.every(row => finite(row.sessions))
        ? days.reduce((sum, row) => sum + row.sessions, 0) : null;
      return { days, sessions, estimated: days.some(row => row.estimated), from: Math.max(0, from) };
    });
    const top = Math.max(6, ...weeks.map(week => week.sessions));
    const middle = Math.round(top / 2);
    scroller.style.setProperty("--week-count", total);
    const labels = part("div", "weekday-labels log-axis");
    ["Sun", "", "Tue", "", "Thu", "", "Sat"].forEach(label => labels.append(part("span", "", label)));
    const ticks = part("div", "week-ticks log-axis");
    for (const n of [top, middle, 0]) {
      const tick = part("span", "", n);
      tick.style.bottom = 100 * n / top + "%";
      ticks.append(tick);
    }
    const grid = part("div", "log-columns");
    const histogram = part("div", "log-columns histogram");
    histogram.style.setProperty("--middle", 100 * middle / top + "%");
    let lastLabel = -6;
    cells = [];
    weeks.forEach((week, index) => {
      const column = part("div", "week-column");
      const bar = part("div", "week-bar");
      column.dataset.week = bar.dataset.week = index;
      const delay = Math.round(index / total * 410) + "ms";
      column.style.setProperty("--delay", delay);
      bar.style.setProperty("--delay", delay);
      const month = week.days.find(row => row.date.endsWith("-01"));
      if (month && index - lastLabel >= 4 && index < total - 2) {
        const january = month.date.slice(5, 7) === "01";
        const label = new Date(stamp(month.date)).toLocaleString("en-US", { month: "short", timeZone: "UTC" });
        column.append(part("span", "month-label", january ? label + " ’" + month.date.slice(2, 4) : label));
        lastLabel = index;
      }
      week.days.forEach((row, i) => {
        const posts = postsByDate.get(row.date);
        const cell = posts ? postCell(week.from + i, posts) : part("div", "log-day");
        cell.dataset.index = week.from + i;
        cell.style.gridRow = 1 + new Date(stamp(row.date)).getUTCDay();
        if (row.estimated) cell.classList.add("estimated");
        if (row.sessions === null) cell.classList.add("unknown");
        else if (row.sessions) cell.classList.add("trained");
        cells.push(cell);
        column.append(cell);
      });
      if (week.estimated) bar.classList.add("estimated");
      if (week.sessions === null) bar.classList.add("unknown");
      else bar.style.setProperty("--height", 100 * week.sessions / top + "%");
      grid.append(column);
      histogram.append(bar);
      week.column = column;
      week.bar = bar;
    });
    if (!logRenderedFor) {
      grid.classList.add("enter");
      histogram.classList.add("enter");
    }
    calendar.replaceChildren(labels, grid);
    bars.replaceChildren(ticks, histogram);
    gaps.forEach(gap => {
      // Shade only the affected fraction of each week, underneath its session count.
      const start = extra + gap.from;
      const band = part("span", "week-gap");
      band.style.left = 100 * (offset + start) / (7 * total) + "%";
      band.style.width = 100 * gap.count / (7 * total) + "%";
      histogram.append(band);
    });
    if (atEnd) scroller.scrollLeft = scroller.scrollWidth;
    logRenderedFor = rows;
    inspectLog(null);
  }

  function weekForDay(index) {
    return Number(cells[index].parentElement.dataset.week);
  }

  function revealWeek(index) {
    const rect = weeks[index].column.getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    const left = viewport.left + 34;
    if (rect.left < left) scroller.scrollBy({ left: rect.left - left, behavior: "instant" });
    else if (rect.right > viewport.right) scroller.scrollBy({ left: rect.right - viewport.right, behavior: "instant" });
  }

  function inspectLog(index, weekIndex = index === null ? null : weekForDay(index)) {
    if (!weeks.length) return;
    const row = calendarDays[index];
    const week = weeks[weekIndex];
    const previous = weeks[selectedWeek];
    previous?.column.classList.remove("inspecting");
    previous?.bar.classList.remove("inspecting");
    cells[selectedDay]?.classList.remove("inspecting");
    if (cells[selectedDay]?.hasAttribute("aria-expanded")) cells[selectedDay].setAttribute("aria-expanded", "false");
    selectedDay = index;
    selectedWeek = weekIndex;
    week?.column.classList.add("inspecting");
    week?.bar.classList.add("inspecting");
    cells[index]?.classList.add("inspecting");
    if (week) {
      const span = dateSpan(week.days[0].date, week.days.at(-1).date);
      const total = finite(week.sessions) ? sessionsLabel(week.sessions) + (week.estimated ? " (est.)" : "") : "Unavailable";
      $("[data-week-summary]").textContent = span + " · " + total;
    }
    const date = $("[data-log-date]");
    const detail = $("[data-log-detail]");
    if (!row && !week) {
      showVisibleWeeks();
      const last = rows.findLast(day => day.sessions > 0);
      date.textContent = last ? "Last trained · " + dateLabel(last.date, true) : "No workouts yet";
      detail.textContent = last ? logDetail([last]) : "";
    } else {
      date.textContent = row ? dateLabel(row.date, true) : "Week of " + dateLabel(week.days[0].date, true);
      detail.textContent = logDetail(row ? [row] : week.days);
    }
    previewPost(index);
    const description = date.textContent + ". " + detail.textContent;
    const postLabel = cells[index]?.getAttribute("aria-label");
    calendar.setAttribute("aria-label", (postLabel ? postLabel + ". " + detail.textContent : description) + ". Use arrow keys to explore days and weeks.");
    bars.setAttribute("aria-label", description + ". Use left and right arrows to explore weeks.");
  }

  function logDetail(days) {
    const sum = key => days.every(row => finite(row[key])) ? days.reduce((total, row) => total + row[key], 0) : null;
    const sessions = sum("sessions");
    if (sessions === null) return "Log unavailable";
    if (days.some(row => row.estimated)) {
      const label = days.length === 1 ? (sessions ? "Trained" : "Skipped") : sessionsLabel(sessions);
      return label + " · Estimated";
    }
    if (!sessions) return days[0].gap ? "Skipped · " + days[0].gap.count + "-day gap" : "Skipped";
    const values = [sessionsLabel(sessions)];
    const sets = sum("working_sets");
    const minutes = sum("minutes");
    const volume = sum("volume_lb");
    if (sets !== null) values.push(number(sets) + " sets");
    if (minutes !== null) values.push(number(minutes) + " min");
    if (volume !== null) values.push(number(volume) + " lb");
    if (days.length === 1 && days[0].gap) values.push(days[0].gap.count + "-day gap");
    return values.join(" · ");
  }

  for (const plot of [calendar, bars]) {
    const daily = plot === calendar;
    function inspectTarget(event) {
      const target = event.target.closest(daily ? "[data-index]" : "[data-week]");
      if (!target) return;
      if (daily) {
        const index = Number(target.dataset.index);
        if (event.type === "focusin") revealWeek(weekForDay(index));
        if (index !== selectedDay) inspectLog(index);
        if (event.type === "click" && target.type === "button") preview.querySelector("a")?.focus({ preventScroll: true });
      } else inspectLog(null, Number(target.dataset.week));
    }
    plot.addEventListener("pointerover", event => { if (event.pointerType === "mouse") inspectTarget(event); });
    plot.addEventListener("click", inspectTarget);
    if (daily) plot.addEventListener("focusin", inspectTarget);
    plot.addEventListener("pointerleave", event => {
      if (event.pointerType === "mouse" && !preview.contains(event.relatedTarget)) inspectLog(null);
    });
    plot.addEventListener("focusout", event => {
      if (!preview.contains(event.relatedTarget) && !plot.contains(event.relatedTarget)) inspectLog(null);
    });
    plot.addEventListener("keydown", event => {
      if (event.key === "Escape") return inspectLog(null);
      if (daily && event.key === "Enter" && event.target === calendar) {
        cells[selectedDay]?.click();
        return;
      }
      const last = (daily ? calendarDays : weeks).length - 1;
      const index = (daily ? selectedDay : selectedWeek) ?? last;
      const step = daily ? 7 : 1;
      const targets = { ArrowLeft: index - step, ArrowRight: index + step, Home: 0, End: last };
      if (daily) Object.assign(targets, { ArrowUp: index - 1, ArrowDown: index + 1 });
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const next = Math.max(0, Math.min(last, targets[event.key]));
      revealWeek(daily ? weekForDay(next) : next);
      if (daily) {
        calendar.focus({ preventScroll: true });
        inspectLog(next);
      } else inspectLog(null, next);
    });
  }

  function normalize(data) {
    if (![1, 2].includes(data.schema_version) || !Array.isArray(data.daily) || data.daily.length > 12000) throw new Error("Invalid lifting summary");
    if (!Number.isFinite(Date.parse(data.generated_at))) throw new Error("Invalid publication time");
    const seen = new Set();
    const clean = data.daily.map(row => {
      if (!row || !validDate(row.date) || seen.has(row.date)) throw new Error("Invalid daily history");
      seen.add(row.date);
      const result = { date: row.date };
      ["sessions", "working_sets", "minutes"].forEach(key => { result[key] = finite(row[key]) ? row[key] : null; });
      result.volume_lb = pounds(row.volume_kg);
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
  function windowRows() {
    const { start, end } = rangeWindow(range);
    return { rows: rows.filter(row => row.date >= start), start, end };
  }
  function trainingSeries(history) {
    const series = [];
    let average = null;
    const alpha = 2 / (7 + 1);
    history.forEach(row => {
      if ((row.gap && !row.sessions) || !finite(row.sessions) || !finite(row.volume_lb)) {
        series.push({ ...row, volume_lb: null, trend_lb: null });
      } else if (row.sessions > 0) {
        average = average === null ? row.volume_lb : alpha * row.volume_lb + (1 - alpha) * average;
        series.push({ ...row, trend_lb: average });
      }
      // Rest days do not age the EMA. Missing days split paths but retain its prior state.
    });
    return series;
  }
  function svgElement(tag, attrs = {}, text = null) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== null) element.textContent = text;
    return element;
  }
  function writeTotals(window, date = null) {
    $("[data-lifting-period]").textContent = date
      ? `${dateLabel(date, true)} · Daily totals`
      : `${dateLabel(window.start, true)} – ${dateLabel(window.end, true)} · Period totals`;
    const visible = date ? window.rows.filter(row => row.date === date) : window.rows;
    KEYS.forEach(key => {
      const measured = visible.filter(row => finite(row[key]));
      const value = measured.length ? measured.reduce((sum, row) => sum + row[key], 0) : null;
      const label = $(`[data-lifting-value="${key}"]`);
      label.textContent = number(value, key === "volume_lb" ? 1 : 0);
      label.title = key === "volume_lb" && finite(value) ? `${number(value, 2)} lb` : number(value);
      $(`[data-lifting-coverage="${key}"]`).textContent = date
        ? measured.length ? "" : "No measurement"
        : measured.length < visible.length ? `${measured.length}/${visible.length} days recorded` : "";
    });
  }
  function writeVolumeTrend(points, date) {
    const observed = points.filter(row => finite(row.trend_lb));
    const eligible = date ? observed.filter(row => row.date <= date) : observed;
    const first = observed[0];
    const last = date ? observed.find(row => row.date === date) : observed[observed.length - 1];
    let percent = null;
    if (eligible.length >= 2 && last) {
      if (first.trend_lb > 0) percent = 100 * (last.trend_lb - first.trend_lb) / first.trend_lb;
      else if (last.trend_lb === 0) percent = 0;
    }
    const node = $("[data-lifting-trend]");
    const magnitude = Number.isFinite(percent) ? Math.round(Math.abs(percent) * 10) / 10 : null;
    const direction = magnitude === null ? "unavailable" : magnitude === 0 ? "flat" : percent > 0 ? "up" : "down";
    node.dataset.direction = direction;
    let description;
    if (direction === "unavailable") {
      node.textContent = "–";
      description = "7-training-day EMA percentage change unavailable: missing measurements, fewer than two training days, or a zero starting value.";
    } else {
      const label = magnitude.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      node.textContent = direction === "flat" ? "0.0%" : `${direction === "up" ? "↑ +" : "↓ −"}${label}%`;
      description = `7-training-day EMA ${direction === "flat" ? "unchanged" : `${direction} ${label}%`}, ${dateLabel(first.date, true)} to ${dateLabel(last.date, true)}.`;
    }
    node.title = description;
    node.setAttribute("aria-label", description);
    return description;
  }
  function inspect(date) {
    if (!geometry) return;
    const { svg, line, dot, window, points, x, y, description } = geometry;
    const row = points.find(item => item.date === date);
    selected = row ? date : null;
    date = selected;
    const valid = finite(row?.volume_lb);
    let detail = valid ? number(row.volume_lb, 1) + " lb" : "No measurement";
    if (row?.sessions === 0) detail = "Skipped";
    writeTotals(window, date);
    const trendDescription = writeVolumeTrend(points, date);
    line.setAttribute("visibility", date ? "visible" : "hidden");
    dot.setAttribute("visibility", date && valid ? "visible" : "hidden");
    if (date) {
      line.setAttribute("x1", x(date));
      line.setAttribute("x2", x(date));
      if (valid) { dot.setAttribute("cx", x(date)); dot.setAttribute("cy", y(row.volume_lb)); }
    }
    const accessible = (date ? `${dateLabel(date, true)}. Sessions: ${number(row.sessions)}. Working sets: ${number(row.working_sets)}. External-load volume: ${detail}. 7-training-day trend: ${finite(row.trend_lb) ? `${number(row.trend_lb, 1)} lb` : "No measurement"}.` : description) + ` ${trendDescription}`;
    if (row?.sessions === 0) $("[data-lifting-period]").textContent = dateLabel(date, true) + " · Skipped";
    svg.setAttribute("aria-label", accessible);
    chart.setAttribute("aria-label", `${accessible} Use left and right arrows to inspect days, Home and End to jump, and Escape to clear.`);
  }
  function renderChart(window) {
    if (body.hidden || !chart.clientWidth || !$(".volume-disclosure").open) return;
    renderedWidth = chart.clientWidth;
    const width = Math.max(200, renderedWidth);
    const height = 154;
    const pad = { left: 4, right: 4, top: 20, bottom: 23 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;
    const series = trainingSeries(rows).filter(row => row.date >= window.start && row.date <= window.end);
    const byDay = new Map(series.map(row => [row.date, row]));
    const points = window.rows.map(row => byDay.get(row.date) || { ...row, volume_lb: null });
    const measured = points.filter(row => finite(row.volume_lb));
    const missing = window.rows.filter(row => !finite(row.sessions) || !finite(row.volume_lb)).length;
    const emptyDays = window.rows.filter(row => row.sessions === 0 && finite(row.volume_lb)).length;
    const max = Math.max(1, ...measured.flatMap(row => [row.volume_lb, row.trend_lb]));
    const duration = stamp(window.end) - stamp(window.start);
    const x = date => duration ? pad.left + (stamp(date) - stamp(window.start)) / duration * plotWidth : width / 2;
    const y = value => pad.top + plotHeight * (1 - value / max);
    const description = `External-load volume per training day in pounds, ${dateLabel(window.start, true)} to ${dateLabel(window.end, true)}. ${measured.length} measured training days; ${missing} days missing measurements; ${emptyDays} days without logged sessions. The seven-training-day moving average uses prior history. Missing measurements and training gaps interrupt the trend line. A workout inside a gap still appears as a dot.`;
    const svg = svgElement("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": description });
    shadeGaps(svg, window, x, pad, height, width);
    svg.append(svgElement("line", { class: "lifting-axis", x1: pad.left, x2: width - pad.right, y1: y(0), y2: y(0) }));
    svg.append(svgElement("text", { class: "lifting-axis-label", x: pad.left, y: height - 3 }, dateLabel(window.start, window.start.slice(0, 4) !== window.end.slice(0, 4))));
    if (window.start !== window.end) svg.append(svgElement("text", { class: "lifting-axis-label", x: width - pad.right, y: height - 3, "text-anchor": "end" }, dateLabel(window.end, window.start.slice(0, 4) !== window.end.slice(0, 4))));
    if (measured.length) {
      svg.append(svgElement("text", { class: "lifting-axis-label", x: pad.left, y: 10 }, `${number(max, max < 10 ? 1 : 0)} lb`));
      let segment = [];
      const flush = () => {
        if (segment.length > 1) {
          const path = segment.map((row, i) => (i ? "L" : "M") + x(row.date) + "," + y(row.trend_lb));
          svg.append(svgElement("path", { class: "lifting-trend", d: path.join(" ") }));
        } else if (segment.length === 1) {
          const row = segment[0];
          svg.append(svgElement("circle", { class: "lifting-trend", cx: x(row.date), cy: y(row.trend_lb), r: 2.5 }));
        }
        segment = [];
      };
      series.forEach(row => { if (finite(row.volume_lb)) segment.push(row); else flush(); });
      flush();
      measured.forEach(row => svg.append(svgElement("circle", { class: "lifting-dot", cx: x(row.date), cy: y(row.volume_lb), r: 2.4 })));
    } else svg.append(svgElement("text", { class: "lifting-empty", x: width / 2, y: height / 2, "text-anchor": "middle" }, missing ? "No measured training days" : "No workouts in this period"));
    const line = svgElement("line", { class: "lifting-hover-line", y1: pad.top, y2: y(0), visibility: "hidden" });
    const dot = svgElement("circle", { class: "lifting-hover-dot", r: 3.5, visibility: "hidden" });
    svg.append(line, dot);
    chart.replaceChildren(svg);
    geometry = { svg, line, dot, window, points, x, y, width, pad, plotWidth, description };
    inspect(points.some(row => row.date === selected) ? selected : null);
  }
  function inspectStrength(date) {
    strengthSelected = date;
    if (!strengthGeometry) return;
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
    if (!strengthChart) return;
    const window = rangeWindow(strengthRange);
    if (!window.start) return;
    showStation(exercise);
    panel.querySelectorAll("[data-strength-range]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.strengthRange === strengthRange)));
    $("[data-strength-period]").textContent = dateSpan(window.start, window.end);
    bestButton.hidden = true;
    $(".strength-note").hidden = true;
    const item = strength.find(item => item.key === exercise);
    $("[data-strength-variant]").textContent = item?.variant || $("[aria-selected='true'][data-strength-tab]").textContent;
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
    if (body?.hidden || !strengthChart.clientWidth) return;
    strengthWidth = strengthChart.clientWidth;
    const width = Math.max(200, strengthWidth), height = 180;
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
      $(".strength-note").hidden = false;
      $("[data-ema-note]").hidden = !curves.length;
      $("[data-gap-note]").hidden = !svg.querySelector(".lifting-gap");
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
    strengthGeometry = { item, points, svg, line, dot, x, y, width, pad, plotWidth, window, description };
    inspectStrength(points.some(point => point.date === strengthSelected) ? strengthSelected : null);
  }
  function chooseExercise(key) {
    if (!EXERCISES.includes(key) || exercise === key) return;
    exercise = key;
    strengthSelected = null;
    if (rows.length) renderStrength();
    if (reducedMotion.matches) return;
    const options = { duration: 400, easing: "cubic-bezier(.2,.8,.2,1)" };
    $(".strength-readout").animate([{ opacity: .25, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], options);
    strengthChart.querySelectorAll(".strength-point, .strength-ring").forEach(point => {
      const delay = 180 * point.cx.baseVal.value / strengthChart.clientWidth;
      point.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }],
        { ...options, delay, fill: "backwards" });
    });
  }
  function strengthPointer(event) {
    if (!strengthGeometry?.points.length) return;
    const { svg, width, pad, plotWidth, window, points } = strengthGeometry;
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width) return;
    const pixel = (event.clientX - bounds.left) * width / bounds.width;
    const fraction = Math.max(0, Math.min(1, (pixel - pad.left) / plotWidth));
    const target = stamp(window.start) + fraction * (stamp(window.end) - stamp(window.start));
    const closest = points.reduce((best, point) => Math.abs(stamp(point.date) - target) < Math.abs(stamp(best.date) - target) ? point : best);
    const exact = day(stamp(window.start) + Math.round((target - stamp(window.start)) / DAY) * DAY);
    const near = Math.abs(strengthGeometry.x(closest.date) - pixel) <= 7;
    const row = rows[(stamp(exact) - stamp(rows[0].date)) / DAY];
    const date = near && row && finite(row.sessions) && (!row.gap || row.sessions > 0) ? closest.date : exact;
    if (date !== strengthSelected) inspectStrength(date);
  }
  function render() {
    if (!publication) return;
    $("[data-lifting-content]").hidden = !rows.length;
    if (!rows.length) {
      geometry = null;
      selected = null;
      chart.replaceChildren();
      strengthGeometry = null;
      strengthSelected = null;
      strengthChart?.replaceChildren();
      return;
    }
    renderLog();
    const window = windowRows();
    panel.querySelectorAll("[data-lifting-range]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.liftingRange === range)));
    writeTotals(window);
    renderChart(window);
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
  function pointer(event) {
    if (!geometry?.points.length) return;
    const bounds = geometry.svg.getBoundingClientRect();
    if (!bounds.width) return;
    const pixel = (event.clientX - bounds.left) * geometry.width / bounds.width;
    const fraction = Math.max(0, Math.min(1, (pixel - geometry.pad.left) / geometry.plotWidth));
    const index = Math.round(fraction * (geometry.points.length - 1));
    if (selected !== geometry.points[index].date) inspect(geometry.points[index].date);
  }
  $(".volume-disclosure").addEventListener("toggle", event => {
    if (event.target.open && rows.length) renderChart(windowRows());
  });
  bestButton.addEventListener("click", () => {
    inspectStrength(bestButton.dataset.date);
  });
  panel.querySelectorAll("[data-lifting-range]").forEach(button => button.addEventListener("click", () => { range = button.dataset.liftingRange; selected = null; render(); }));
  panel.querySelectorAll("[data-strength-range]").forEach(button => button.addEventListener("click", () => {
    strengthRange = button.dataset.strengthRange;
    strengthSelected = null;
    renderStrength();
  }));
  $("[data-lifting-retry]").addEventListener("click", load);
  chart.addEventListener("pointermove", pointer, { passive: true });
  chart.addEventListener("pointerdown", pointer, { passive: true });
  chart.addEventListener("pointerleave", event => { if (event.pointerType !== "touch") inspect(null); });
  chart.addEventListener("pointercancel", () => inspect(null));
  chart.addEventListener("focus", () => {
    if (geometry?.points.length && !selected) inspect(geometry.points.at(-1).date);
  });
  chart.addEventListener("blur", () => inspect(null));
  chart.addEventListener("keydown", event => {
    const points = geometry?.points;
    if (!points?.length || !["ArrowLeft", "ArrowRight", "Home", "End", "Escape"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Escape") return inspect(null);
    const index = selected ? points.findIndex(row => row.date === selected) : points.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? points.length - 1 : Math.max(0, Math.min(points.length - 1, index + (event.key === "ArrowLeft" ? -1 : 1)));
    inspect(points[next].date);
  });
  document.addEventListener("pointerdown", event => { if (!chart.contains(event.target)) inspect(null); }, { passive: true });
  panel.querySelectorAll("[data-strength-tab]").forEach(button => {
    button.addEventListener("click", () => chooseExercise(button.dataset.strengthTab));
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = EXERCISES.indexOf(exercise);
      const next = event.key === "Home" ? 0 : event.key === "End" ? EXERCISES.length - 1 : (index + (event.key === "ArrowLeft" ? -1 : 1) + EXERCISES.length) % EXERCISES.length;
      chooseExercise(EXERCISES[next]);
      $(`[data-strength-tab="${EXERCISES[next]}"]`).focus();
    });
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
    document.addEventListener("pointerdown", event => { if (!strengthChart.contains(event.target) && !bestButton.contains(event.target)) inspectStrength(null); }, { passive: true });
  }
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      if (!publication || body.hidden || !rows.length) return;
      if (chart.clientWidth !== renderedWidth) renderChart(windowRows());
      if (strengthChart.clientWidth !== strengthWidth) renderStrength();
    });
    observer.observe(chart);
    new ResizeObserver(showVisibleWeeks).observe(scroller);
    if (strengthChart) observer.observe(strengthChart);
  }
  window.setInterval(freshness, 60000);
  window.setInterval(() => { if (!document.hidden && !body?.hidden) load(); }, 5 * 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !body?.hidden) load(); });
  document.addEventListener("site:sectionchange", event => {
    if (event.detail?.section === "body") {
      render();
      if (!document.hidden) load();
    } else if (!preview.hidden) inspectLog(null);
  });
  if (!body.hidden) load();
})();
