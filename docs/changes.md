# Changes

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
- **Knee-to-wall:** `source_url` now points to the free full text on PMC (PMC3362988), but the test is **not checked yet**. PubMed and PMC both block automated access, so the instructions are unchanged.
- **App:** each test shows its source note and a link to its source.

## Step 2: ready for user testing

- **Multiple users:** a name picker at the top, with no passwords. Scores are saved with a `user` column, and each tester sees only their own data. Names that differ only by case ("sam" / "Sam") count as the same person. Score files from step 1 get the `user` column added automatically, with old rows labelled "Unknown".
- **Honest streak:** a banner shows "Logged this week ✓" or "Not logged yet this week, X days left". When this week isn't logged, a note under the streak says it ends Sunday. Scores can only be dated up to 7 days back, so past weeks can't be backfilled.
- **Test clarity:** short steps and a "Common mistakes" line under each test, plus a source link once `source_url` is filled in.
- **Feedback question:** after saving, an optional question: "What made it hard to do your mobility work this week?" Answers go to `data/user/feedback.csv`, asked once per tester per week.
- **docs/user-testing.md:** replaced with a session template.
- **Pending:** checking each test's instructions against its `source_url`. The sources haven't been added to the repo yet.

## Step 1: data and tracking

- Added `scripts/fetch_exercises.py`: saves the 123 stretching exercises from free-exercise-db to `data/exercises/stretches.json`.
- Added `data/tests/mobility_tests.json` with 3 tests. `source_url` is still TODO for each.
- Added `src/analytics/` (CSV storage, weekly progress, consistency streak) and the Streamlit app `src/app.py`.
- Created empty placeholders for `src/automation/` and `src/ai/`.

## Not built yet

- Automation (reminders, scheduled check-ins)
- AI coach (`src/ai/coach.py`, `src/ai/safety.py`, `src/ai/prompts/`)
