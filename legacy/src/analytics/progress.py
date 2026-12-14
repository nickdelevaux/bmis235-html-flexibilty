"""Turn logged scores into weekly progress and consistency numbers.

Weeks start on Monday. If a test is logged more than once in a week, the
latest entry that week counts (a re-test replaces the earlier one).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import pandas as pd


def week_start(d: date | pd.Timestamp) -> date:
    d = pd.Timestamp(d).date()
    return d - timedelta(days=d.weekday())


def weekly_scores(scores: pd.DataFrame, test_id: str | None = None) -> pd.DataFrame:
    """One row per (week, test): week, test_id, left, right, asymmetry."""
    df = scores if test_id is None else scores[scores["test_id"] == test_id]
    if df.empty:
        return pd.DataFrame(columns=["week", "test_id", "left", "right", "asymmetry"])
    df = df.assign(week=df["date"].map(week_start))
    weekly = (
        df.groupby(["test_id", "week"], sort=True)
        .tail(1)  # rows are oldest-first, so tail(1) is the week's latest entry
        .sort_values(["test_id", "week"])
        [["week", "test_id", "left", "right"]]
        .reset_index(drop=True)
    )
    weekly["asymmetry"] = (weekly["left"] - weekly["right"]).abs()
    return weekly


def to_long(weekly: pd.DataFrame) -> pd.DataFrame:
    """Reshape to week / side / score, the shape a line chart wants."""
    return weekly.melt(
        id_vars=["week", "test_id"], value_vars=["left", "right"],
        var_name="side", value_name="score",
    )


@dataclass(frozen=True)
class TestSummary:
    weeks_logged: int
    latest_left: float
    latest_right: float
    change_left: float  # latest minus first logged week
    change_right: float
    latest_asymmetry: float


def summarize(weekly_for_test: pd.DataFrame) -> TestSummary | None:
    if weekly_for_test.empty:
        return None
    first, last = weekly_for_test.iloc[0], weekly_for_test.iloc[-1]
    return TestSummary(
        weeks_logged=len(weekly_for_test),
        latest_left=float(last["left"]),
        latest_right=float(last["right"]),
        change_left=float(last["left"] - first["left"]),
        change_right=float(last["right"] - first["right"]),
        latest_asymmetry=float(last["asymmetry"]),
    )


@dataclass(frozen=True)
class WeekStatus:
    logged: bool
    days_left: int  # days left in this week, counting today (Sunday = 1)
    week_start: date

    @property
    def message(self) -> str:
        if self.logged:
            return "Logged this week ✓"
        if self.days_left == 1:
            return "Not logged yet this week, today is the last day"
        return f"Not logged yet this week, {self.days_left} days left"


def week_status(scores: pd.DataFrame, today: date | None = None) -> WeekStatus:
    """Whether any test has been logged in the current (Monday-Sunday) week."""
    today = today or date.today()
    start = week_start(today)
    logged = bool(len(scores)) and any(week_start(d) == start for d in scores["date"])
    return WeekStatus(logged=logged, days_left=7 - today.weekday(), week_start=start)


@dataclass(frozen=True)
class Consistency:
    current_streak: int  # consecutive weeks with any test logged, up to this week
    weeks_logged_recent: int  # weeks with any test logged in the last `window` weeks
    window: int


def consistency(scores: pd.DataFrame, today: date | None = None, window: int = 8) -> Consistency:
    """How regularly the user tests, which is the habit the app is trying to build.

    The streak still counts if this week hasn't been logged yet, so it doesn't
    reset to 0 every Monday morning.
    """
    today = today or date.today()
    if scores.empty:
        return Consistency(0, 0, window)
    logged = {week_start(d) for d in scores["date"]}
    this_week = week_start(today)

    streak = 0
    week = this_week if this_week in logged else this_week - timedelta(weeks=1)
    while week in logged:
        streak += 1
        week -= timedelta(weeks=1)

    recent = {this_week - timedelta(weeks=i) for i in range(window)}
    return Consistency(streak, len(logged & recent), window)
