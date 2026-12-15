// Mobility Tracker UI. Plain JavaScript, no build step.
// All text a tester types is shown with textContent, never as HTML.

import {
  EXPORT_COLUMNS,
  FEEDBACK_OPTIONS,
  MAX_BACKDATE_DAYS,
  ValidationError,
  addDays,
  buildFeedback,
  buildScore,
  consistency,
  exportRows,
  formatChange,
  formatNumber,
  matchExistingName,
  parseISODate,
  summarize,
  toCSV,
  todayISO,
  weekStart,
  weekStatus,
  weeklyScores,
  withinError,
} from "./analytics.js";
import { DEMO_USER, sampleScores } from "./demo.js";
import { StorageUnavailableError, createStore, memoryStorage } from "./storage.js";

// The app page lives in app/, but data, images and scripts are shared from the
// site root. Resolve them from this file (js/app.js) so the paths work at
// /app/, /app and on a local server alike.
const ROOT = new URL("../", import.meta.url).href;

const NEW_TESTER = "__new__";
const DEMO_OPTION = "__demo__";
const FEEDBACK_LABELS = { Other: "Other (tell us)" };
const SESSION_USER_KEY = "mobility.currentUser";

const $ = (id) => document.getElementById(id);

const state = {
  tests: [],
  testsById: {},
  stretches: [],
  store: null,      // the store in use: realStore, or demoStore for the Demo profile
  realStore: null,  // localStorage: real testers' data
  demoStore: null,  // in memory: sample data, reset on refresh
  demo: false,
  user: null,
  activeTab: null,
  chart: null,
  pendingUser: null, // a new name that has no scores yet
};

// ------------------------------------------------------------------ helpers

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child != null) node.append(child);
  }
  return node;
}

function show(node, visible = true) {
  node.hidden = !visible;
}

function alertBox(kind, text, icon) {
  return el("div", { class: `alert alert-${kind}`, role: kind === "error" ? "alert" : "status" },
    icon ? `${icon} ${text}` : text);
}

function setAlert(node, kind, text) {
  node.className = `alert alert-${kind}`;
  node.textContent = text;
  show(node, Boolean(text));
}

function fail(message) {
  setAlert($("load-error"), "error", message);
  show($("who"), false);
  show($("app-body"), false);
}

function formatWeek(iso, withYear = false) {
  return parseISODate(iso).toLocaleDateString(undefined, {
    month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}),
  });
}

function download(filename, text) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilePart(s) {
  return s.replace(/[^\w-]+/g, "_").slice(0, 40) || "data";
}

// ---------------------------------------------------------------- loading

async function loadJSON(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function init() {
  if (location.protocol === "file:") {
    fail("Open this app through a web server, not as a file. From the project folder, run: python3 -m http.server 8000, then go to http://localhost:8000");
    return;
  }

  try {
    state.realStore = createStore(window.localStorage);
    state.realStore.loadScores(); // check storage works now, not on first save
    state.store = state.realStore;
  } catch (err) {
    fail(err instanceof StorageUnavailableError || err.name === "SecurityError"
      ? "This browser won't let the app save data (private browsing or blocked storage). Try a normal window in another browser."
      : `Couldn't open storage: ${err.message}`);
    return;
  }

  try {
    const data = await loadJSON(ROOT + "data/tests/mobility_tests.json");
    state.tests = data.tests;
    state.testsById = Object.fromEntries(state.tests.map((t) => [t.id, t]));
  } catch (err) {
    fail(`Couldn't load the mobility tests (${err.message}). Refresh to try again.`);
    return;
  }

  // Stretches are extra: the app works without them.
  try {
    state.stretches = (await loadJSON(ROOT + "data/exercises/stretches.json")).exercises ?? [];
  } catch (err) {
    console.warn("Stretches not loaded:", err);
  }

  state.activeTab = state.tests[0]?.id;
  buildTestFields();
  buildFeedbackOptions();
  wireEvents();

  show($("who"));
  const remembered = sessionStorage.getItem(SESSION_USER_KEY);
  // A remembered new name (no scores yet) stays in the list; the demo has its own option.
  if (remembered && remembered !== DEMO_OPTION) state.pendingUser = remembered;
  renderUserSelect(remembered);
  selectUser(remembered && (remembered === DEMO_OPTION || userOptions().includes(remembered)) ? remembered : null);
}

// ------------------------------------------------------------ who's testing

function userOptions() {
  const users = state.realStore.listUsers();
  if (state.pendingUser && !users.includes(state.pendingUser)) {
    users.push(state.pendingUser);
    users.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }
  return users;
}

function renderUserSelect(selected) {
  const select = $("user-select");
  select.replaceChildren(
    el("option", { value: "", disabled: true, text: "Pick your name" }),
    ...userOptions().map((u) => el("option", { value: u, text: u })),
    el("option", { value: NEW_TESTER, text: "➕ I'm new: add my name" }),
    el("option", { value: DEMO_OPTION, text: "🧪 Demo (sample data)" }),
  );
  select.value = selected && (selected === DEMO_OPTION || userOptions().includes(selected)) ? selected : "";
}

function selectUser(choice) {
  // The Demo profile uses its own in-memory store, so sample data never mixes
  // with real testers' saved scores or exports.
  state.demo = choice === DEMO_OPTION;
  if (state.demo && !state.demoStore) state.demoStore = createDemoStore();
  state.store = state.demo ? state.demoStore : state.realStore;
  const user = state.demo ? DEMO_USER : choice;
  state.user = user;
  if (choice) sessionStorage.setItem(SESSION_USER_KEY, choice);
  else sessionStorage.removeItem(SESSION_USER_KEY);
  show($("demo-banner"), state.demo);
  show($("demo-tag"), state.demo);
  show($("new-tester-form"), false);
  show($("pick-prompt"), !user);
  show($("app-body"), Boolean(user));
  // A new person never sees the last person's messages or question.
  $("save-messages").replaceChildren();
  hideFeedback();
  if (user) renderAll();
}

function createDemoStore() {
  const store = createStore(memoryStorage());
  for (const row of sampleScores()) store.addScore(row);
  return store;
}

// ------------------------------------------------------------- test fields

function relatedStretches(test) {
  const muscles = test.related_muscles ?? [];
  return state.stretches.filter((s) => s.primaryMuscles?.some((m) => muscles.includes(m)));
}

const STRETCH_IMAGE_DIR = ROOT + "assets/stretches/";

/**
 * A test diagram (or photo). It links to the full-size file so it can be
 * opened and zoomed on a phone. width/height reserve its 4:3 space.
 */
function photoSlot(folder, slot, extraClass = "") {
  const src = folder + slot.file;
  return el("figure", { class: `media-slot ${extraClass}`.trim() },
    el("a", { class: "media-frame", href: src, target: "_blank", rel: "noopener" },
      el("img", { src, alt: slot.alt, loading: "lazy", decoding: "async", width: 400, height: 300 })),
    el("figcaption", { text: slot.label }));
}

/**
 * An optional demo video. Hidden unless the file exists. The file is only
 * requested once the test is near the screen, so phones don't download every
 * video on page load.
 */
function videoSlot(folder, slot, block) {
  const video = el("video", { preload: "none" });
  for (const attr of ["muted", "loop", "playsinline", "controls"]) video.setAttribute(attr, "");
  video.muted = true; // the attribute alone isn't always applied to the property
  video.setAttribute("aria-label", `${slot.label} for this test`);
  const figure = el("figure", { class: "video-slot", hidden: true }, video, el("figcaption", { text: slot.label }));
  video.addEventListener("loadedmetadata", () => { figure.hidden = false; });
  const load = () => {
    video.preload = "metadata";
    video.src = folder + slot.file;
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "300px" });
    observer.observe(block);
  } else {
    load();
  }
  return figure;
}

function stretchList(stretches) {
  return el("details", { class: "stretches" },
    el("summary", { text: `Stretches for this area (${stretches.length})` }),
    el("ul", { class: "stretch-list" }, stretches.map((s) => {
      const [start, end] = s.images ?? [];
      const image = (path, which) => el("img", {
        src: STRETCH_IMAGE_DIR + path, alt: `${s.name}: ${which} position`,
        loading: "lazy", decoding: "async", width: 850, height: 567,
      });
      return el("li", { class: "stretch" },
        el("div", { class: "stretch-name" }, s.name, el("span", { class: "hint", text: ` · ${s.level}` })),
        el("div", { class: "stretch-images" },
          start ? image(start, "start") : null,
          end ? image(end, "end") : null),
        s.instructions?.length
          ? el("details", { class: "stretch-steps" },
              el("summary", { text: "How to do it" }),
              el("ol", {}, s.instructions.map((step) => el("li", { text: step }))))
          : null);
    })));
}

function moreDetails(test) {
  return el("details", { class: "more-details" },
    el("summary", { text: "More details" }),
    el("h4", { text: "Full protocol" }),
    el("ol", {}, test.instructions.map((step) => el("li", { text: step }))),
    test.source_note ? alertBox("info", test.source_note, "ℹ️") : null,
    test.mdc != null
      ? el("p", { text: `Measurement error: a change under ${test.mdc} ${test.units} may not be real, so the progress chart greys it out.` })
      : null,
    test.source_url && test.source_url !== "TODO"
      ? el("p", { class: "source-link" }, "Source: ",
          el("a", { href: test.source_url, target: "_blank", rel: "noopener", text: new URL(test.source_url).hostname }))
      : null);
}

function buildTestFields() {
  const container = $("test-fields");
  for (const test of state.tests) {
    const media = test.media ?? {};
    const folder = ROOT + (media.folder ?? "");
    const stretches = relatedStretches(test);
    const block = el("div", { class: "test-block", id: `test-${test.id}` });
    block.append(
      el("h3", { text: test.name }),
      // Diagrams first, then the steps beside the common mistake on wide
      // screens; everything stacks on phones. The optional video comes last.
      el("div", { class: "test-layout" },
        el("div", { class: "gallery" }, (media.photos ?? []).map((slot) => photoSlot(folder, slot))),
        el("ol", { class: "quick-steps" }, (test.quick_steps ?? test.instructions).map((step) => el("li", { text: step }))),
        test.common_mistakes
          ? el("div", { class: "mistake" },
              el("p", {}, el("strong", { text: "⚠️ Common mistake: " }), test.common_mistakes),
              media.mistake ? photoSlot(folder, media.mistake, "mistake-photo") : null)
          : null,
        media.video ? videoSlot(folder, media.video, block) : null),
      test.score_hint ? el("p", { class: "score-hint", text: test.score_hint }) : null,
      el("div", { class: "sides" },
        ["left", "right"].map((side) => {
          const id = `${test.id}-${side}`;
          return el("div", {},
            el("label", { for: id, text: `${side === "left" ? "Left" : "Right"} (${test.units})` }),
            el("input", { id, type: "number", inputMode: "decimal", step: String(test.input_step ?? 0.5),
                          min: "-100", max: "100" }));
        })),
      moreDetails(test),
      stretches.length ? stretchList(stretches) : null,
    );
    container.append(block);
  }
}

function readNumber(input) {
  if (input.value.trim() === "") {
    // A number field reports "" both when blank and when what was typed isn't a number.
    return input.validity.badInput ? Number.NaN : null;
  }
  return input.valueAsNumber;
}

// ------------------------------------------------------------- save scores

function setDateLimits() {
  const today = todayISO();
  const input = $("test-date");
  input.max = today;
  input.min = addDays(today, -MAX_BACKDATE_DAYS);
  if (!input.value || input.value > today) input.value = today;
  $("date-hint").textContent = `You can log a test from up to ${MAX_BACKDATE_DAYS} days ago.`;
}

function onSaveScores(event) {
  event.preventDefault();
  const errors = [];
  const saved = [];
  const on = $("test-date").value;
  const notes = $("score-notes").value;

  for (const test of state.tests) {
    const left = readNumber($(`${test.id}-left`));
    const right = readNumber($(`${test.id}-right`));
    if (left === null && right === null) continue; // test skipped
    if (left === null || right === null) {
      errors.push(`${test.name}: enter both sides, or leave both blank to skip.`);
      continue;
    }
    try {
      state.store.addScore(buildScore({ user: state.user, testId: test.id, left, right, on, notes }));
      saved.push(test.name);
      // Clear what was saved so pressing Save again doesn't log it twice.
      // Rejected entries stay in place for fixing.
      $(`${test.id}-left`).value = "";
      $(`${test.id}-right`).value = "";
    } catch (err) {
      if (err instanceof ValidationError || err instanceof StorageUnavailableError) {
        errors.push(`${test.name}: ${err.message}`);
      } else {
        throw err;
      }
    }
  }

  const messages = $("save-messages");
  messages.replaceChildren(...errors.map((m) => alertBox("error", m)));
  if (saved.length) {
    if (!errors.length) $("score-notes").value = "";
    if (!state.demo) state.pendingUser = null;
    messages.prepend(alertBox("ok", state.demo
      ? `Saved to the demo only (until you refresh): ${saved.join(", ")}`
      : `Saved: ${saved.join(", ")}`));
    renderUserSelect(state.demo ? DEMO_OPTION : state.user);
    renderAll();
    // Ask once per tester per week, so answers aren't double-counted.
    if (!state.store.answeredThisWeek(state.user, weekStart(todayISO()))) showFeedback();
  } else if (!errors.length) {
    messages.append(alertBox("warn", "Nothing saved: enter left and right scores for at least one test."));
  }
}

// ---------------------------------------------------------------- feedback

function buildFeedbackOptions() {
  const wrap = $("feedback-options");
  FEEDBACK_OPTIONS.forEach((option, i) => {
    const id = `feedback-option-${i}`;
    wrap.append(el("div", { class: "radio" },
      el("input", { type: "radio", name: "feedback", id, value: option }),
      el("label", { for: id, text: FEEDBACK_LABELS[option] ?? option, style: "display:inline; margin-left:0.4rem" }),
    ));
  });
}

function showFeedback() {
  $("feedback-form").reset();
  show($("feedback-other-wrap"), false);
  show($("feedback-error"), false);
  show($("feedback-form"));
}

function hideFeedback() {
  show($("feedback-form"), false);
}

function onSendFeedback(event) {
  event.preventDefault();
  const answer = $("feedback-form").querySelector("input[name=feedback]:checked")?.value;
  if (!answer) {
    setAlert($("feedback-error"), "error", "Pick an answer, or press Skip.");
    return;
  }
  try {
    state.store.addFeedback(buildFeedback({
      user: state.user,
      weekStart: weekStart(todayISO()),
      answer,
      otherText: $("feedback-other").value,
    }));
  } catch (err) {
    setAlert($("feedback-error"), "error", err.message);
    return;
  }
  hideFeedback();
  $("save-messages").replaceChildren(alertBox("ok", "Thanks, your answer was saved."));
}

// ---------------------------------------------------------------- progress

function renderAll() {
  setDateLimits();
  const scores = state.store.loadScores(state.user);

  const status = weekStatus(scores);
  setAlert($("week-status"), status.logged ? "ok" : "warn", status.message);

  const hasScores = scores.length > 0;
  show($("progress-empty"), !hasScores);
  show($("progress-content"), hasScores);
  show($("export-mine"), hasScores);
  renderEntries(scores);
  if (!hasScores) {
    destroyChart();
    return;
  }

  const habit = consistency(scores);
  $("streak").textContent = `${habit.currentStreak} week${habit.currentStreak === 1 ? "" : "s"}`;
  $("recent-label").textContent = `Weeks tested (last ${habit.window})`;
  $("recent").textContent = `${habit.weeksLoggedRecent} / ${habit.window}`;
  show($("streak-note"), !status.logged && habit.currentStreak > 0);

  renderTabs(scores);
}

function renderTabs(scores) {
  const tabs = $("tabs");
  tabs.replaceChildren(...state.tests.map((test) => {
    const button = el("button", {
      type: "button", class: "tab", role: "tab", id: `tab-${test.id}`,
      text: test.name.split(" (")[0],
    });
    button.setAttribute("aria-selected", String(test.id === state.activeTab));
    button.addEventListener("click", () => {
      state.activeTab = test.id;
      renderTabs(state.store.loadScores(state.user));
    });
    return button;
  }));
  renderPanel(scores, state.testsById[state.activeTab]);
}

function metric(label, value, delta) {
  return el("div", { class: "metric" },
    el("div", { class: "metric-label", text: label }),
    el("div", { class: "metric-value", text: value }),
    delta);
}

function deltaBadge(change, noisy) {
  const r = Math.round(change * 10) / 10;
  const kind = noisy || r === 0 ? "off" : r > 0 ? "up" : "down";
  const arrow = r > 0 ? "↑" : r < 0 ? "↓" : "";
  return el("span", { class: `delta delta-${kind}`, text: `${arrow} ${formatChange(change)} since first week`.trim() });
}

function renderPanel(scores, test) {
  const panel = $("tab-panel");
  panel.setAttribute("aria-labelledby", `tab-${test.id}`);
  destroyChart();
  const weekly = weeklyScores(scores, test.id);
  const summary = summarize(weekly);
  if (!summary) {
    panel.replaceChildren(alertBox("info", `No ${test.name} scores yet.`));
    return;
  }

  const hasTrend = summary.weeksLogged > 1;
  const noisy = {
    Left: hasTrend && withinError(summary.changeLeft, test.mdc),
    Right: hasTrend && withinError(summary.changeRight, test.mdc),
  };
  const units = test.units;
  const canvas = el("canvas", { "aria-label": `${test.name} scores by week, left and right`, role: "img" });

  panel.replaceChildren(...[
    el("div", { class: "metrics" },
      // No "since first week" change until there are two weeks to compare.
      metric("Left (latest)", `${formatNumber(summary.latestLeft)} ${units}`,
        hasTrend ? deltaBadge(summary.changeLeft, noisy.Left) : null),
      metric("Right (latest)", `${formatNumber(summary.latestRight)} ${units}`,
        hasTrend ? deltaBadge(summary.changeRight, noisy.Right) : null),
      metric("Left/right gap", `${formatNumber(summary.latestAsymmetry)} ${units}`)),
    el("div", { class: "chart-wrap" }, canvas),
    !hasTrend ? el("p", { class: "hint", text: "Log another week to see a trend line." }) : null,
    hasTrend && (noisy.Left || noisy.Right)
      ? alertBox("info",
          `${Object.keys(noisy).filter((k) => noisy[k]).join(" and ")}: Within measurement error, may not be a real change. ` +
          `Changes under ${test.mdc} ${units} can be measurement noise.`, "📏")
      : null,
  ].filter(Boolean));
  drawChart(canvas, weekly, units);
}

function destroyChart() {
  state.chart?.destroy();
  state.chart = null;
}

function drawChart(canvas, weekly, units) {
  if (!window.Chart) {
    canvas.replaceWith(alertBox("warn", "The chart couldn't load (no connection to the chart library). Your scores are still saved."));
    return;
  }
  const DAY = 86_400_000;
  const toX = (iso) => parseISODate(iso).getTime();
  const point = (side) => weekly.map((w) => ({ x: toX(w.week), y: w[side] }));
  const css = getComputedStyle(document.documentElement);
  const xs = weekly.map((w) => toX(w.week));
  state.chart = new window.Chart(canvas, {
    type: "line",
    data: {
      datasets: [
        { label: "Left", data: point("left"), borderColor: css.getPropertyValue("--left"), backgroundColor: css.getPropertyValue("--left"), tension: 0 },
        { label: "Right", data: point("right"), borderColor: css.getPropertyValue("--right"), backgroundColor: css.getPropertyValue("--right"), tension: 0, borderDash: [6, 4] },
      ],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      scales: {
        x: {
          type: "linear",
          min: Math.min(...xs) - 3 * DAY,
          max: Math.max(...xs) + 3 * DAY,
          title: { display: true, text: "Week starting" },
          ticks: { callback: (value) => formatWeek(toISOLocal(value)) },
          // One tick per logged week; gaps between weeks stay to scale.
          afterBuildTicks: (axis) => { axis.ticks = xs.map((value) => ({ value })); },
        },
        y: { title: { display: true, text: units } },
      },
      plugins: {
        legend: { labels: { usePointStyle: true } },
        tooltip: {
          callbacks: {
            title: (items) => `Week starting ${formatWeek(toISOLocal(items[0].parsed.x), true)}`,
            label: (item) => `${item.dataset.label}: ${formatNumber(item.parsed.y)} ${units}`,
          },
        },
      },
    },
  });
}

function toISOLocal(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ----------------------------------------------------------------- entries

function renderEntries(scores) {
  $("entries-body").replaceChildren(...[...scores].reverse().map((s) =>
    el("tr", {},
      el("td", { text: s.date }),
      el("td", { text: state.testsById[s.test_id]?.name ?? s.test_id }),
      el("td", { text: formatNumber(s.left) }),
      el("td", { text: formatNumber(s.right) }),
      el("td", { text: s.notes }))));
}

function exportCSV(user, messageTarget) {
  // "Export all" is always the real data on this device, even in the demo.
  const store = user == null ? state.realStore : state.store;
  const scores = store.loadScores(user ?? undefined);
  const feedback = store.loadFeedback(user ?? undefined);
  messageTarget.replaceChildren();
  if (!scores.length && !feedback.length) {
    messageTarget.replaceChildren(alertBox("info", "Nothing to export yet."));
    return;
  }
  const who = user ? safeFilePart(state.demo ? "demo_sample" : user) : "all";
  download(`mobility_${who}_${todayISO()}.csv`, toCSV(exportRows(scores, feedback), EXPORT_COLUMNS));
}

// ------------------------------------------------------------------ events

function wireEvents() {
  $("user-select").addEventListener("change", (event) => {
    const value = event.target.value;
    if (value === NEW_TESTER) {
      show($("app-body"), false);
      show($("pick-prompt"), false);
      show($("new-tester-form"));
      show($("new-tester-error"), false);
      $("new-tester-name").value = "";
      $("new-tester-name").focus();
      return;
    }
    selectUser(value || null);
  });

  $("new-tester-form").addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const name = matchExistingName($("new-tester-name").value, state.realStore.listUsers());
      if (!state.realStore.listUsers().includes(name)) state.pendingUser = name;
      renderUserSelect(name);
      selectUser(name);
    } catch (err) {
      setAlert($("new-tester-error"), "error", err.message);
    }
  });

  $("score-form").addEventListener("submit", onSaveScores);
  $("feedback-form").addEventListener("submit", onSendFeedback);
  $("feedback-form").addEventListener("change", () => {
    const answer = $("feedback-form").querySelector("input[name=feedback]:checked")?.value;
    show($("feedback-other-wrap"), answer === "Other");
    if (answer === "Other") $("feedback-other").focus();
  });
  $("feedback-skip").addEventListener("click", () => {
    hideFeedback();
    $("save-messages").replaceChildren();
  });
  $("export-mine").addEventListener("click", () => exportCSV(state.user, $("save-messages")));
  $("export-all").addEventListener("click", () => exportCSV(null, $("export-message")));
}

init().catch((err) => {
  console.error(err);
  fail(`Something went wrong loading the app: ${err.message}`);
});
