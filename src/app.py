"""Streamlit app: log weekly mobility test scores and chart progress.

Run from the project root:
    streamlit run src/app.py
"""

from __future__ import annotations

from datetime import date

import altair as alt
import streamlit as st
from dotenv import load_dotenv

from analytics import (
    consistency,
    default_scores_path,
    load_scores,
    load_tests,
    log_score,
    summarize,
    to_long,
    weekly_scores,
)

load_dotenv()

st.set_page_config(page_title="Mobility Tracker", layout="centered")

TESTS = load_tests()
TESTS_BY_ID = {t.id: t for t in TESTS}
SCORES_PATH = default_scores_path()

st.title("Mobility Tracker")
st.caption("Test once a week. Small, regular check-ins beat occasional big sessions.")

# ---------------------------------------------------------------- log scores
st.header("Log this week's scores")

with st.expander("How to do the tests"):
    for test in TESTS:
        st.markdown(f"**{test.name}** ({test.units}, higher is better)")
        st.markdown("\n".join(f"{i}. {step}" for i, step in enumerate(test.instructions, 1)))
        if test.source_url and test.source_url != "TODO":
            st.markdown(f"Source: {test.source_url}")

# Not cleared on submit, so a rejected entry stays put for fixing. Saving twice
# in a week is harmless: the latest entry for the week is the one that counts.
with st.form("log_scores"):
    test_date = st.date_input("Date tested", value=date.today(), max_value=date.today())
    entries = {}
    for test in TESTS:
        st.subheader(test.name)
        col_left, col_right = st.columns(2)
        left = col_left.number_input(
            f"Left ({test.units})", value=None, step=0.5, format="%.1f", key=f"{test.id}_left"
        )
        right = col_right.number_input(
            f"Right ({test.units})", value=None, step=0.5, format="%.1f", key=f"{test.id}_right"
        )
        entries[test.id] = (left, right)
    notes = st.text_input("Notes (optional)", placeholder="e.g. tested after a run, felt stiff")
    submitted = st.form_submit_button("Save scores", type="primary")

if submitted:
    errors, saved = [], []
    for test_id, (left, right) in entries.items():
        name = TESTS_BY_ID[test_id].name
        if left is None and right is None:
            continue  # test skipped this week
        if left is None or right is None:
            errors.append(f"{name}: enter both sides, or leave both blank to skip.")
            continue
        try:
            log_score(SCORES_PATH, test_id, left, right, on=test_date, notes=notes)
            saved.append(name)
        except ValueError as exc:
            errors.append(f"{name}: {exc}")
    for message in errors:
        st.error(message)
    if saved:
        st.success("Saved: " + ", ".join(saved))
    elif not errors:
        st.warning("Nothing saved: enter left and right scores for at least one test.")

# ------------------------------------------------------------------ progress
st.header("Progress")

scores = load_scores(SCORES_PATH)
if scores.empty:
    st.info("No scores yet. Log your first week above to start your chart.")
    st.stop()

habit = consistency(scores)
c1, c2 = st.columns(2)
c1.metric("Current streak", f"{habit.current_streak} week{'s' if habit.current_streak != 1 else ''}")
c2.metric(f"Weeks tested (last {habit.window})", f"{habit.weeks_logged_recent} / {habit.window}")

tabs = st.tabs([t.name.split(" (")[0] for t in TESTS])
for tab, test in zip(tabs, TESTS):
    with tab:
        weekly = weekly_scores(scores, test.id)
        summary = summarize(weekly)
        if summary is None:
            st.info(f"No {test.name} scores yet.")
            continue

        m1, m2, m3 = st.columns(3)
        m1.metric("Left (latest)", f"{summary.latest_left:g} {test.units}",
                  delta=f"{summary.change_left:+g} since first week")
        m2.metric("Right (latest)", f"{summary.latest_right:g} {test.units}",
                  delta=f"{summary.change_right:+g} since first week")
        m3.metric("Left/right gap", f"{summary.latest_asymmetry:g} {test.units}")

        chart = (
            alt.Chart(to_long(weekly))
            .mark_line(point=True)
            .encode(
                x=alt.X("week:T", title="Week starting", axis=alt.Axis(format="%b %d")),
                y=alt.Y("score:Q", title=test.units, scale=alt.Scale(zero=False)),
                color=alt.Color("side:N", title="Side"),
                tooltip=[
                    alt.Tooltip("week:T", title="Week starting", format="%b %d, %Y"),
                    alt.Tooltip("side:N", title="Side"),
                    alt.Tooltip("score:Q", title=test.units),
                ],
            )
        )
        st.altair_chart(chart, use_container_width=True)
        if summary.weeks_logged == 1:
            st.caption("Log another week to see a trend line.")

with st.expander("All logged entries"):
    st.dataframe(
        scores.assign(
            date=scores["date"].dt.date,
            test=scores["test_id"].map(lambda i: TESTS_BY_ID[i].name if i in TESTS_BY_ID else i),
        )[["date", "test", "left", "right", "notes"]].iloc[::-1],
        hide_index=True,
        use_container_width=True,
    )
    st.download_button(
        "Download CSV", SCORES_PATH.read_bytes(), file_name="mobility_scores.csv", mime="text/csv"
    )
