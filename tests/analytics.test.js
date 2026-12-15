// Run with: npm test   (or: node --test tests/*.test.js)
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import {
  FEEDBACK_OPTIONS,
  ValidationError,
  addDays,
  buildFeedback,
  buildScore,
  consistency,
  exportRows,
  formatChange,
  matchExistingName,
  summarize,
  toCSV,
  EXPORT_COLUMNS,
  weekStart,
  weekStatus,
  weeklyScores,
  withinError,
} from "../js/analytics.js";
import { KEYS, createStore, memoryStorage } from "../js/storage.js";

const TODAY = "2026-12-14"; // a Monday
const NOW = new Date("2026-12-14T12:00:00Z");

function score(overrides = {}) {
  return buildScore({
    user: "Sam", testId: "knee_to_wall", left: 1, right: 1, on: TODAY,
    today: TODAY, now: NOW, ...overrides,
  });
}

function storeWith(...rows) {
  const store = createStore(memoryStorage());
  for (const r of rows) store.addScore(r);
  return store;
}

/** Scores on the given dates, bypassing the backdate limit. */
function scoresOn(...dates) {
  return dates.map((d) => score({ on: d, today: d }));
}

// -------------------------------------------------------------- test data

const TESTS = JSON.parse(readFileSync(new URL("../data/tests/mobility_tests.json", import.meta.url)));

test("mobility_tests.json has 3 checked tests with instructions", () => {
  assert.deepEqual(TESTS.tests.map((t) => t.id), ["knee_to_wall", "sit_and_reach", "shoulder_reach"]);
  for (const t of TESTS.tests) {
    assert.ok(t.name && t.units && t.body_area && t.common_mistakes);
    assert.ok(t.instructions.length >= 2 && t.instructions.length <= 5);
    assert.ok(t.source_url.startsWith("https://"));
    assert.equal(t.source_checked, true, `${t.id} not checked`);
    assert.ok(t.related_muscles.length > 0);
  }
  const knee = TESTS.tests[0];
  assert.equal(knee.mdc, 1.5);
  assert.equal(knee.input_step, 0.1);
});

test("stretches.json has stretches for each test's related muscles", () => {
  const stretches = JSON.parse(readFileSync(new URL("../data/exercises/stretches.json", import.meta.url)));
  for (const t of TESTS.tests) {
    const n = stretches.exercises.filter((e) => e.primaryMuscles.some((m) => t.related_muscles.includes(m)));
    assert.ok(n.length > 0, `${t.id} has no related stretches`);
  }
});

test("each test has 3 short steps, a score hint and 3 diagrams that exist", () => {
  for (const t of TESTS.tests) {
    assert.equal(t.quick_steps.length, 3, `${t.id} should have 3 quick steps`);
    for (const step of t.quick_steps) assert.ok(step.length <= 90, `${t.id} step too long: ${step}`);
    assert.ok(t.score_hint);
    const slots = [...t.media.photos, t.media.mistake];
    for (const slot of slots) {
      assert.match(slot.file, /^[\w-]+\.(svg|jpg)$/);
      assert.ok(slot.alt.length > 20, `${t.id}/${slot.file} needs real alt text`);
      const path = new URL(`../${t.media.folder}${slot.file}`, import.meta.url);
      assert.ok(existsSync(path), `${t.media.folder}${slot.file} missing`);
      if (slot.file.endsWith(".svg")) {
        const svg = readFileSync(path, "utf8");
        assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 400 300"/);
        assert.match(svg, /<title id="t">[^<]+<\/title>/);
      }
      assert.ok(slot.label);
    }
    assert.equal(t.media.video.file, "demo.mp4");
    assert.ok(existsSync(new URL(`../${t.media.folder}`, import.meta.url)), `${t.media.folder} missing`);
  }
  const knee = TESTS.tests[0].media;
  assert.equal(knee.folder, "assets/tests/knee-to-wall/");
  assert.deepEqual([...knee.photos.map((p) => p.file), knee.mistake.file],
    ["start.svg", "final.svg", "mistake-heel-lift.svg"]);
  // Mistake diagrams are the ones drawn in red with an X badge.
  for (const t of TESTS.tests) {
    const svg = readFileSync(new URL(`../${t.media.folder}${t.media.mistake.file}`, import.meta.url), "utf8");
    assert.ok(svg.includes("#dc2626"), `${t.id} mistake should be red`);
  }
});

test("every stretch shown has its start and end images copied locally", () => {
  const stretches = JSON.parse(readFileSync(new URL("../data/exercises/stretches.json", import.meta.url)));
  const muscles = new Set(TESTS.tests.flatMap((t) => t.related_muscles));
  const shown = stretches.exercises.filter((e) => e.primaryMuscles.some((m) => muscles.has(m)));
  for (const e of shown) {
    assert.equal(e.images.length, 2, e.name);
    for (const img of e.images) {
      assert.ok(existsSync(new URL(`../assets/stretches/${img}`, import.meta.url)), `missing ${img}: run npm run fetch:images`);
    }
  }
});

// ------------------------------------------------------------------ scores

test("store round trip keeps users separate", () => {
  const store = storeWith(
    score({ user: "Sam", left: 5, on: "2026-12-08" }),
    score({ user: "alex", left: 7 }),
    score({ user: "  Sam  ", left: 6, notes: "tight,\n left side" }),
  );
  assert.deepEqual(store.listUsers(), ["alex", "Sam"]);
  assert.deepEqual(store.loadScores("Sam").map((s) => s.left), [5, 6]);
  assert.equal(store.loadScores("Sam")[1].notes, "tight, left side");
  assert.deepEqual(store.loadScores("Nobody"), []);
});

test("matchExistingName ignores case and trims", () => {
  assert.equal(matchExistingName(" sam ", ["Alex", "Sam"]), "Sam");
  assert.equal(matchExistingName("Jo  Lee", ["Alex"]), "Jo Lee");
  assert.throws(() => matchExistingName("   ", []), ValidationError);
  assert.throws(() => matchExistingName("x".repeat(41), []), ValidationError);
});

for (const [left, right] of [[Number.NaN, 1], [1, 500], [-101, 0], [null, 1], ["3", 1]]) {
  test(`rejects bad scores ${left}/${right}`, () => {
    assert.throws(() => score({ left, right }), ValidationError);
  });
}

test("rejects future and backfilled dates, allows 7 days back", () => {
  assert.throws(() => score({ on: "2026-12-15" }), /future/);
  assert.throws(() => score({ on: "2026-12-06" }), /7 days/);
  assert.doesNotThrow(() => score({ on: "2026-12-07" }));
  assert.throws(() => score({ on: "2026-02-30" }), ValidationError);
});

test("requires a user", () => {
  assert.throws(() => score({ user: " " }), ValidationError);
});

test("corrupt stored data is kept aside, not lost", () => {
  const mem = memoryStorage();
  mem.setItem(KEYS.scores, "{not json");
  const store = createStore(mem);
  assert.deepEqual(store.loadScores(), []);
  assert.ok(mem.keys().some((k) => k.startsWith(`${KEYS.scores}.corrupt-`)));
});

// ---------------------------------------------------------------- progress

test("weeks start on Monday", () => {
  assert.equal(weekStart("2026-12-13"), "2026-12-07"); // Sunday
  assert.equal(weekStart("2026-12-14"), "2026-12-14"); // Monday
  assert.equal(weekStart("2027-01-01"), "2026-12-28"); // across a year
  assert.equal(addDays("2026-03-28", 7), "2026-04-04"); // across a DST change
});

test("weekly keeps the latest entry per week", () => {
  const rows = [
    score({ left: 8, right: 10, on: "2026-12-08" }),
    score({ left: 9, right: 10.5, on: "2026-12-10" }),
    score({ left: 10, right: 11, on: TODAY }),
  ];
  const weekly = weeklyScores(rows, "knee_to_wall");
  assert.deepEqual(weekly.map((w) => w.left), [9, 10]);
  assert.deepEqual(weekly.map((w) => w.asymmetry), [1.5, 1]);
  const s = summarize(weekly);
  assert.deepEqual([s.weeksLogged, s.changeLeft, s.changeRight], [2, 1, 0.5]);
});

test("same-day re-test: the one saved last counts", () => {
  const rows = [score({ left: 8 }), score({ left: 9 })];
  assert.equal(weeklyScores(rows, "knee_to_wall")[0].left, 9);
});

test("week status messages", () => {
  const rows = scoresOn("2026-12-09");
  assert.equal(weekStatus(rows, "2026-12-13").message, "Logged this week ✓");
  assert.equal(weekStatus(rows, "2026-12-14").message, "Not logged yet this week, 7 days left");
  assert.equal(weekStatus(rows, "2026-12-17").daysLeft, 4);
  assert.equal(weekStatus(rows, "2026-12-20").message, "Not logged yet this week, today is the last day");
  assert.equal(weekStatus([], TODAY).logged, false);
});

test("consistency streak", () => {
  const rows = scoresOn("2026-11-02", "2026-11-23", "2026-11-30", "2026-12-08");
  const c = consistency(rows, TODAY, 8);
  assert.equal(c.currentStreak, 3);
  assert.equal(c.weeksLoggedRecent, 4);
  assert.equal(consistency(rows, "2026-12-21").currentStreak, 0);
  assert.equal(consistency([], TODAY).currentStreak, 0);
});

for (const [change, noisy] of [[0, true], [1.4, true], [-1.4, true], [1.49999, false], [1.5, false], [-2, false]]) {
  test(`withinError(${change}) is ${noisy}`, () => {
    assert.equal(withinError(change, 1.5), noisy);
  });
}

test("withinError is off without an MDC", () => {
  assert.equal(withinError(0.1, undefined), false);
});

test("formatChange avoids float noise", () => {
  assert.equal(formatChange(9.4 - 8.0), "+1.4");
  assert.equal(formatChange(-0.5), "-0.5");
  assert.equal(formatChange(0), "+0.0");
});

// ---------------------------------------------------------------- feedback

test("feedback round trip and once per week", () => {
  const store = createStore(memoryStorage());
  assert.equal(store.answeredThisWeek("Sam", TODAY), false);
  store.addFeedback(buildFeedback({ user: "Sam", weekStart: TODAY, answer: "No time", now: NOW }));
  store.addFeedback(buildFeedback({
    user: "alex", weekStart: TODAY, answer: "Other", otherText: "knee was sore, so I rested", now: NOW,
  }));
  assert.equal(store.answeredThisWeek("Sam", TODAY), true);
  assert.equal(store.answeredThisWeek("Sam", "2026-12-07"), false);
  assert.deepEqual(store.loadFeedback().map((f) => f.other_text), ["", "knee was sore, so I rested"]);
});

test("feedback options match the question", () => {
  assert.deepEqual(FEEDBACK_OPTIONS, ["I forgot", "Didn't know what to do", "No time", "Nothing, I did it", "Other"]);
});

test("feedback validation", () => {
  const base = { user: "Sam", weekStart: TODAY, now: NOW };
  assert.throws(() => buildFeedback({ ...base, answer: "Bored" }), ValidationError);
  assert.throws(() => buildFeedback({ ...base, answer: "Other", otherText: "  " }), /Tell us/);
  assert.equal(buildFeedback({ ...base, answer: "I forgot", otherText: "stray" }).other_text, "");
});

// --------------------------------------------------------------------- CSV

test("CSV export escapes text and blocks formulas", () => {
  const rows = exportRows(
    [score({ left: -3, notes: 'said "ouch", then =SUM(A1)' })],
    [buildFeedback({ user: "Sam", weekStart: TODAY, answer: "Other", otherText: "=HYPERLINK(x)", now: NOW })],
  );
  const csv = toCSV(rows, EXPORT_COLUMNS);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[0], EXPORT_COLUMNS.join(","));
  assert.match(lines[1], /^score,Sam,2026-12-14,knee_to_wall,-3,1,"said ""ouch"", then =SUM\(A1\)",/);
  assert.match(lines[2], /^feedback,Sam,,,,,,2026-12-14,Other,'=HYPERLINK\(x\),2026-12-14T12:00:00.000Z$/);
});
