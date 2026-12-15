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

/** Where a link on a page points, as a repo path ("present/index.html"). */
function resolve(page, href) {
  let path = decodeURIComponent(new URL(href, new URL(page, "https://site.example/")).pathname).slice(1);
  if (path === "" || path.endsWith("/")) path += "index.html";
  return path;
}

const PAGES = ["index.html", "present/index.html", "present/takeaways.html", "app/index.html", "404.html"];

test("every local link and asset on every page exists", () => {
  for (const page of PAGES) {
    const links = localLinks(page);
    assert.ok(links.length > 0, page);
    for (const path of links) assert.ok(existsSync(new URL(path, ROOT)), `${page} links to missing ${path}`);
  }
  // The slides moved to present/: nothing is left at the old paths.
  assert.ok(!existsSync(new URL("takeaways.html", ROOT)));
});

const problemLines = (html) => [...html.matchAll(/<span class="label">([^<]+)<\/span>\s*<p class="line">([^<]+)<\/p>/g)].map((m) => [m[1], m[2]]);

test("landing slide at present/: name, 3-line problem statement, solution and takeaways cards", () => {
  const html = read("present/index.html");
  assert.match(html, /<h1 class="presenter"[^>]*>Nick Delevaux<\/h1>/);
  const lines = problemLines(html);
  assert.equal(lines.length, 3);
  assert.equal(lines[0][1], "The problem I'm solving for is inconsistent mobility habits in recreational athletes.");
  const solution = html.match(/<a class="slide-card primary" href="([^"]+)">[\s\S]*?The solution/);
  assert.equal(resolve("present/index.html", solution[1]), "app/index.html");
  const takeaways = html.match(/<a class="slide-card" href="([^"]+)">[\s\S]*?Takeaways/);
  assert.equal(resolve("present/index.html", takeaways[1]), "present/takeaways.html");
  assert.match(html, /location\.href = "takeaways\.html"/);
  // Footer link to the home page (the full write-up).
  const writeup = html.match(/<footer class="slide-foot">[\s\S]*?<a class="writeup-link" href="([^"]+)">Full project write-up →<\/a>/);
  assert.equal(resolve("present/index.html", writeup[1]), "index.html");
});

test("takeaways slide: 3 filled-in sections and a back link to present/", () => {
  const html = read("present/takeaways.html");
  const headings = [...html.matchAll(/<h2 id="t\d">([^<]+)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(headings, ["What this made me think", "My biggest lesson", "The hardest part and how I got through it"]);
  // Filled in: each heading is followed by a plain paragraph, no placeholders.
  assert.equal((html.match(/<\/h2>\s*<p>[^<\[]{80,}<\/p>/g) ?? []).length, 3);
  assert.doesNotMatch(html, /<p class="placeholder-text">|\[Placeholder/);
  const back = html.match(/<a class="back" href="([^"]+)">/)[1];
  assert.equal(resolve("present/takeaways.html", back), "present/index.html");
  const key = html.match(/location\.href = "([^"]+)"/)[1];
  assert.equal(resolve("present/takeaways.html", key), "present/index.html");
});

test("home page: problem, solution, did it work, footer, in that order", () => {
  const html = read("index.html");
  const order = ["The problem", "The solution", "Did it work?"].map((h) => html.indexOf(`>${h}</h2>`));
  assert.ok(order.every((i) => i > 0) && order[0] < order[1] && order[1] < order[2], String(order));
  assert.ok(html.indexOf("<footer") > order[2]);
  // Word for word the same three lines (and labels) as the landing slide.
  assert.deepEqual(problemLines(html), problemLines(read("present/index.html")));
  // Solution: a button to the app and a preview image.
  const button = html.match(/<a class="btn btn-primary btn-large" href="([^"]+)">Open the app/);
  assert.equal(resolve("index.html", button[1]), "app/index.html");
  assert.match(html, /<img src="assets\/tests\/knee-to-wall\/final\.svg"[^>]*alt="[^"]{20,}"/);
  // Did it work?: exact headings, each followed by its written answer.
  const results = html.slice(order[2]);
  const headings = [...results.matchAll(/<h3>([^<]+)<\/h3>\s*<p>/g)].map((m) => m[1]);
  assert.deepEqual(headings, [
    "How it was used, and by whom:",
    "Did it fix the problem? How do you know:",
    "What you changed after testing:",
  ]);
  assert.doesNotMatch(results, /Placeholder|class="fill-in"/);
  // The third section's changes are a list.
  assert.equal((results.match(/<li>/g) ?? []).length, 4);
  // "Start presentation" button, before THE PROBLEM in the page, linking to present/.
  const start = html.match(/<a class="btn start-presentation" href="([^"]+)"><span aria-hidden="true">▶<\/span> Start presentation<\/a>/);
  assert.ok(start && html.indexOf(start[0]) < order[0]);
  assert.equal(resolve("index.html", start[1]), "present/index.html");
  // Footer: name, Presentation and the GitHub repo.
  const footer = html.slice(html.indexOf("<footer"));
  assert.match(footer, /Nick Delevaux/);
  assert.equal(resolve("index.html", footer.match(/<a href="([^"]+)">Presentation<\/a>/)[1]), "present/index.html");
  assert.match(footer, /<a href="https:\/\/github\.com\/nickdelevaux\/bmis235-html-flexibilty"[^>]*>GitHub repo<\/a>/);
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
