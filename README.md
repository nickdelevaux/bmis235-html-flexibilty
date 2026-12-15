# Mobility Tracker

> The problem I'm solving for is inconsistent mobility habits in recreational athletes.

A weekly check-in app. Do three quick mobility tests, log left and right scores, and watch your progress and testing streak over time. See [docs/claim.md](docs/claim.md).

The site has three parts:

- **Home page** at `/` (`index.html`): one scrolling page with three sections, The problem, The solution and Did it work?
- **The app** at `/app/` (`app/index.html`).
- **A 2-slide presentation** at `/present/`: `present/index.html` (the landing slide) and `present/takeaways.html`.

Both are plain HTML, CSS and JavaScript with no build step, so the site can be hosted on any static host, such as Cloudflare Pages. The earlier Python/Streamlit version is in [legacy/](legacy/).

## Presenting

1. Open `/present/` and go full-screen (F11, or Ctrl+Cmd+F on a Mac). Each slide is a 16:9 box that fills a laptop screen.
2. **Landing slide:** your name, the three-line problem statement, and two cards. **The solution** opens the app; **Takeaways** opens the second slide.
3. **Moving between slides:** the arrow keys and a presentation clicker (Page Up/Down) work too.
4. **Showing the progress chart:** in the app, pick **🧪 Demo (sample data)** from the tester list. It has 6 weeks of sample scores and is labelled on screen as "Sample data, not real results".
   - Demo data lives in memory only. It never mixes with real testers' data or "Export all", and refreshing the page resets it.
   - Logging a score in the demo adds week 7 to the chart, which is a good live step in the talk.
5. **Editing the text:**
   - **Problem statement:** it's in both `present/index.html` and the home page, `index.html`. Edit both: `npm test` fails if they differ.
   - **Takeaways:** they're placeholders in `present/takeaways.html`. Replace each `[Placeholder: …]` and remove its `class="placeholder-text"`.
   - **"Did it work?":** its three placeholders are in `index.html`. Replace each one and remove its `class="fill-in"`.

## Run it locally

The app loads its data with `fetch()`, so open it through a web server, not by double-clicking the HTML file. From the project root:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000 for the home page, http://localhost:8000/app/ for the app, or http://localhost:8000/present/ for the slides. Any static server works (for example `npx serve`).

## Deploy to Cloudflare Pages

**From Git:** in Cloudflare, go to Workers & Pages, then Create, then Pages, and connect this repository. Then use these settings:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | *(leave empty)* |
| Build output directory | `/` |

**Without Git:** choose "Upload assets" and upload the project folder.

Charts load Chart.js 4.6.3 from the jsDelivr CDN, pinned with an integrity hash. If the CDN can't be reached, the app still saves scores and shows a message where the chart would be.

## Test diagrams and videos

Each test shows three SVG diagrams in `assets/tests/<test>/`: start, final position and a common mistake. They are drawn by `scripts/draw-test-diagrams.mjs`; after editing it, run `npm run draw:diagrams`. To add an optional demo video, or to swap a diagram for a photo, see [assets/tests/README.md](assets/tests/README.md).

## Tests

```bash
npm test
```

This runs the Node tests for the scoring logic in `js/analytics.js` and `js/storage.js`. It needs Node 18+ and nothing to install.

## How scoring works

- **Every test is scored in cm, and higher is better.** Sit-and-reach and shoulder reach can be negative (short of your toes, or a gap between your hands).
- **Each test has a left and a right score.** The side is the foot tested (knee-to-wall), the straight leg (sit-and-reach), or the arm reaching over the shoulder (back scratch).
- **Weeks start on Monday.** If you log a test twice in one week, the later entry counts.
- **The streak** counts consecutive weeks with at least one test logged. A banner shows whether this week is logged yet and how many days are left, so a streak never looks active after someone stops.
- **Small changes are flagged.** For knee-to-wall, a change under 1.5 cm since your first week is shown in grey with "Within measurement error, may not be a real change". That's the error figure from the source study.
- **Scores can be dated up to 7 days back,** so you can log a test you did a few days ago, but you can't backfill weeks you skipped.

## Testers and data

- **Saved in the browser:** scores and feedback answers are kept in that browser's `localStorage`. Nothing is sent to a server.
  - Each tester's data stays on the device and browser they used.
  - Clearing browsing data, or using a private window, loses it.
- **Picking a name:** pick your name at the top, or add a new one. There are no passwords, so anyone using the same browser can see the names and switch between them.
- **Collecting results:** after a session, have each tester press **Export my data (CSV)**, or use **Export all data on this device** in the footer, and send you the file.
  - The CSV has one row per score (`record_type` = `score`) and one row per feedback answer (`record_type` = `feedback`).
  - Exports from several testers can be combined by stacking the files and keeping one header row.

See [docs/user-testing.md](docs/user-testing.md) for the session template.

## Project layout

```
index.html          home page: the problem, the solution, did it work?
app/index.html      the app
present/
  index.html        landing slide
  takeaways.html    second slide
css/
  styles.css        app styles (shared colours and font)
  home.css          home page layout
  slides.css        slide layout (16:9)
js/                 shared by the app; paths resolve from js/, not the page
  app.js            page and event handling
  demo.js           sample scores for the Demo profile
  analytics.js      scoring logic: weeks, streaks, validation, CSV (no DOM)
  storage.js        localStorage wrapper
assets/
  stretches/        start/end images for the stretches shown (npm run fetch:images)
  tests/            test diagrams (SVG) and optional demo videos; see assets/tests/README.md
data/
  exercises/        stretches.json + SOURCE.md (source and license)
  tests/            mobility_tests.json (the 3 tests) + SOURCES.md (source checks)
scripts/            fetch-stretch-images.mjs, draw-test-diagrams.mjs
tests/              Node tests (npm test)
404.html            "not found" page for Cloudflare Pages
docs/               claim.md, user-testing.md, changes.md
legacy/             the earlier Python/Streamlit version
```

## Data sources

- **Stretches:** from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is public domain (Unlicense). See [data/exercises/SOURCE.md](data/exercises/SOURCE.md).
- **Mobility tests:** each test's instructions were checked against its source. See [data/tests/SOURCES.md](data/tests/SOURCES.md).
