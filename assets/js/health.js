/* Public daily summaries only. WHOOP credentials never reach the browser. */
(function () {
  "use strict";
  const DAY = 86400000;
  const METRICS = {
    sleep_performance: { label: "Sleep score", unit: "%", digits: 0, bounds: [0, 100] },
    recovery: { label: "Recovery", unit: "%", digits: 0, bounds: [0, 100] },
    strain: { label: "Daily strain", unit: "/ 21", digits: 1, bounds: [0, 21] },
    resting_hr: { label: "Resting heart rate", unit: "bpm", digits: 0 },
    workout_minutes: { label: "Workout time", unit: "min", digits: 0 },
    steps: { label: "Steps", unit: "", digits: 0 }
  };
  const RANGE_DAYS = { W: 7, M: 30 };
  const EMA_SPANS = { W: 3, M: 7, ALL: 14 };
  const validValue = value => typeof value === "number" && Number.isFinite(value);
  const timestamp = date => Date.parse(`${date}T00:00:00Z`);
  const isoDay = value => new Date(value).toISOString().slice(0, 10);
  function validDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(timestamp(value)) && isoDay(timestamp(value)) === value;
  }
  function normalizeDaily(rows) {
    if (!Array.isArray(rows)) throw new Error("Daily measurements are missing.");
    const seen = new Set();
    return rows.filter(row => row && validDate(row.date)).map(row => {
      if (seen.has(row.date)) throw new Error("Duplicate daily measurement.");
      seen.add(row.date);
      const clean = { date: row.date, cycle_complete: row.cycle_complete };
      Object.keys(METRICS).forEach(key => { clean[key] = validValue(row[key]) ? row[key] : null; });
      // A timer left running for half a day or longer is a missing duration.
      // Filter just this metric before any statistics, drawing or inspection.
      if (clean.workout_minutes < 0 || clean.workout_minutes >= 12 * 60) clean.workout_minutes = null;
      return clean;
    }).sort((a, b) => a.date.localeCompare(b.date));
  }
  function selectRange(rows, range) {
    if (range !== "ALL" && !RANGE_DAYS[range]) throw new Error("Unknown chart range.");
    if (!rows.length) return { rows: [], start: null, end: null, days: 0 };
    const end = rows[rows.length - 1].date;
    const start = range === "ALL" ? rows[0].date : isoDay(timestamp(end) - (RANGE_DAYS[range] - 1) * DAY);
    return { rows: rows.filter(row => row.date >= start && row.date <= end), start, end, days: Math.round((timestamp(end) - timestamp(start)) / DAY) + 1 };
  }
  function metricSummary(rows, key) {
    const observations = rows.filter(row => validValue(row[key]));
    const values = observations.map(row => row[key]);
    return {
      count: values.length, observations,
      mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
      min: values.length ? Math.min(...values) : null,
      max: values.length ? Math.max(...values) : null
    };
  }
  function splitSegments(rows, key) {
    const segments = [];
    let segment = [];
    let previous = null;
    rows.forEach(row => {
      if (!validValue(row[key]) || (previous !== null && timestamp(row.date) - previous > DAY)) {
        if (segment.length) segments.push(segment);
        segment = [];
      }
      if (validValue(row[key])) segment.push(row);
      previous = timestamp(row.date);
    });
    if (segment.length) segments.push(segment);
    return segments;
  }
  function emaSeries(rows, key, span) {
    if (!Number.isFinite(span) || span < 1) throw new Error("Invalid EMA span.");
    const alpha = 2 / (span + 1);
    let previous = null;
    let previousDate = null;
    return rows.map(row => {
      if (!validValue(row[key])) return { date: row.date, value: null };
      if (previous === null) previous = row[key];
      else {
        const elapsed = Math.max(1, Math.round((timestamp(row.date) - timestamp(previousDate)) / DAY));
        const weight = 1 - Math.pow(1 - alpha, elapsed);
        previous += weight * (row[key] - previous);
      }
      previousDate = row.date;
      return { date: row.date, value: previous };
    });
  }
  function emaTrend(series, window, selectedDate = null) {
    const observed = series.filter(row => row.date >= window.start && row.date <= window.end && validValue(row.value));
    const eligible = selectedDate ? observed.filter(row => row.date <= selectedDate) : observed;
    const first = observed[0];
    const last = selectedDate ? observed.find(row => row.date === selectedDate) : observed[observed.length - 1];
    let percent = null;
    if (eligible.length >= 2 && first && last) {
      if (first.value !== 0) percent = 100 * (last.value - first.value) / Math.abs(first.value);
      else if (last.value === 0) percent = 0;
    }
    const magnitude = validValue(percent) ? Math.round(Math.abs(percent) * 10) / 10 : null;
    return {
      percent, magnitude, direction: magnitude === null ? "unavailable" : magnitude === 0 ? "flat" : percent > 0 ? "up" : "down",
      startDate: first?.date ?? null, endDate: last?.date ?? null,
      startValue: first?.value ?? null, endValue: last?.value ?? null
    };
  }
  function indicatorDirection(key, direction) {
    if (key !== "resting_hr") return direction;
    return direction === "up" ? "down" : direction === "down" ? "up" : direction;
  }
  function cardModels(rows, history = rows) {
    return Object.entries(METRICS).map(([key, metric]) => {
      const summary = metricSummary(rows, key);
      const provisional = ["strain", "steps"].includes(key) && summary.observations.some(row => row.cycle_complete === false);
      const pulse = key === "resting_hr" ? heartbeatModel(history) : null;
      const detail = key === "resting_hr"
        ? pulse ? `Recorded · ${formatDate(pulse.date)}` : "No recorded pulse"
        : summary.count ? `Average · ${summary.count} ${summary.count === 1 ? "day" : "days"}${provisional ? " · ongoing cycle" : ""}` : "No observations";
      const value = key === "resting_hr" ? pulse?.bpm ?? null : summary.mean;
      const displayValue = key === "resting_hr" && pulse ? String(pulse.bpm) : formatValue(value, key, false);
      return { key, label: metric.label, value, displayValue, detail, summary };
    });
  }
  function inspectionModel(model, row, date) {
    if (!date) return model;
    const value = row && validValue(row[model.key]) ? row[model.key] : null;
    const displayValue = model.key === "resting_hr" && validValue(value) ? String(value) : formatValue(value, model.key, false);
    let detail = `${formatDate(date, true)}${value === null ? " · No measurement" : ""}`;
    const ongoing = value !== null && ["strain", "steps"].includes(model.key) && row.cycle_complete === false;
    if (ongoing) detail += " · ongoing cycle";
    return { ...model, value, displayValue, detail, date, ongoing };
  }
  function heartbeatModel(rows) {
    const latest = rows.reduce((selected, row) => {
      if (!row || !validDate(row.date) || !validValue(row.resting_hr) || row.resting_hr <= 0 || row.resting_hr > 300) return selected;
      return !selected || row.date > selected.date ? row : selected;
    }, null);
    return latest ? { date: latest.date, bpm: latest.resting_hr, periodSeconds: 60 / latest.resting_hr } : null;
  }
  // Reuse formatters across all six readouts when the playhead crosses a day.
  const numbers = [0, 1].map(digits => new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  }));
  const dates = [false, true].map(year => new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: year ? "numeric" : undefined, timeZone: "UTC"
  }));
  function formatValue(value, key, includeUnit = true) {
    if (!validValue(value)) return "–";
    const metric = METRICS[key];
    const number = numbers[metric.digits].format(value);
    return includeUnit && metric.unit ? `${number}${metric.unit === "%" ? "" : " "}${metric.unit}` : number;
  }
  function formatDate(date, year = false) {
    return dates[year ? 1 : 0].format(timestamp(date));
  }
  function formatSpan(start, end) {
    if (!start || !end) return "No measurements yet";
    return start === end ? formatDate(end, true) : `${formatDate(start, start.slice(0, 4) !== end.slice(0, 4))} – ${formatDate(end, true)}`;
  }
  function publicationState(generatedAt, now = Date.now()) {
    const generated = Date.parse(generatedAt);
    return { valid: Number.isFinite(generated), stale: !Number.isFinite(generated) || now - generated > 3 * 3600000 };
  }
  const page = document.querySelector("[data-health-url]");
  if (!page) return;
  const $ = selector => page.querySelector(selector);
  const vitals = $("#vitals");
  const visible = () => !page.hidden && !vitals.hidden;
  const cards = Array.from(page.querySelectorAll("[data-health-metric]")).filter(card => Object.hasOwn(METRICS, card.dataset.healthMetric));
  const bodyMap = $(".health-body-map");
  const figure = $(".health-figure");
  const NS = "http://www.w3.org/2000/svg";
  let allRows = [];
  let range = "M";
  let publication = null;
  let refreshFailed = false;
  let fetchInFlight = false;
  let resizeTimer;
  let renderedSize = "";
  let connectionFrame = 0;
  let chartNumber = 0;
  let pulseRecordKey;
  const chartStates = new Map();
  function svgEl(tag, attrs = {}, text) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function drawChart(container, rows, model, window) {
    container.replaceChildren();
    const { key, label, summary } = model;
    const width = Math.max(40, Math.round(container.clientWidth || 180));
    const compact = container.clientWidth < 150 || container.clientHeight < 55;
    const height = container.clientHeight;
    const pad = { l: 3, r: 3, t: 8, b: compact ? 6 : 18 };
    const plotWidth = width - pad.l - pad.r;
    const plotHeight = height - pad.t - pad.b;
    const description = `${label}: ${formatValue(summary.mean, key)} average in plotted range, ${summary.count} daily ${summary.count === 1 ? "observation" : "observations"}, ${formatSpan(window.start, window.end)}. Dashed line: ${model.emaSpan}-day exponential moving average.`;
    const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": description });
    if (!summary.count) {
      svg.append(svgEl("text", { x: width / 2, y: height / 2, "text-anchor": "middle", class: "health-svg-empty" }, "No observations"));
    }
    const plottedValues = [...summary.observations.map(row => row[key]), ...model.ema.filter(row => validValue(row.value)).map(row => row.value)];
    let low = plottedValues.length ? Math.min(...plottedValues) : 0;
    let high = plottedValues.length ? Math.max(...plottedValues) : 1;
    if (METRICS[key].bounds) [low, high] = METRICS[key].bounds;
    else {
      const padding = Math.max((high - low) * .2, high === low ? Math.max(Math.abs(high) * .06, .5) : .1);
      low = Math.max(0, low - padding);
      high += padding;
    }
    const start = timestamp(window.start);
    const xAt = index => pad.l + (window.days === 1 ? .5 : index / (window.days - 1)) * plotWidth;
    const x = date => xAt((timestamp(date) - start) / DAY);
    const y = value => pad.t + (1 - (value - low) / (high - low)) * plotHeight;
    const gradientId = `health-area-${++chartNumber}`;
    const defs = svgEl("defs");
    const gradient = svgEl("linearGradient", { id: gradientId, x1: 0, x2: 0, y1: 0, y2: 1 });
    gradient.append(svgEl("stop", { offset: "0%", "stop-color": "var(--health-accent)", "stop-opacity": ".13" }), svgEl("stop", { offset: "100%", "stop-color": "var(--health-accent)", "stop-opacity": "0" }));
    defs.append(gradient);
    svg.append(defs);
    splitSegments(rows, key).forEach(segment => {
      if (segment.length === 1) {
        if (range !== "W") svg.append(svgEl("circle", { cx: x(segment[0].date), cy: y(segment[0][key]), r: 2, class: "health-svg-day-point" }));
        return;
      }
      const path = segment.map((row, i) => `${i ? "L" : "M"}${x(row.date).toFixed(2)},${y(row[key]).toFixed(2)}`).join(" ");
      svg.append(svgEl("path", { d: `${path} L${x(segment[segment.length - 1].date)},${height - pad.b} L${x(segment[0].date)},${height - pad.b} Z`, fill: `url(#${gradientId})` }));
      svg.append(svgEl("path", { d: path, class: "health-svg-line" }));
    });
    splitSegments(model.ema, "value").forEach(segment => {
      if (segment.length < 2) return;
      const path = segment.map((row, i) => `${i ? "L" : "M"}${x(row.date).toFixed(2)},${y(row.value).toFixed(2)}`).join(" ");
      svg.append(svgEl("path", { d: path, class: "health-svg-ema" }));
    });
    if (range === "W") summary.observations.forEach(row => {
      svg.append(svgEl("circle", { cx: x(row.date), cy: y(row[key]), r: 2.5, class: "health-svg-day-point" }));
    });
    if (!compact && window.start === window.end) {
      svg.append(svgEl("text", { x: width / 2, y: height - 3, "text-anchor": "middle", class: "health-svg-label" }, formatDate(window.end)));
    } else if (!compact) {
      svg.append(svgEl("text", { x: pad.l, y: height - 3, class: "health-svg-label" }, formatDate(window.start)));
      svg.append(svgEl("text", { x: width - pad.r, y: height - 3, "text-anchor": "end", class: "health-svg-label" }, formatDate(window.end)));
    }
    const hoverLine = svgEl("line", { y1: pad.t, y2: height - pad.b, class: "health-svg-hover-line", visibility: "hidden" });
    const hoverPoint = svgEl("circle", { r: 3.5, class: "health-svg-hover-point", visibility: "hidden" });
    svg.append(hoverLine, hoverPoint);
    container.append(svg);
    return { svg, description, width, pad, plotWidth, xAt, y, hoverLine, hoverPoint };
  }
  function writeReadout(card, model, transition) {
    const value = card.querySelector("[data-metric-value]");
    if (transition && value.firstChild?.textContent !== model.displayValue) {
      // Crossfade exact readings without displaying invented intermediate numbers.
      const previous = value.cloneNode(true);
      previous.removeAttribute("data-metric-value");
      previous.setAttribute("aria-hidden", "true");
      previous.classList.add("health-value-previous");
      value.before(previous);
      const duration = range === "ALL" ? 80 : 170;
      previous.animate([{ opacity: 1 }, { opacity: 0 }], { duration, fill: "forwards" })
        .onfinish = () => previous.remove();
      value.animate([{ opacity: 0 }, { opacity: 1 }], duration);
    }
    value.textContent = model.displayValue;
    if (validValue(model.value) && METRICS[model.key].unit) {
      const unit = document.createElement("small");
      unit.textContent = METRICS[model.key].unit;
      value.append(unit);
    }
    let detail = model.detail;
    if (model.date) {
      const estimate = model.ema.find(row => row.date === model.date)?.value;
      detail = validValue(estimate) ? model.emaSpan + "-day EMA · " + formatValue(estimate, model.key) : "No measurement";
      if (model.ongoing) detail = "Ongoing cycle";
    }
    card.querySelector("[data-metric-detail]").textContent = detail;
  }
  function writeTrend(card, state, date) {
    const trend = emaTrend(state.model.ema, state.window, date);
    const node = card.querySelector("[data-metric-trend]");
    if (!node) return "";
    const indicator = indicatorDirection(state.model.key, trend.direction);
    node.dataset.direction = indicator;
    const span = state.model.emaSpan;
    let description;
    if (trend.direction === "unavailable") {
      node.textContent = "–";
      description = `${span}-day EMA percentage change unavailable: missing measurements, fewer than two measured days, or a zero starting value.`;
    } else {
      const magnitude = numbers[1].format(trend.magnitude);
      node.textContent = trend.direction === "flat" ? "0.0%" : `${trend.direction === "up" ? "↑" : "↓"} ${magnitude}%`;
      description = `${span}-day EMA ${trend.direction === "flat" ? "unchanged" : `${trend.direction} ${magnitude}%`}, ${formatDate(trend.startDate, true)} to ${formatDate(trend.endDate, true)}.`;
    }
    node.title = description;
    node.setAttribute("aria-label", description);
    return description;
  }
  function setInspection(card, date, transition) {
    const state = chartStates.get(card);
    const readout = inspectionModel(state.model, days.get(displayedDay), date);
    writeReadout(card, readout, transition);
    const trendDescription = writeTrend(card, state, date);
    state.geometry.hoverLine.setAttribute("visibility", date ? "visible" : "hidden");
    state.geometry.hoverPoint.setAttribute("visibility", date && validValue(readout.value) ? "visible" : "hidden");
    const unit = validValue(readout.value) && METRICS[readout.key].unit ? ` ${METRICS[readout.key].unit}` : "";
    const announcement = `${readout.label}: ${readout.displayValue}${unit}. ${readout.detail}. ${trendDescription}`;
    state.container.setAttribute("aria-label", `${announcement} Use left and right arrows to inspect days, Home or End to jump, and Escape to restore the overview.`);
    state.geometry.svg.setAttribute("aria-label", date ? announcement : state.geometry.description);
  }
  const replay = $("[data-replay]");
  const overview = $("[data-overview]");
  const dialArc = $("[data-dial-arc]");
  const dialHand = $("[data-dial-hand]");
  const prev = $('[data-step="-1"]');
  const next = $('[data-step="1"]');
  let period;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let playbackFrame = null;
  const playing = () => playbackFrame !== null;
  let days = new Map();
  let position = null; // Elapsed calendar days, including a fractional day while paused.
  let displayedDay = null;

  // Figure size describes visits in a rolling fortnight, independent of WHOOP's
  // workout timer. An incomplete log gives no evidence for shrinking the figure.
  const athlete = $("[data-athlete]");
  const attendance = $("[data-attendance]");
  const training = new Map();
  let scale = 1;
  let sizeFrame = 0;
  let connections = [];

  function readTraining() {
    training.clear();
    const log = page.trainingDays || [];
    for (let i = 13; i < log.length; i++) {
      const fortnight = log.slice(i - 13, i + 1);
      if (fortnight.some(row => row.sessions === null)) continue;
      const visits = fortnight.filter(row => row.sessions > 0);
      let label = visits.length + (visits.length === 1 ? " gym day" : " gym days");
      if (visits.length && visits.every(row => row.minutes !== null)) {
        const minutes = Math.round(visits.reduce((sum, row) => sum + row.minutes, 0));
        const hours = Math.floor(minutes / 60);
        label += " · " + (hours ? hours + "h " : "") + minutes % 60 + "m";
      }
      training.set(timestamp(log[i].date), { label, scale: .44 + .56 * Math.min(1, visits.length / 8) });
    }
    if (period) displayPosition(position, true);
  }
  page.addEventListener("trainingchange", readTraining);
  readTraining();

  function setScale(value) {
    if (value === scale) return;
    scale = value;
    athlete.setAttribute("transform", "translate(512 768) scale(" + scale + ") translate(-512 -768)");
    positionConnections();
  }

  function sizeAt(cursor) {
    if (cursor === null) return 1;
    const day = Math.floor(cursor);
    const time = timestamp(period.start) + day * DAY;
    const a = training.get(time)?.scale ?? 1;
    const b = training.get(time + DAY)?.scale ?? 1;
    const t = cursor - day;
    return a + (b - a) * t * t * (3 - 2 * t);
  }

  function resizeAthlete(cursor) {
    const target = sizeAt(cursor);
    if (sizeFrame) cancelAnimationFrame(sizeFrame);
    sizeFrame = 0;
    if (playing() || reducedMotion.matches || scale === target) return setScale(target);
    // Ease manual jumps. During playback the same clock drives the figure and dial.
    const start = performance.now(), from = scale;
    function ease(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / 280));
      setScale(progress === 1 ? target : from + (target - from) * (1 - (1 - progress) ** 3));
      sizeFrame = progress < 1 ? requestAnimationFrame(ease) : 0;
    }
    sizeFrame = requestAnimationFrame(ease);
  }

  function drawDial() {
    // A short opening at six o'clock separates the first and last days.
    const ticks = [];
    const count = Math.min(120, period.days);
    for (let i = 0; i < count; i++) {
      const angle = (110 + 320 * i / Math.max(1, count - 1)) * Math.PI / 180;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const radius = i % 7 === 0 ? 512 : 496;
      ticks.push("M" + x * 480 + " " + y * 480 + "L" + x * radius + " " + y * radius);
    }
    $("[data-dial-ticks]").setAttribute("d", ticks.join(" "));
  }

  // Keep the indicators on the plotted segments. Missing days have no connecting line.
  function moveMarkers(position) {
    const angle = 320 * (position ?? 0) / Math.max(1, period.days - 1);
    dialArc.setAttribute("stroke-dasharray", angle + " 360");
    dialHand.style.transform = "rotate(" + angle + "deg)";

    if (position === null) return;
    const left = Math.floor(position);
    const fraction = position - left;
    const a = days.get(left);
    const b = days.get(left + 1);
    for (const { model, geometry } of chartStates.values()) {
      const { hoverLine, hoverPoint, xAt, y } = geometry;
      const x = xAt(position);
      hoverLine.style.transform = "translateX(" + x + "px)";
      const from = a?.[model.key];
      const to = b?.[model.key];
      if (validValue(from) && validValue(to)) {
        hoverPoint.style.transform = "translate(" + x + "px," + y(from + (to - from) * fraction) + "px)";
        hoverPoint.style.opacity = "1";
      } else {
        // Let a lone dot fade at its real location, without traveling over a gap.
        const closest = Math.round(position);
        const value = days.get(closest)?.[model.key];
        if (validValue(value)) {
          hoverPoint.style.transform = "translate(" + xAt(closest) + "px," + y(value) + "px)";
        }
        hoverPoint.style.opacity = String(1 - 2 * Math.abs(position - closest));
      }
    }
  }

  function displayPosition(position, force = false) {
    if (!period) return;
    const index = position === null ? null : Math.round(position);
    // The clock is continuous. Values, trends and pulse always use a real calendar day.
    if (force || index !== displayedDay) {
      const date = index === null ? null : isoDay(timestamp(period.start) + index * DAY);
      const transition = playing() && !force && displayedDay !== null && !reducedMotion.matches;
      displayedDay = index;
      attendance.textContent = date ? training.get(timestamp(date))?.label || "" : "";
      updateHeartbeat(date);
      cards.forEach(card => setInspection(card, date, transition));
      dialHand.setAttribute("visibility", date ? "visible" : "hidden");
      overview.textContent = date ? formatDate(date, true) : "Overview";
      overview.disabled = !date;
      overview.title = date ? "Restore the overview" : "";
      overview.setAttribute("aria-label", date ? overview.textContent + ". Restore overview" : "Overview");
      prev.disabled = index === 0;
      next.disabled = index === period.days - 1;
    }
    resizeAthlete(position);
    moveMarkers(position);
  }

  function updateReplay() {
    const duration = { W: "week", M: "month", ALL: "history" }[range];
    const paused = position !== null && position < period.days - 1;
    replay.disabled = period.days < 2;
    replay.dataset.playing = String(playing());
    $("[data-replay-label]").textContent = playing() ? "Pause" : paused ? "Resume" : "Play " + duration;
  }

  function pausePlayback() {
    if (playing()) {
      cancelAnimationFrame(playbackFrame);
      bodyMap.querySelectorAll(".health-value-previous").forEach(node => node.remove());
      bodyMap.querySelectorAll("[data-metric-value]").forEach(node => {
        node.getAnimations().forEach(animation => animation.finish());
      });
    }
    playbackFrame = null;
    updateReplay();
  }

  function pinDay(index) {
    position = index;
    pausePlayback();
    displayPosition(position);
  }

  function stepDay(direction) {
    const last = period.days - 1;
    if (position === null) return direction === 1 ? 0 : last;
    return Math.max(0, Math.min(last, Math.round(position) + direction));
  }

  replay.addEventListener("click", () => {
    if (playing()) return pausePlayback();
    if (position === null || position >= period.days - 1) position = 0;
    const origin = position;
    const started = performance.now();
    const dayDuration = { W: 1250, M: 550, ALL: 280 }[range];
    function advance(now) {
      const elapsed = Math.max(0, now - started);
      const progress = origin + elapsed / dayDuration;
      const target = reducedMotion.matches ? Math.floor(progress) : progress;
      const nextPosition = Math.min(period.days - 1, target);
      if (nextPosition !== position) {
        position = nextPosition;
        displayPosition(position);
      }
      if (position >= period.days - 1) return pausePlayback();
      playbackFrame = requestAnimationFrame(advance);
    }
    displayPosition(position);
    playbackFrame = requestAnimationFrame(advance);
    updateReplay();
  });
  prev.addEventListener("click", () => pinDay(stepDay(-1)));
  next.addEventListener("click", () => pinDay(stepDay(1)));
  overview.addEventListener("click", () => pinDay(null));
  bodyMap.addEventListener("keydown", event => {
    if (event.key === "Escape") pinDay(null);
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting && playing()) pausePlayback();
    }).observe(bodyMap);
  }

  function highlight(card, active) {
    card.classList.toggle("active", active);
    const key = card.dataset.healthMetric;
    bodyMap.querySelector('[data-body-anchor="' + key + '"]').classList.toggle("active", active);
    bodyMap.querySelector('[data-connector="' + key + '"]')?.classList.toggle("active", active);
  }

  function inspectPointer(card, event) {
    const state = chartStates.get(card);
    if (!state || (playing() && event.type !== "pointerdown")) return;
    const bounds = state.geometry.svg.getBoundingClientRect();
    if (!bounds.width) return;
    const svgX = (event.clientX - bounds.left) * state.geometry.width / bounds.width;
    const fraction = (svgX - state.geometry.pad.l) / state.geometry.plotWidth;
    const index = Math.round(Math.max(0, Math.min(1, fraction)) * (period.days - 1));
    if (event.pointerType === "touch" || event.type === "pointerdown" || event.buttons) pinDay(index);
    else if (index !== displayedDay) displayPosition(index);
  }
  function setupChartInteraction(card) {
    const container = card.querySelector("[data-metric-chart]");
    container.classList.add("health-chart-interactive");
    container.tabIndex = 0;
    container.setAttribute("role", "group");
    card.addEventListener("pointerenter", () => highlight(card, true));
    card.addEventListener("pointerleave", () => highlight(card, false));
    container.addEventListener("pointermove", event => inspectPointer(card, event), { passive: true });
    container.addEventListener("pointerdown", event => inspectPointer(card, event), { passive: true });
    container.addEventListener("pointerleave", () => displayPosition(position));
    container.addEventListener("pointercancel", () => displayPosition(position));
    container.addEventListener("focus", () => highlight(card, true));
    container.addEventListener("blur", () => {
      highlight(card, false);
      displayPosition(position);
    });
    container.addEventListener("keydown", event => {
      if (!period || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Home") return pinDay(0);
      if (event.key === "End") return pinDay(period.days - 1);
      if (position === null) position = displayedDay ?? period.days - 1;
      pinDay(stepDay(event.key === "ArrowLeft" ? -1 : 1));
    });
  }

  const layoutSize = () => [
    ...cards.map(card => card.querySelector("[data-metric-chart]").clientWidth),
    cards[0].querySelector("[data-metric-chart]").clientHeight,
    bodyMap?.clientWidth || 0, bodyMap?.clientHeight || 0,
    figure?.clientWidth || 0, figure?.clientHeight || 0
  ].join(",");
  // Only measure the layout on resize. Moving the endpoints uses the same
  // transform as the artwork without forcing layout on every playback frame.
  function positionConnections() {
    for (const { path, startX, startY, centerX, centerY, dx, dy } of connections) {
      const endX = centerX + dx * scale, endY = centerY + dy * scale;
      const bend = (endX - startX) * .42;
      path.setAttribute("d", `M${startX},${startY} C${startX + bend},${startY} ${endX - bend},${endY} ${endX},${endY}`);
    }
  }

  function drawConnections() {
    connectionFrame = 0;
    const overlay = bodyMap.querySelector(".health-connections-overlay");
    if (!overlay || page.hidden) return;
    const mapRect = bodyMap.getBoundingClientRect();
    if (!mapRect.width || !mapRect.height) return;
    overlay.setAttribute("viewBox", `0 0 ${mapRect.width} ${mapRect.height}`);
    const rect = figure.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2 - mapRect.left;
    const centerY = rect.top + rect.height / 2 - mapRect.top;
    const unit = Math.min(rect.width / 1024, rect.height / 1536);
    connections = [];
    cards.forEach(card => {
      const key = card.dataset.healthMetric;
      const anchor = bodyMap.querySelector(`[data-body-anchor="${key}"]`);
      const cardRect = card.getBoundingClientRect();
      const valueRect = card.querySelector("[data-metric-value]").getBoundingClientRect();
      const isLeft = cardRect.left < rect.left;
      const startX = (isLeft ? cardRect.right : cardRect.left) - mapRect.left;
      const startY = valueRect.top + valueRect.height / 2 - mapRect.top;
      const dx = (anchor.cx.baseVal.value - 512) * unit;
      const dy = (anchor.cy.baseVal.value - 768) * unit;
      const path = svgEl("path", { class: "health-body-connector", "data-connector": key });
      path.classList.toggle("active", card.classList.contains("active"));
      connections.push({ path, startX, startY, centerX, centerY, dx, dy });
    });
    positionConnections();
    overlay.replaceChildren(...connections.map(c => c.path));
  }
  function scheduleConnections() {
    if (connectionFrame) window.cancelAnimationFrame(connectionFrame);
    connectionFrame = window.requestAnimationFrame(drawConnections);
  }
  function renderCharts() {
    if (!allRows.length || page.hidden) return;
    if (renderedSize === layoutSize()) {
      if (!connections.length) scheduleConnections();
      return;
    }
    const window = selectRange(allRows, range);
    const start = timestamp(window.start);
    if (position !== null && period.start !== window.start) {
      pausePlayback();
      position += (timestamp(period.start) - start) / DAY;
      if (position < 0 || position > window.days - 1) position = null;
    }
    period = window;
    days = new Map(window.rows.map(row => [(timestamp(row.date) - start) / DAY, row]));
    updateReplay();
    drawDial();
    const models = new Map(cardModels(window.rows, allRows).map(model => [model.key, model]));
    $("#health-range-label").textContent = formatSpan(window.start, window.end);
    const emaSpan = EMA_SPANS[range];
    $("#health-ema-label").textContent = `${emaSpan}-day EMA`;
    page.querySelectorAll("[data-range]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.range === range)));
    cards.forEach(card => {
      const model = models.get(card.dataset.healthMetric);
      model.emaSpan = emaSpan;
      model.ema = emaSeries(allRows, model.key, emaSpan).filter(row => row.date >= window.start && row.date <= window.end);
      const container = card.querySelector("[data-metric-chart]");
      const geometry = drawChart(container, window.rows, model, window);
      chartStates.set(card, { container, model, window, geometry });
    });
    displayPosition(position, true);
    renderedSize = layoutSize();
    scheduleConnections();
  }
  function updateHeartbeat(date = null) {
    const pulse = heartbeatModel(date ? allRows.filter(row => row.date === date) : allRows);
    const key = pulse ? `${pulse.date}|${pulse.bpm}` : "none";
    if (key === pulseRecordKey) return;
    pulseRecordKey = key;
    page.dataset.heartbeat = String(Boolean(pulse));
    if (pulse) {
      // Preserve the phase of the beat when a new day's rate takes effect.
      const heart = $(".health-heart-pulse");
      const animation = heart.getAnimations()[0];
      const phase = animation?.effect.getComputedTiming().progress;
      page.style.setProperty("--heartbeat-duration", pulse.periodSeconds + "s");
      if (phase != null) animation.currentTime = phase * pulse.periodSeconds * 1000;
    } else {
      page.style.removeProperty("--heartbeat-duration");
    }
    const label = $("[data-heartbeat-label]");
    if (label) label.textContent = pulse ? `Recorded pulse · ${formatDate(pulse.date)}` : "Recorded pulse unavailable";
  }
  function updateMotionState() {
    const paused = document.hidden || !visible();
    if (paused && playing()) pausePlayback();
    const value = String(paused);
    if (page.dataset.motionPaused !== value) page.dataset.motionPaused = value;
  }
  function updateFreshness() {
    if (!publication) return;
    const status = publicationState(publication.generated_at);
    const date = status.valid ? new Date(publication.generated_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }) : "unknown";
    $("#health-status").dataset.stale = String(status.stale);
    $("#health-status-text").textContent = `WHOOP · Updated ${date}${status.stale ? " · Update delayed" : ""}${refreshFailed ? " · Refresh unavailable; showing saved data" : ""}`;
  }
  async function load({ background = false } = {}) {
    if (fetchInFlight) return;
    fetchInFlight = true;
    $("#health-retry").hidden = true;
    if (!background || !publication) $("#health-status-text").textContent = "WHOOP · Loading…";
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(page.dataset.healthUrl, { cache: "no-store", credentials: "omit", signal: controller.signal });
      if (!response.ok) throw new Error(`Health data unavailable (${response.status}).`);
      const data = await response.json();
      if (data.schema_version !== 1) throw new Error("Unsupported health data format.");
      if (publication && publication.generated_at === data.generated_at) {
        refreshFailed = false;
        $("#health-status").removeAttribute("data-error");
        updateFreshness();
        return;
      }
      const receivedRows = normalizeDaily(data.daily);
      if (!receivedRows.length) throw new Error("No daily measurements have been published yet.");
      allRows = receivedRows;
      renderedSize = "";
      publication = data;
      refreshFailed = false;
      $("#health-status").removeAttribute("data-error");
      $("#health-dashboard").hidden = false;
      updateFreshness();
      renderCharts();
    } catch (error) {
      $("#health-status").dataset.error = "true";
      refreshFailed = true;
      if (publication) updateFreshness();
      else $("#health-status-text").textContent = "WHOOP · Data temporarily unavailable";
      $("#health-retry").hidden = false;
      $("#health-dashboard").hidden = !publication;
      console.warn("Health summary could not be loaded:", error.message);
    } finally {
      window.clearTimeout(timeout);
      fetchInFlight = false;
      vitals.removeAttribute("aria-busy");
    }
  }
  cards.forEach(setupChartInteraction);
  page.querySelectorAll("[data-range]").forEach(button => button.addEventListener("click", () => {
    if (range === button.dataset.range) return;
    position = null;
    pausePlayback();
    range = button.dataset.range;
    renderedSize = "";
    renderCharts();
    if (!reducedMotion.matches) {
      cards.forEach(card => card.querySelector("[data-metric-chart]").animate(
        [{ opacity: .25, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }],
        { duration: 300, easing: "ease-out" }
      ));
    }
  }));
  $("#health-retry").addEventListener("click", () => load());
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      if (!allRows.length || page.hidden || layoutSize() === renderedSize) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderCharts, 100);
    });
    cards.forEach(card => observer.observe(card.querySelector("[data-metric-chart]")));
    if (bodyMap) observer.observe(bodyMap);
    if (figure) observer.observe(figure);
  }
  window.setInterval(updateFreshness, 60000);
  window.setInterval(() => {
    if (!document.hidden && !page.hidden) load({ background: true });
  }, 5 * 60000);
  document.addEventListener("visibilitychange", () => {
    updateMotionState();
    if (!document.hidden && !page.hidden) load({ background: true });
  });
  page.addEventListener("bodyviewchange", () => {
    updateMotionState();
  });
  document.addEventListener("site:sectionchange", () => {
    updateMotionState();
    if (page.hidden) return;
    renderCharts();
    if (!document.hidden && !publication) load({ background: true });
  });
  updateHeartbeat();
  updateMotionState();
  if (!page.hidden) load();
})();
