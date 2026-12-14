from datetime import date

import pytest

from analytics import (
    consistency,
    load_scores,
    load_tests,
    log_score,
    summarize,
    to_long,
    week_start,
    weekly_scores,
)


def test_load_tests_has_three_tests_with_required_fields():
    tests = load_tests()
    assert [t.id for t in tests] == ["knee_to_wall", "sit_and_reach", "shoulder_reach"]
    for t in tests:
        assert t.name and t.units and t.body_area and t.instructions
        assert t.source_url == "TODO"


def test_load_scores_missing_file_is_empty(tmp_path):
    assert load_scores(tmp_path / "nope.csv").empty


def test_log_and_load_round_trip(tmp_path):
    path = tmp_path / "user" / "scores.csv"
    log_score(path, "knee_to_wall", 9.5, 11, on=date(2026, 12, 1), notes="tight, left side")
    log_score(path, "sit_and_reach", -3, -1.5, on=date(2026, 12, 8))
    df = load_scores(path)
    assert list(df["test_id"]) == ["knee_to_wall", "sit_and_reach"]
    assert df.loc[0, "notes"] == "tight, left side"
    assert df.loc[1, "left"] == -3.0
    assert df.loc[1, "notes"] == ""


@pytest.mark.parametrize("left,right", [(float("nan"), 1), (1, 500), (-101, 0)])
def test_log_rejects_bad_scores(tmp_path, left, right):
    with pytest.raises(ValueError):
        log_score(tmp_path / "s.csv", "knee_to_wall", left, right, on=date(2026, 12, 1))


def test_log_rejects_future_date(tmp_path):
    with pytest.raises(ValueError):
        log_score(tmp_path / "s.csv", "knee_to_wall", 1, 1, on=date(2999, 1, 1))


def test_week_start_is_monday():
    assert week_start(date(2026, 12, 13)) == date(2026, 12, 7)  # Sunday
    assert week_start(date(2026, 12, 14)) == date(2026, 12, 14)  # Monday


def test_weekly_keeps_latest_entry_per_week(tmp_path):
    path = tmp_path / "s.csv"
    log_score(path, "knee_to_wall", 8, 10, on=date(2026, 12, 1))
    log_score(path, "knee_to_wall", 9, 10.5, on=date(2026, 12, 3))  # same week, re-test
    log_score(path, "knee_to_wall", 10, 11, on=date(2026, 12, 9))
    weekly = weekly_scores(load_scores(path), "knee_to_wall")
    assert list(weekly["left"]) == [9, 10]
    assert list(weekly["asymmetry"]) == [1.5, 1]

    s = summarize(weekly)
    assert (s.weeks_logged, s.change_left, s.change_right) == (2, 1, 0.5)
    assert len(to_long(weekly)) == 4


def test_consistency_streak(tmp_path):
    path = tmp_path / "s.csv"
    for d in [date(2026, 11, 2), date(2026, 11, 23), date(2026, 11, 30), date(2026, 12, 8)]:
        log_score(path, "knee_to_wall", 1, 1, on=d)
    scores = load_scores(path)
    # Week of Dec 14 not logged yet: streak counts back from last week (3 weeks).
    c = consistency(scores, today=date(2026, 12, 14), window=8)
    assert c.current_streak == 3
    assert c.weeks_logged_recent == 4
    # A missed week breaks the streak.
    assert consistency(scores, today=date(2026, 12, 21)).current_streak == 0


def test_consistency_empty():
    assert consistency(load_scores("/nonexistent.csv")).current_streak == 0
