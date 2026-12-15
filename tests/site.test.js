// Site structure: the slides, the app at /app/, links that resolve to real
// files, and the Demo profile's sample data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DEMO_NOTE, DEMO_USER, sampleScores } from "../js/demo.js";
import { consistency, summarize, weekStart, weekStatus, weeklyScores, withinError } from "../js/analytics.js";

const ROOT = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");

/** Local href/src values in a page, resolved to repo paths. */
function localLinks(page) {
  const html = read(page);
  const base = new URL(page, "https://site.example/");
  return [...html.matchAll(/\b(?:href|src)="([^"#]+)"/g)]
    .map((m) => new URL(m[1], base))
    .filter((u) => u.host === "site.example")
    .map((u) => {
      let path = decodeURIComponent(u.pathname).slice(1);
      if (path === "" || path.endsWith("/")) path += "index.html";
      return path;
    });
}

test("every local link and asset on the slides, the app and 404 page exists", () => {
  for (const page of ["index.html", "takeaways.html", "app/index.html", "404.html"]) {
    const links = localLinks(page);
    assert.ok(links.length > 0, page);
    for (const path of links) assert.ok(existsSync(new URL(path, ROOT)), `${page} links to missing ${path}`);
  }
});

test("landing slide: name, 3-line problem statement, solution and takeaways cards", () => {
  const html = read("index.html");
  assert.match(html, /<h1 class="presenter"[^>]*>Nick Delevaux<\/h1>/);
  const lines = [...html.matchAll(/<p class="line">([^<]+)<\/p>/g)].map((m) => m[1]);
  assert.equal(lines.length, 3);
  assert.equal(lines[0], "The problem I'm solving for is inconsistent mobility habits in recreational athletes.");
  assert.match(html, /<a class="slide-card primary" href="app\/">[\s\S]*?The solution/);
  assert.match(html, /<a class="slide-card" href="takeaways.html">[\s\S]*?Takeaways/);
});

test("takeaways slide: 3 sections with placeholder text and a back link", () => {
  const html = read("takeaways.html");
  const headings = [...html.matchAll(/<h2 id="t\d">([^<]+)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(headings, ["What this made me think", "My biggest lesson", "The hardest part and how I got through it"]);
  assert.equal((html.match(/<p class="placeholder-text">/g) ?? []).length, 3);
  assert.match(html, /<a class="back" href="\.\/">/);
});

test("the app page uses paths that work from /app/", () => {
  const html = read("app/index.html");
  assert.match(html, /href="\.\.\/css\/styles\.css"/);
  assert.match(html, /src="\.\.\/js\/app\.js"/);
  const js = read("js/app.js");
  // Data and images resolve from the script's location, not the page's.
  assert.match(js, /const ROOT = new URL\("\.\.\/", import\.meta\.url\)\.href;/);
  assert.doesNotMatch(js, /loadJSON\("data\//);
});

test("demo sample data: 6 full weeks before this week, clearly labelled", () => {
  const today = "2026-12-16"; // a Wednesday
  const rows = sampleScores(today);
  const tests = JSON.parse(read("data/tests/mobility_tests.json")).tests;
  assert.equal(rows.length, 6 * tests.length);
  assert.ok(rows.every((r) => r.user === DEMO_USER && r.notes === DEMO_NOTE));
  const weeks = [...new Set(rows.map((r) => weekStart(r.date)))];
  assert.deepEqual(weeks, ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
  // Not logged this week, so logging live in the demo adds week 7.
  assert.equal(weekStatus(rows, today).logged, false);
  assert.equal(consistency(rows, today).currentStreak, 6);
  for (const t of tests) {
    const weekly = weeklyScores(rows, t.id);
    assert.equal(weekly.length, 6, t.id);
    for (const w of weekly) {
      for (const side of ["left", "right"]) {
        const v = w[side];
        assert.ok(Number.isFinite(v) && v >= -100 && v <= 100);
        // Values sit on the test's input step (e.g. 0.1 cm), like real entries.
        const step = t.input_step ?? 0.5;
        assert.ok(Math.abs(Math.round(v / step) * step - v) < 1e-9, `${t.id} ${v} not on step ${step}`);
      }
    }
  }
  // The knee-to-wall demo shows one real change and one within measurement error.
  const knee = summarize(weeklyScores(rows, "knee_to_wall"));
  assert.equal(withinError(knee.changeLeft, 1.5), false);
  assert.equal(withinError(knee.changeRight, 1.5), true);
});
