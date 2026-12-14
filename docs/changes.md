# Changes

## Step 1: data and tracking

- Added `scripts/fetch_exercises.py`: saves the 123 stretching exercises from free-exercise-db to `data/exercises/stretches.json`.
- Added `data/tests/mobility_tests.json` with 3 tests. `source_url` is still TODO for each.
- Added `src/analytics/` (CSV storage, weekly progress, consistency streak) and the Streamlit app `src/app.py`.
- Created empty placeholders for `src/automation/` and `src/ai/`.

## Not built yet

- Automation (reminders, scheduled check-ins)
- AI coach (`src/ai/coach.py`, `src/ai/safety.py`, `src/ai/prompts/`)
