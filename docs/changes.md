# Changes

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
