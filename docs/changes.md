# Changes

## Step 9: home page for grading

- **The slides moved to `/present/`** (`present/index.html` and `present/takeaways.html`).
  - All links were updated.
  - The arrow keys and Page Up/Down still move between slides.
  - The takeaways "← Back" link goes to `/present/`.
- **The root `index.html` is now a single scrolling page,** in this order:
  1. **The problem:** the three lines from the landing slide, word for word. `npm test` checks that they match.
  2. **The solution:** a short description of the Mobility Tracker, a large "Open the app" button, and the knee-to-wall diagram as a preview.
  3. **Did it work?:** three subsections with marked placeholders to fill in: "How it was used, and by whom:", "Did it fix the problem? How do you know:" and "What you changed after testing:".
  4. **Footer:** the name, plus links to the Presentation and the GitHub repo.
- **App and 404 links:** the app's top link is now "← Home", with a separate "Presentation" link. `404.html` links to all three parts of the site.

## Step 8: presentation slides and a Demo profile

- **The app moved to `/app/`** (`app/index.html`).
  - `css/`, `js/`, `data/` and `assets/` stay at the root and are shared.
  - The app finds its data and images relative to `js/app.js`, so it works at `/app/` and `/app`.
  - A "← Presentation" link at the top goes back to the slides.
- **Landing slide (`index.html`):**
  - your name at the top
  - the three-line problem statement on the left
  - two cards on the right: **The solution** opens the app; **Takeaways** opens the second slide
- **Takeaways slide (`takeaways.html`):** three sections with placeholder text to fill in ("What this made me think", "My biggest lesson", "The hardest part and how I got through it"), plus a back link.
- **Slide style:** both slides are 16:9 and use the app's colours, font and corner radius. Text scales with the screen: the body text is about 24 px at 1440 px wide and 32 px at 1920 px. On phones, the slides reflow into one column.
- **Navigation:** arrow keys and Page Up/Down move between slides, so a presentation clicker works.
- **Demo profile:** "🧪 Demo (sample data)" in the tester list has 6 weeks of sample scores, ending last week, to show how the progress chart works.
  - It's labelled "Sample data, not real results" in a banner, next to the Progress heading, and in each entry's notes.
  - It runs on an in-memory store, so it never touches localStorage or "Export all", and refreshing resets it.
  - The knee-to-wall right side improves by only 1.2 cm, so the demo also shows the "within measurement error" note.
- **`404.html`** now links to both the app and the presentation.

## Step 7: diagrams instead of photos

- **Diagrams:** the 9 test images (start, final and mistake for each test) are now simple SVG diagrams rather than photos that were still to come.
  - Knee-to-wall and sit-and-reach are side views; back scratch is drawn from behind.
  - Each shows the wall, tape or ruler, with labels on the key points ("Heel stays down", "Knee just touches the wall, over the 2nd toe").
  - Mistakes are drawn in red with an X.
  - All 9 come from one script, `scripts/draw-test-diagrams.mjs` (run with `npm run draw:diagrams`), so the style stays consistent.
- **Data:** file names in `mobility_tests.json` changed from `.jpg` to `.svg`, and the alt text now describes each diagram.
- **Placeholders removed:** the "Photo coming soon" placeholders and their code are gone. A missing demo video is still hidden.
- **Layout:** each diagram's labels need room to be readable.
  - Phones: diagrams are one per row (about 330 px wide).
  - Wider screens: start and final sit side by side, with the 3 steps beside the mistake below them.
  - Tapping a diagram opens it full size for zooming.

## Step 6: more visual, fewer words

- **Short steps:** each test shows 3 short steps next to its photos. The checked protocol hasn't changed. It's still in `instructions`, now under a closed **More details** section with the source note, measurement-error note and source link. The new short steps are in `quick_steps`.
- **Score hint:** the trial rule (for example "Average of 3 tries per foot, after 3 practice tries") sits right above the score boxes, so it isn't lost in the details.
- **Photo slots:** each test has start, final and mistake photos, plus an optional demo video, in `assets/tests/<test>/`. File names and what each should show are in `assets/tests/README.md`.
  - A missing photo shows "📷 Photo coming soon".
  - A missing video is hidden.
  - Videos are muted, looping, `playsinline`, with controls. They aren't autoplayed, and are only requested when the test scrolls near the screen.
- **Stretch images:** each stretch under "Stretches for this area" shows its start and end images, copied into `assets/stretches/` by `npm run fetch:images`. The stretch's own steps are under "How to do it".
- **Images:** every image has alt text and `loading="lazy"`. Stretch images load only after their section is opened. Test-photo alt text is in `mobility_tests.json` and describes what each photo should show.
- **Layout:** photos sit beside the steps on wider screens and stack above them on phones, with any demo video after the steps.
- **Shorter mistake line** for knee-to-wall: "Heel lifting off the floor. Film your heel from the side or have a partner watch it."
- **Added `404.html`:** without it, Cloudflare Pages answers missing files, such as photos not added yet, with the app page. The app handles that either way.

## Step 5: static version for Cloudflare Pages

The app is now plain HTML, CSS and JavaScript at the repo root (`index.html`, `css/`, `js/`), with no build step. The Python/Streamlit version moved to `legacy/` and still runs from there. The simple home page that was at the root moved to `legacy/homepage.html`, and your name is now in the app's footer.

- **Same features:** name picker, the 3 checked tests with their steps, common mistakes, source notes and links, left/right entry, this week's status, streak and weeks tested, progress charts, the "within measurement error" note, the feedback question (once per tester per week), and the logged-entries table.
- **Storage:** scores and feedback are saved in the browser's `localStorage` instead of CSV files.
- **Data loading:** `mobility_tests.json` and `stretches.json` are loaded with `fetch()`.
- **Charts:** Chart.js 4.6.3 from jsDelivr, pinned with an integrity hash.
- **Export:** "Export my data (CSV)" exports the current tester's records. "Export all data on this device" in the footer exports everyone's. Text that a spreadsheet might run as a formula is made safe.
- **Tests:** the scoring logic is in `js/analytics.js`, with Node tests in `tests/` (`npm test`) that mirror the Python tests.

### What works differently from the Python version

- **Data lives in each browser.** Testers on different phones don't share data, and you collect results with the CSV export. Clearing browsing data, or closing a private window, deletes it. Scores saved by the Python version (`data/user/*.csv`) aren't imported.
- **Names are per browser.** The picker only lists people who used that browser.
- **The selected name survives a page reload** in the same tab. The Python version forgot it on reload. Closing the tab still forgets it.
- **"Today" is the tester's own device date.** The Python version used the date on the machine running Streamlit.
- **Saved tests are cleared after saving.** Rejected entries stay for fixing. The Python version kept every value, so pressing Save again logged the same scores twice.
- **No "since first week" change in the first week.** The Python version showed "+0".
- **New: "Stretches for this area"** under each test lists related stretches from `stretches.json`: calves for knee-to-wall, hamstrings for sit-and-reach, shoulders for back scratch. The Python version didn't show stretches.
- **Charts look slightly different.** Right is a dashed orange line, where it used to be light blue. The x-axis is labelled only at logged weeks, still spaced to scale. If the CDN can't be reached, a message replaces the chart, and saving still works.
- **The CSV export replaces "Download my scores".** It now includes feedback answers too, in one file with a `record_type` column.
- **Typing letters into a score box** gives the "between -100 and 100" error. Streamlit's number box didn't accept letters at all.

## Step 4: knee-to-wall checked against Konor et al. (2012)

Full details and quotes are in [data/tests/SOURCES.md](../data/tests/SOURCES.md).

- **Instructions rewritten to match the paper's Methods:**
  - a standing lunge (it was half-kneeling)
  - barefoot, two fingers of each hand on the wall, starting with the big toe 10 cm from the wall
  - the knee kept in line with the second toe
  - 1 cm steps, then fine-tuning
  - scored to 0.1 cm, as the average of 3 tests after 3 practice tries (it was "best of 3")
- **Common mistake:** heel lifting. Because users test alone, it tells them to film their heel from the side or have a partner watch.
- **Source note in the app:** the 1.5 cm error figure comes from healthy 20–34-year-olds measured by a trained rater, so measuring yourself may be less precise.
- **Measurement-error note on the progress chart:** when a side's change since the first week is under 1.5 cm, the change shows in grey and the chart says "Within measurement error, may not be a real change." This applies to knee-to-wall only, the one test with a source error figure.
- **`source_url`** is now the PMC full text.
- **New fields in `mobility_tests.json`:**
  - `source_checked`: all 3 tests are now checked
  - `mdc`: knee-to-wall only, 1.5
  - `input_step`: 0.1 cm for knee-to-wall, 0.5 cm for sit-and-reach and 1 cm for back scratch, matching each source's precision

## Step 3: test instructions checked against sources

Full details and quotes are in [data/tests/SOURCES.md](../data/tests/SOURCES.md).

- **Back-saver sit-and-reach:** matched to López-Miñarro et al. (2009).
  - Record the average of 3 reaches, not the best.
  - Added a 5-minute warm-up, shoes off, right hand over left, and the nearest 0.5 cm.
  - Removed the 2-second hold and "don't bounce", which the paper doesn't support.
  - Body area is now hamstrings only, not lower back.
  - Added an app note: use it for tracking change, not diagnosis. Its validity was only slightly, and not significantly, lower than the standard test.
- **Back scratch:** matched to Topend Sports (Senior Fitness Test).
  - Practise twice, test twice, keep the better score, nearest cm.
  - Added the hand positions, a helper to measure, and stopping if it hurts.
  - Added an app note: it's a senior (60+) protocol, recording each side separately is our variation, and scores are for personal progress, not norms.
- **Knee-to-wall:** at this step its `source_url` pointed to the PMC full text, but the test wasn't checked yet. It was checked in step 4.
- **App:** each test shows its source note and a link to its source.

## Step 2: ready for user testing

- **Multiple users:** a name picker at the top, with no passwords. Scores are saved with a `user` column, and each tester sees only their own data. Names that differ only by case ("sam" / "Sam") count as the same person. Score files from step 1 get the `user` column added automatically, with old rows labelled "Unknown".
- **Honest streak:** a banner shows "Logged this week ✓" or "Not logged yet this week, X days left". When this week isn't logged, a note under the streak says it ends Sunday. Scores can only be dated up to 7 days back, so past weeks can't be backfilled.
- **Test clarity:** short steps and a "Common mistakes" line under each test, plus a source link once `source_url` is filled in.
- **Feedback question:** after saving, an optional question: "What made it hard to do your mobility work this week?" Answers go to `data/user/feedback.csv`, asked once per tester per week.
- **docs/user-testing.md:** replaced with a session template.
- **Pending:** checking each test's instructions against its `source_url`. The sources haven't been added to the repo yet.

## Step 1: data and tracking

- Added `scripts/fetch_exercises.py` (now `legacy/scripts/`): saves the 123 stretching exercises from free-exercise-db to `data/exercises/stretches.json`.
- Added `data/tests/mobility_tests.json` with 3 tests. `source_url` is still TODO for each.
- Added `src/analytics/` (CSV storage, weekly progress, consistency streak) and the Streamlit app `src/app.py`.
- Created empty placeholders for `src/automation/` and `src/ai/`.

## Not built yet

- Automation (reminders, scheduled check-ins)
- AI coach (`src/ai/coach.py`, `src/ai/safety.py`, `src/ai/prompts/`)
