from datetime import date, datetime

import pytest

from analytics import (
    FEEDBACK_OPTIONS,
    consistency,
    list_users,
    load_feedback,
    load_scores,
    load_tests,
    log_feedback,
    log_score,
    match_existing_name,
    summarize,
    to_long,
    week_start,
    week_status,
    weekly_scores,
)

TODAY = date(2026, 12, 14)  # a Monday


def log(path, user="Sam", test_id="knee_to_wall", left=1, right=1, on=TODAY, **kw):
    return log_score(path, user, test_id, left, right, on=on, today=TODAY, **kw)


# ----------------------------------------------------------------- test catalog

def test_load_tests_has_three_tests_with_required_fields():
    tests = load_tests()
    assert [t.id for t in tests] == ["knee_to_wall", "sit_and_reach", "shoulder_reach"]
    for t in tests:
        assert t.name and t.units and t.body_area and t.source_url
        assert 2 <= len(t.instructions) <= 5, "keep steps short for first-time users"
        assert t.common_mistakes
        assert t.source_url.startswith("https://")


def test_source_notes_cover_the_known_caveats():
    tests = {t.id: t for t in load_tests()}
    assert "Senior Fitness Test" in tests["shoulder_reach"].source_note
    assert "our variation" in tests["shoulder_reach"].source_note
    assert "not to compare against norms" in tests["shoulder_reach"].source_note
    assert "not to diagnose" in tests["sit_and_reach"].source_note


# ---------------------------------------------------------------------- scores

def test_load_scores_missing_file_is_empty(tmp_path):
    assert load_scores(tmp_path / "nope.csv").empty
    assert list_users(tmp_path / "nope.csv") == []


def test_log_and_load_round_trip(tmp_path):
    path = tmp_path / "user" / "scores.csv"
    log(path, left=9.5, right=11, on=date(2026, 12, 8), notes="tight, left side")
    log(path, test_id="sit_and_reach", left=-3, right=-1.5)
    df = load_scores(path)
    assert list(df["test_id"]) == ["knee_to_wall", "sit_and_reach"]
    assert list(df["user"]) == ["Sam", "Sam"]
    assert df.loc[0, "notes"] == "tight, left side"
    assert df.loc[1, "left"] == -3.0


def test_users_are_kept_separate(tmp_path):
    path = tmp_path / "s.csv"
    log(path, user="Sam", left=5)
    log(path, user="alex", left=7)
    log(path, user="  Sam  ", left=6)  # extra spaces are trimmed
    assert list_users(path) == ["alex", "Sam"]
    assert list(load_scores(path, user="Sam")["left"]) == [5, 6]
    assert list(load_scores(path, user="alex")["left"]) == [7]
    assert load_scores(path, user="Nobody").empty


def test_match_existing_name_ignores_case():
    assert match_existing_name(" sam ", ["Alex", "Sam"]) == "Sam"
    assert match_existing_name("Jo  Lee", ["Alex"]) == "Jo Lee"
    with pytest.raises(ValueError):
        match_existing_name("   ", [])
    with pytest.raises(ValueError):
        match_existing_name("x" * 41, [])


def test_old_scores_file_without_user_column_is_upgraded(tmp_path):
    path = tmp_path / "s.csv"
    path.write_text("date,test_id,left,right,notes\n2026-12-07,knee_to_wall,8,10,\n")
    assert list(load_scores(path)["user"]) == ["Unknown"]  # readable before upgrade
    log(path, user="Sam", left=9)
    df = load_scores(path)
    assert list(df["user"]) == ["Unknown", "Sam"]
    assert list(df["left"]) == [8, 9]
    assert path.read_text().splitlines()[0] == "date,user,test_id,left,right,notes"


@pytest.mark.parametrize("left,right", [(float("nan"), 1), (1, 500), (-101, 0)])
def test_log_rejects_bad_scores(tmp_path, left, right):
    with pytest.raises(ValueError):
        log(tmp_path / "s.csv", left=left, right=right)


@pytest.mark.parametrize("on", [date(2026, 12, 15), date(2026, 12, 6)])
def test_log_rejects_future_or_backfilled_dates(tmp_path, on):
    with pytest.raises(ValueError):
        log(tmp_path / "s.csv", on=on)


def test_log_allows_up_to_seven_days_back(tmp_path):
    log(tmp_path / "s.csv", on=date(2026, 12, 7))


def test_log_requires_a_user(tmp_path):
    with pytest.raises(ValueError):
        log(tmp_path / "s.csv", user=" ")


# -------------------------------------------------------------------- progress

def test_week_start_is_monday():
    assert week_start(date(2026, 12, 13)) == date(2026, 12, 7)  # Sunday
    assert week_start(date(2026, 12, 14)) == date(2026, 12, 14)  # Monday


def test_weekly_keeps_latest_entry_per_week(tmp_path):
    path = tmp_path / "s.csv"
    log(path, left=8, right=10, on=date(2026, 12, 8))
    log(path, left=9, right=10.5, on=date(2026, 12, 10))  # same week, re-test
    log(path, left=10, right=11, on=TODAY)
    weekly = weekly_scores(load_scores(path), "knee_to_wall")
    assert list(weekly["left"]) == [9, 10]
    assert list(weekly["asymmetry"]) == [1.5, 1]

    s = summarize(weekly)
    assert (s.weeks_logged, s.change_left, s.change_right) == (2, 1, 0.5)
    assert len(to_long(weekly)) == 4


def scores_on(tmp_path, *dates):
    """Scores logged on the given dates, bypassing the backdate limit."""
    path = tmp_path / "s.csv"
    for d in dates:
        log_score(path, "Sam", "knee_to_wall", 1, 1, on=d, today=d)
    return load_scores(path)


def test_week_status_messages(tmp_path):
    scores = scores_on(tmp_path, date(2026, 12, 9))  # Wednesday of week of Dec 7
    assert week_status(scores, today=date(2026, 12, 13)).message == "Logged this week ✓"
    monday = week_status(scores, today=date(2026, 12, 14))
    assert not monday.logged
    assert monday.message == "Not logged yet this week, 7 days left"
    assert week_status(scores, today=date(2026, 12, 17)).days_left == 4  # Thursday
    sunday = week_status(scores, today=date(2026, 12, 20))
    assert sunday.message == "Not logged yet this week, today is the last day"


def test_week_status_empty():
    status = week_status(load_scores("/nonexistent.csv"), today=TODAY)
    assert not status.logged


def test_consistency_streak(tmp_path):
    scores = scores_on(tmp_path, date(2026, 11, 2), date(2026, 11, 23),
                       date(2026, 11, 30), date(2026, 12, 8))
    # Week of Dec 14 not logged yet: streak counts back from last week (3 weeks).
    c = consistency(scores, today=TODAY, window=8)
    assert c.current_streak == 3
    assert c.weeks_logged_recent == 4
    # A missed week breaks the streak.
    assert consistency(scores, today=date(2026, 12, 21)).current_streak == 0


def test_consistency_empty():
    assert consistency(load_scores("/nonexistent.csv")).current_streak == 0


# -------------------------------------------------------------------- feedback

def test_feedback_round_trip(tmp_path):
    path = tmp_path / "feedback.csv"
    now = datetime(2026, 12, 14, 9, 30)
    log_feedback(path, "Sam", TODAY, "No time", now=now)
    log_feedback(path, "alex", TODAY, "Other", "knee was sore, so I rested", now=now)
    df = load_feedback(path)
    assert list(df["answer"]) == ["No time", "Other"]
    assert list(df["other_text"]) == ["", "knee was sore, so I rested"]
    assert df.loc[0, "week_start"] == "2026-12-14"
    assert df.loc[0, "submitted_at"] == "2026-12-14T09:30:00"


def test_feedback_options_match_the_question():
    assert FEEDBACK_OPTIONS == [
        "I forgot", "Didn't know what to do", "No time", "Nothing, I did it", "Other",
    ]


def test_feedback_validation(tmp_path):
    path = tmp_path / "feedback.csv"
    with pytest.raises(ValueError):
        log_feedback(path, "Sam", TODAY, "Bored")  # not an option
    with pytest.raises(ValueError):
        log_feedback(path, "Sam", TODAY, "Other", "  ")  # Other needs text
    # Text typed before switching away from Other isn't saved.
    row = log_feedback(path, "Sam", TODAY, "I forgot", "stray text")
    assert row["other_text"] == ""


def test_answered_this_week(tmp_path):
    from analytics import answered_this_week
    path = tmp_path / "feedback.csv"
    assert not answered_this_week(path, "Sam", TODAY)
    log_feedback(path, "Sam", TODAY, "No time")
    assert answered_this_week(path, "Sam", TODAY)
    assert not answered_this_week(path, "Alex", TODAY)
    assert not answered_this_week(path, "Sam", date(2026, 12, 7))


def test_all_tests_checked_against_sources():
    for t in load_tests():
        assert t.source_checked, f"{t.id} instructions not checked against source"


def test_knee_to_wall_matches_konor_2012():
    k = {t.id: t for t in load_tests()}["knee_to_wall"]
    assert k.source_url == "https://pmc.ncbi.nlm.nih.gov/articles/PMC3362988/"
    assert k.mdc == 1.5
    assert k.input_step == 0.1
    text = " ".join(k.instructions)
    assert "10 cm" in text and "average" in text and "0.1 cm" in text
    assert "Heel lifting" in k.common_mistakes
    assert "film your heel" in k.common_mistakes.lower() and "partner" in k.common_mistakes


@pytest.mark.parametrize("change,noisy", [
    (0, True), (1.4, True), (-1.4, True), (1.49999, False),  # rounds to 1.5
    (1.5, False), (-2.0, False),
])
def test_within_error_uses_mdc(change, noisy):
    k = {t.id: t for t in load_tests()}["knee_to_wall"]
    assert k.within_error(change) is noisy


def test_within_error_off_without_mdc():
    sit = {t.id: t for t in load_tests()}["sit_and_reach"]
    assert sit.mdc is None
    assert sit.within_error(0.1) is False
