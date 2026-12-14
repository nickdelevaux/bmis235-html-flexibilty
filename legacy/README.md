# Legacy: Python/Streamlit version

This is the first version of the Mobility Tracker. It's kept for reference. The live app is the static version at the repo root.

It still runs. It reads the shared `data/` folder at the repo root, and saves scores to `data/user/scores.csv` and `data/user/feedback.csv`, which are gitignored. **Data doesn't move between versions:** the static app saves to the browser instead.

## Run

From this `legacy/` folder:

```bash
python3 -m venv .venv
```

```bash
source .venv/bin/activate
```

```bash
pip install -r requirements.txt
```

```bash
streamlit run src/app.py
```

```bash
pytest
```

## Refresh the exercise data

`scripts/fetch_exercises.py` downloads free-exercise-db and rewrites `data/exercises/stretches.json` at the repo root, which both versions use:

```bash
python scripts/fetch_exercises.py
```

## Also here

`homepage.html` is the simple home page that used to sit at the repo root, before the mobility app replaced it.
