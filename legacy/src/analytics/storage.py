"""Read and append mobility scores and user-testing feedback as CSV files.

scores.csv: one row is one test result for one user on one date.

    date,user,test_id,left,right,notes
    2026-12-14,Sam,knee_to_wall,9.5,11.0,felt tight on the left

feedback.csv: one row is one answer to the weekly "what made it hard" question.

    submitted_at,user,week_start,answer,other_text
"""

from __future__ import annotations

import csv
import math
import os
from datetime import date, datetime, timedelta
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[3]  # repo root (this file is in legacy/src/analytics/)
USER_DATA_DIR = PROJECT_ROOT / "data" / "user"

SCORE_COLUMNS = ["date", "user", "test_id", "left", "right", "notes"]
FEEDBACK_COLUMNS = ["submitted_at", "user", "week_start", "answer", "other_text"]
# Name given to rows saved before scores had a user column.
LEGACY_USER = "Unknown"

# Scores outside this range (cm) are almost certainly typos.
MIN_SCORE, MAX_SCORE = -100.0, 100.0
# How far back a score can be dated. Keeps the streak honest: you can log a
# test you did a few days ago, but not backfill weeks you skipped.
MAX_BACKDATE_DAYS = 7
MAX_NAME_LENGTH = 40

FEEDBACK_OPTIONS = [
    "I forgot",
    "Didn't know what to do",
    "No time",
    "Nothing, I did it",
    "Other",
]


def _resolve(env_var: str, default_name: str) -> Path:
    override = os.environ.get(env_var)
    if override:
        path = Path(override).expanduser()
        return path if path.is_absolute() else PROJECT_ROOT / path
    return USER_DATA_DIR / default_name


def default_scores_path() -> Path:
    """data/user/scores.csv, unless MOBILITY_SCORES_PATH is set."""
    return _resolve("MOBILITY_SCORES_PATH", "scores.csv")


def default_feedback_path() -> Path:
    """data/user/feedback.csv, unless MOBILITY_FEEDBACK_PATH is set."""
    return _resolve("MOBILITY_FEEDBACK_PATH", "feedback.csv")


def clean_name(name: str) -> str:
    """Trim and collapse spaces. Raises ValueError for an empty or overlong name."""
    name = " ".join((name or "").split())
    if not name:
        raise ValueError("Enter a name")
    if len(name) > MAX_NAME_LENGTH:
        raise ValueError(f"Name must be {MAX_NAME_LENGTH} characters or fewer")
    return name


def match_existing_name(name: str, existing: list[str]) -> str:
    """Reuse an existing name if it differs only by case ("sam" -> "Sam")."""
    name = clean_name(name)
    for known in existing:
        if known.casefold() == name.casefold():
            return known
    return name


def _append_row(path: Path, columns: list[str], row: dict) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    write_header = not path.exists() or path.stat().st_size == 0
    with path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=columns)
        if write_header:
            writer.writeheader()
        writer.writerow(row)


def _upgrade_scores_file(path: Path) -> None:
    """Add the user column to a scores file written before multiple users."""
    if not path.exists() or path.stat().st_size == 0:
        return
    with path.open(newline="", encoding="utf-8") as fh:
        header = next(csv.reader(fh), [])
    if "user" in header:
        return
    df = pd.read_csv(path, dtype=str, keep_default_na=False)
    df["user"] = LEGACY_USER
    df[SCORE_COLUMNS].to_csv(path, index=False)


def _check_score(label: str, value: float) -> float:
    value = float(value)
    if math.isnan(value) or not (MIN_SCORE <= value <= MAX_SCORE):
        raise ValueError(f"{label} score must be between {MIN_SCORE:g} and {MAX_SCORE:g}")
    return value


def log_score(
    path: Path,
    user: str,
    test_id: str,
    left: float,
    right: float,
    on: date | None = None,
    notes: str = "",
    today: date | None = None,
) -> dict:
    """Append one result to the CSV, creating the file (and folder) if needed."""
    today = today or date.today()
    on = on or today
    if on > today:
        raise ValueError("Date can't be in the future")
    if on < today - timedelta(days=MAX_BACKDATE_DAYS):
        raise ValueError(f"Date can't be more than {MAX_BACKDATE_DAYS} days ago")
    if not test_id:
        raise ValueError("test_id is required")
    row = {
        "date": on.isoformat(),
        "user": clean_name(user),
        "test_id": test_id,
        "left": _check_score("Left", left),
        "right": _check_score("Right", right),
        "notes": " ".join(notes.split()),  # keep each row on one line
    }
    _upgrade_scores_file(Path(path))
    _append_row(path, SCORE_COLUMNS, row)
    return row


def load_scores(path: Path, user: str | None = None) -> pd.DataFrame:
    """Logged rows, oldest first, for one user or everyone.

    Returns an empty DataFrame if nothing is logged yet.
    """
    path = Path(path)
    if not path.exists() or path.stat().st_size == 0:
        return pd.DataFrame(columns=SCORE_COLUMNS).astype(
            {"left": float, "right": float, "date": "datetime64[ns]"}
        )
    df = pd.read_csv(path, dtype={"user": str, "test_id": str, "notes": str},
                     keep_default_na=False)
    if "user" not in df.columns:
        df["user"] = LEGACY_USER
    df["date"] = pd.to_datetime(df["date"])
    df["left"] = pd.to_numeric(df["left"], errors="coerce")
    df["right"] = pd.to_numeric(df["right"], errors="coerce")
    if user is not None:
        df = df[df["user"] == user]
    # Keep the file order for ties so "latest entry" means the last one written.
    return df[SCORE_COLUMNS].sort_values("date", kind="stable").reset_index(drop=True)


def list_users(path: Path) -> list[str]:
    """Everyone who has logged a score, alphabetically."""
    users = load_scores(path)["user"].dropna().unique()
    return sorted((u for u in users if u), key=str.casefold)


def log_feedback(
    path: Path,
    user: str,
    week_start: date,
    answer: str,
    other_text: str = "",
    now: datetime | None = None,
) -> dict:
    """Append one answer to the "what made it hard this week" question."""
    if answer not in FEEDBACK_OPTIONS:
        raise ValueError(f"Unknown answer: {answer!r}")
    other_text = " ".join((other_text or "").split())
    if answer == "Other" and not other_text:
        raise ValueError("Tell us what made it hard, or pick another option")
    row = {
        "submitted_at": (now or datetime.now()).isoformat(timespec="seconds"),
        "user": clean_name(user),
        "week_start": week_start.isoformat(),
        "answer": answer,
        "other_text": other_text if answer == "Other" else "",
    }
    _append_row(path, FEEDBACK_COLUMNS, row)
    return row


def load_feedback(path: Path) -> pd.DataFrame:
    path = Path(path)
    if not path.exists() or path.stat().st_size == 0:
        return pd.DataFrame(columns=FEEDBACK_COLUMNS)
    return pd.read_csv(path, dtype=str, keep_default_na=False)


def answered_this_week(path: Path, user: str, week_start: date) -> bool:
    """True if this user already answered the feedback question for this week."""
    df = load_feedback(path)
    return bool(((df["user"] == user) & (df["week_start"] == week_start.isoformat())).any())
