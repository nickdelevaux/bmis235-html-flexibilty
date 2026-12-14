# Mobility Tracker

> The problem I'm solving for is inconsistent mobility habits in recreational athletes.

A weekly check-in app. Do three quick mobility tests, log left and right scores, and watch your progress and testing streak over time. See [docs/claim.md](docs/claim.md).

## Setup

Requires Python 3.10+.

```bash
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # optional
```

## Run

```bash
python scripts/fetch_exercises.py   # refreshes data/exercises/stretches.json
streamlit run src/app.py            # opens http://localhost:8501
pytest                              # runs the analytics tests
```

Run all commands from the project root.

## How scoring works

- **Every test is scored in cm, and higher is better.** Sit-and-reach and shoulder reach can be negative (short of your toes, or a gap between your hands).
- **Each test has a left and a right score.** The side is the foot tested (knee-to-wall), the straight leg (sit-and-reach), or the arm reaching over the shoulder (shoulder reach).
- **Weeks start on Monday.** If you log a test twice in one week, the later entry counts.
- **The streak** counts consecutive weeks with at least one test logged. It doesn't reset until a full week is missed.

Scores are saved to `data/user/scores.csv`, which is gitignored. Set `MOBILITY_SCORES_PATH` in `.env` to store them elsewhere.

## Project layout

```
data/
  exercises/    stretches.json (generated) + SOURCE.md (source and license)
  tests/        mobility_tests.json (the 3 tests)
  user/         your logged scores (gitignored)
scripts/        fetch_exercises.py
src/
  analytics/    CSV storage, weekly progress, consistency streak
  automation/   not built yet
  ai/           not built yet (coach.py, safety.py, prompts/)
  app.py        Streamlit app
tests/          pytest tests for src/analytics
docs/           claim.md, user-testing.md, changes.md
```

## Data source

Stretches come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), released into the public domain under the Unlicense. See [data/exercises/SOURCE.md](data/exercises/SOURCE.md).
