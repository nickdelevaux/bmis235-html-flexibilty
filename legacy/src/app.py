"""Streamlit app: log weekly mobility test scores and chart progress.

Run from the project root:
    streamlit run src/app.py
"""

from __future__ import annotations

from datetime import date, timedelta

import altair as alt
import streamlit as st
from dotenv import load_dotenv

from analytics import (
    FEEDBACK_OPTIONS,
    answered_this_week,
    consistency,
    default_feedback_path,
    default_scores_path,
    list_users,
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
from analytics.storage import MAX_BACKDATE_DAYS

load_dotenv()

st.set_page_config(page_title="Mobility Tracker", layout="centered")

TESTS = load_tests()
TESTS_BY_ID = {t.id: t for t in TESTS}
SCORES_PATH = default_scores_path()
FEEDBACK_PATH = default_feedback_path()
NEW_TESTER = "➕ I'm new: add my name"
FEEDBACK_LABELS = {"Other": "Other (tell us)"}

st.session_state.setdefault("user", None)
st.session_state.setdefault("ask_feedback", False)

st.title("Mobility Tracker")
st.caption("Test once a week. Small, regular check-ins beat occasional big sessions.")

# --------------------------------------------------------------- who's testing
users = list_users(SCORES_PATH)
if st.session_state.user and st.session_state.user not in users:
    users = sorted(users + [st.session_state.user], key=str.casefold)
options = users + [NEW_TESTER]
current = st.session_state.user
choice = st.selectbox(
    "Who's testing?",
    options,
    index=options.index(current) if current in options else None,
    placeholder="Pick your name",
    help="No password. Anyone using this app can see the names in this list.",
)

if choice == NEW_TESTER:
    with st.form("new_tester"):
        name = st.text_input("Your first name", max_chars=40)
        if st.form_submit_button("Continue", type="primary"):
            try:
                st.session_state.user = match_existing_name(name, users)
                st.session_state.ask_feedback = False
                st.rerun()
            except ValueError as exc:
                st.error(str(exc))
    st.stop()
if choice is None:
    st.info("Pick your name to start, or add yourself if you're new.")
    st.stop()
if choice != st.session_state.user:
    st.session_state.user = choice
    st.session_state.ask_feedback = False  # don't show someone else's question
    st.session_state.pop("last_saved", None)
USER = st.session_state.user

# ------------------------------------------------------------ this week status
scores = load_scores(SCORES_PATH, user=USER)
status = week_status(scores)
if status.logged:
    st.success(status.message)
else:
    st.warning(status.message)

# ------------------------------------------------------------------ log scores
st.header("Log this week's scores")
st.caption("Enter left and right for each test you did. Leave a test blank to skip it.")

# Not cleared on submit, so a rejected entry stays put for fixing. Saving twice
# in a week is harmless: the latest entry for the week is the one that counts.
with st.form("log_scores"):
    today = date.today()
    test_date = st.date_input(
        "Date tested",
        value=today,
        min_value=today - timedelta(days=MAX_BACKDATE_DAYS),
        max_value=today,
        help=f"You can log a test from up to {MAX_BACKDATE_DAYS} days ago.",
    )
    entries = {}
    for test in TESTS:
        st.subheader(test.name)
        st.markdown("\n".join(f"{i}. {step}" for i, step in enumerate(test.instructions, 1)))
        if test.common_mistakes:
            st.caption(f"**Common mistakes:** {test.common_mistakes}")
        if test.source_note:
            st.info(test.source_note, icon="ℹ️")
        if test.source_url and test.source_url != "TODO":
            st.caption(f"[Source]({test.source_url})")
        col_left, col_right = st.columns(2)
        left = col_left.number_input(
            f"Left ({test.units})", value=None, step=test.input_step, format="%.1f",
            key=f"{test.id}_left",
        )
        right = col_right.number_input(
            f"Right ({test.units})", value=None, step=test.input_step, format="%.1f",
            key=f"{test.id}_right",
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
            log_score(SCORES_PATH, USER, test_id, left, right, on=test_date, notes=notes)
            saved.append(name)
        except ValueError as exc:
            errors.append(f"{name}: {exc}")
    if saved:
        # Ask the feedback question once per tester per week, so answers aren't
        # double-counted when someone saves more than once.
        st.session_state.ask_feedback = not answered_this_week(
            FEEDBACK_PATH, USER, week_start(date.today())
        )
        st.session_state.last_saved = "Saved: " + ", ".join(saved)
        # Rerun so the week status and charts include the new scores; keep any
        # errors for the entries that weren't saved so they show after the rerun.
        st.session_state.save_errors = errors
        st.rerun()
    for message in errors:
        st.error(message)
    if not errors:
        st.warning("Nothing saved: enter left and right scores for at least one test.")

for message in st.session_state.pop("save_errors", []):
    st.error(message)
if st.session_state.pop("fb_thanks", False):
    st.success("Thanks, your answer was saved.")

# ------------------------------------------------- user-testing feedback prompt
if st.session_state.get("last_saved"):
    st.success(st.session_state.last_saved)
    if not st.session_state.ask_feedback:
        del st.session_state.last_saved  # show once; with the question, it stays up
if st.session_state.ask_feedback:
    with st.container(border=True):
        answer = st.radio(
            "Optional: What made it hard to do your mobility work this week?",
            FEEDBACK_OPTIONS,
            index=None,
            format_func=lambda o: FEEDBACK_LABELS.get(o, o),
            key="fb_answer",
        )
        other = ""
        if answer == "Other":
            other = st.text_input("What made it hard?", max_chars=300, key="fb_other")
        send_col, skip_col = st.columns([1, 4])
        send = send_col.button("Send", type="primary")
        skip = skip_col.button("Skip")
        if send:
            if answer is None:
                st.error("Pick an answer, or press Skip.")
            else:
                try:
                    log_feedback(FEEDBACK_PATH, USER, week_start(date.today()), answer, other)
                    st.session_state.ask_feedback = False
                    st.session_state.pop("fb_answer", None)
                    st.session_state.pop("fb_other", None)
                    st.session_state.fb_thanks = True
                    st.session_state.pop("last_saved", None)
                    st.rerun()
                except ValueError as exc:
                    st.error(str(exc))
        if skip:
            st.session_state.ask_feedback = False
            st.session_state.pop("last_saved", None)
            st.rerun()

# -------------------------------------------------------------------- progress
st.header("Progress")

if scores.empty:
    st.info("No scores yet. Log your first week above to start your chart.")
    st.stop()

habit = consistency(scores)
c1, c2 = st.columns(2)
c1.metric("Streak", f"{habit.current_streak} week{'s' if habit.current_streak != 1 else ''}")
c2.metric(f"Weeks tested (last {habit.window})", f"{habit.weeks_logged_recent} / {habit.window}")
if not status.logged and habit.current_streak:
    st.caption("Your streak ends if you don't log a test by Sunday.")

tabs = st.tabs([t.name.split(" (")[0] for t in TESTS])
for tab, test in zip(tabs, TESTS):
    with tab:
        weekly = weekly_scores(scores, test.id)
        summary = summarize(weekly)
        if summary is None:
            st.info(f"No {test.name} scores yet.")
            continue

        # Changes smaller than the source's measurement error are shown in grey,
        # so they don't look like real gains or losses.
        has_trend = summary.weeks_logged > 1
        noisy = {
            "Left": has_trend and test.within_error(summary.change_left),
            "Right": has_trend and test.within_error(summary.change_right),
        }
        m1, m2, m3 = st.columns(3)
        m1.metric("Left (latest)", f"{summary.latest_left:g} {test.units}",
                  delta=f"{summary.change_left:+.1f} since first week",
                  delta_color="off" if noisy["Left"] else "normal")
        m2.metric("Right (latest)", f"{summary.latest_right:g} {test.units}",
                  delta=f"{summary.change_right:+.1f} since first week",
                  delta_color="off" if noisy["Right"] else "normal")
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
        if not has_trend:
            st.caption("Log another week to see a trend line.")
        elif any(noisy.values()):
            sides = " and ".join(side for side, flag in noisy.items() if flag)
            st.info(
                f"{sides}: Within measurement error, may not be a real change. "
                f"Changes under {test.mdc:g} {test.units} can be measurement noise.",
                icon="📏",
            )

with st.expander("My logged entries"):
    table = scores.assign(
        date=scores["date"].dt.date,
        test=scores["test_id"].map(lambda i: TESTS_BY_ID[i].name if i in TESTS_BY_ID else i),
    )[["date", "test", "left", "right", "notes"]]
    st.dataframe(table.iloc[::-1], hide_index=True, use_container_width=True)
    st.download_button(
        "Download my scores (CSV)",
        table.to_csv(index=False).encode("utf-8"),
        file_name=f"mobility_scores_{USER}.csv",
        mime="text/csv",
    )
