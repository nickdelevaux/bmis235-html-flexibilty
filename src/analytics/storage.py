"""Read and append weekly mobility scores in a CSV file.

One row is one test result on one date, with a score for each side:

    date,test_id,left,right,notes
    2026-12-14,knee_to_wall,9.5,11.0,felt tight on the left
"""

from __future__ import annotations

import csv
import math
import os
from datetime import date
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[2]
COLUMNS = ["date", "test_id", "left", "right", "notes"]
# Scores outside this range (cm) are almost certainly typos.
MIN_SCORE, MAX_SCORE = -100.0, 100.0


def default_scores_path() -> Path:
    """data/user/scores.csv, unless MOBILITY_SCORES_PATH is set."""
    override = os.environ.get("MOBILITY_SCORES_PATH")
    if override:
        path = Path(override).expanduser()
        return path if path.is_absolute() else PROJECT_ROOT / path
    return PROJECT_ROOT / "data" / "user" / "scores.csv"


def _check_score(label: str, value: float) -> float:
    value = float(value)
    if math.isnan(value) or not (MIN_SCORE <= value <= MAX_SCORE):
        raise ValueError(f"{label} score must be between {MIN_SCORE:g} and {MAX_SCORE:g}")
    return value


def log_score(
    path: Path,
    test_id: str,
    left: float,
    right: float,
    on: date | None = None,
    notes: str = "",
) -> dict:
    """Append one result to the CSV, creating the file (and folder) if needed."""
    on = on or date.today()
    if on > date.today():
        raise ValueError("Date can't be in the future")
    if not test_id:
        raise ValueError("test_id is required")
    row = {
        "date": on.isoformat(),
        "test_id": test_id,
        "left": _check_score("Left", left),
        "right": _check_score("Right", right),
        "notes": " ".join(notes.split()),  # keep each row on one line
    }
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    write_header = not path.exists() or path.stat().st_size == 0
    with path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=COLUMNS)
        if write_header:
            writer.writeheader()
        writer.writerow(row)
    return row


def load_scores(path: Path) -> pd.DataFrame:
    """All logged rows, oldest first. Empty DataFrame if nothing is logged yet."""
    path = Path(path)
    if not path.exists() or path.stat().st_size == 0:
        return pd.DataFrame(columns=COLUMNS).astype(
            {"left": float, "right": float, "date": "datetime64[ns]"}
        )
    df = pd.read_csv(path, dtype={"test_id": str, "notes": str}, keep_default_na=False)
    df["date"] = pd.to_datetime(df["date"])
    df["left"] = pd.to_numeric(df["left"], errors="coerce")
    df["right"] = pd.to_numeric(df["right"], errors="coerce")
    # Keep the file order for ties so "latest entry" means the last one written.
    return df.sort_values("date", kind="stable").reset_index(drop=True)
