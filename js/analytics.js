// Core logic for the Mobility Tracker: dates, validation, weekly progress,
// streaks and CSV export. No DOM or storage access, so it runs in Node tests.
//
// Dates are local calendar dates written as "YYYY-MM-DD" strings. Weeks start
// on Monday.

export const MIN_SCORE = -100;
export const MAX_SCORE = 100;
// How far back a score can be dated. You can log a test from a few days ago,
// but not backfill weeks you skipped, so the streak stays honest.
export const MAX_BACKDATE_DAYS = 7;
export const MAX_NAME_LENGTH = 40;
export const STREAK_WINDOW_WEEKS = 8;

export const FEEDBACK_OPTIONS = [
  "I forgot",
  "Didn't know what to do",
  "No time",
  "Nothing, I did it",
  "Other",
];

export const SCORE_COLUMNS = ["date", "user", "test_id", "left", "right", "notes", "saved_at"];
export const FEEDBACK_COLUMNS = ["submitted_at", "user", "week_start", "answer", "other_text"];
export const EXPORT_COLUMNS = [
  "record_type", "user", "date", "test_id", "left", "right", "notes",
  "week_start", "answer", "other_text", "saved_at",
];

export class ValidationError extends Error {}

// ------------------------------------------------------------------- dates

export function parseISODate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) throw new ValidationError(`Not a date: ${s}`);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (d.getMonth() !== Number(m[2]) - 1) throw new ValidationError(`Not a date: ${s}`);
  return d;
}

export function toISODate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now = new Date()) {
  return toISODate(now);
}

export function addDays(iso, days) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function weekStart(iso) {
  const d = parseISODate(iso);
  const daysSinceMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - daysSinceMonday);
  return toISODate(d);
}

// ------------------------------------------------------------------- names

export function cleanName(name) {
  const cleaned = String(name ?? "").split(/\s+/).filter(Boolean).join(" ");
  if (!cleaned) throw new ValidationError("Enter a name");
  if (cleaned.length > MAX_NAME_LENGTH) {
    throw new ValidationError(`Name must be ${MAX_NAME_LENGTH} characters or fewer`);
  }
  return cleaned;
}

/** Reuse an existing name if it differs only by case ("sam" -> "Sam"). */
export function matchExistingName(name, existing) {
  const cleaned = cleanName(name);
  const lower = cleaned.toLocaleLowerCase();
  return existing.find((known) => known.toLocaleLowerCase() === lower) ?? cleaned;
}

// ------------------------------------------------------------------ scores

function checkScore(label, value) {
  const n = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(n) || n < MIN_SCORE || n > MAX_SCORE) {
    throw new ValidationError(`${label} score must be between ${MIN_SCORE} and ${MAX_SCORE}`);
  }
  return n;
}

function oneLine(text) {
  return String(text ?? "").split(/\s+/).filter(Boolean).join(" ");
}

/** Validate one test result and return the row to store. Throws ValidationError. */
export function buildScore({ user, testId, left, right, on, notes = "", today, now = new Date() }) {
  today = today ?? todayISO(now);
  on = on || today;
  parseISODate(on);
  if (on > today) throw new ValidationError("Date can't be in the future");
  if (on < addDays(today, -MAX_BACKDATE_DAYS)) {
    throw new ValidationError(`Date can't be more than ${MAX_BACKDATE_DAYS} days ago`);
  }
  if (!testId) throw new ValidationError("test_id is required");
  return {
    date: on,
    user: cleanName(user),
    test_id: testId,
    left: checkScore("Left", left),
    right: checkScore("Right", right),
    notes: oneLine(notes),
    saved_at: now.toISOString(),
  };
}

/** Rows oldest first. Ties keep the order they were saved in. */
export function sortScores(scores) {
  return scores
    .map((row, i) => [row, i])
    .sort((a, b) => (a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1]))
    .map(([row]) => row);
}

export function listUsers(scores) {
  const users = [...new Set(scores.map((s) => s.user).filter(Boolean))];
  return users.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

// ---------------------------------------------------------------- progress

/**
 * One row per week for a test: { week, left, right, asymmetry }.
 * If a test is logged more than once in a week, the latest entry counts.
 */
export function weeklyScores(scores, testId) {
  const byWeek = new Map();
  for (const row of sortScores(scores.filter((s) => s.test_id === testId))) {
    byWeek.set(weekStart(row.date), row); // later rows replace earlier ones
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([week, row]) => ({
      week,
      left: row.left,
      right: row.right,
      asymmetry: Math.abs(row.left - row.right),
    }));
}

export function summarize(weekly) {
  if (!weekly.length) return null;
  const first = weekly[0];
  const last = weekly[weekly.length - 1];
  return {
    weeksLogged: weekly.length,
    latestLeft: last.left,
    latestRight: last.right,
    changeLeft: last.left - first.left,
    changeRight: last.right - first.right,
    latestAsymmetry: last.asymmetry,
  };
}

/** Whether anything was logged this (Monday-Sunday) week, and days left. */
export function weekStatus(scores, today = todayISO()) {
  const start = weekStart(today);
  const logged = scores.some((s) => weekStart(s.date) === start);
  const daysLeft = 7 - ((parseISODate(today).getDay() + 6) % 7);
  let message;
  if (logged) message = "Logged this week ✓";
  else if (daysLeft === 1) message = "Not logged yet this week, today is the last day";
  else message = `Not logged yet this week, ${daysLeft} days left`;
  return { logged, daysLeft, weekStart: start, message };
}

/**
 * Consecutive weeks with any test logged, and weeks logged in the last
 * `window` weeks. The streak still counts if this week isn't logged yet, so it
 * doesn't reset every Monday; the week status banner makes that visible.
 */
export function consistency(scores, today = todayISO(), window = STREAK_WINDOW_WEEKS) {
  const logged = new Set(scores.map((s) => weekStart(s.date)));
  const thisWeek = weekStart(today);
  let week = logged.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  let streak = 0;
  while (logged.has(week)) {
    streak += 1;
    week = addDays(week, -7);
  }
  let recent = 0;
  for (let i = 0; i < window; i++) if (logged.has(addDays(thisWeek, -7 * i))) recent += 1;
  return { currentStreak: streak, weeksLoggedRecent: recent, window };
}

export function round1(x) {
  return Math.round(x * 10) / 10;
}

/** True if a change is smaller than the source's minimal detectable change. */
export function withinError(change, mdc) {
  return mdc != null && Math.abs(round1(change)) < mdc;
}

/** "9.5", "10", "-2" (like Python's :g for one decimal place). */
export function formatNumber(x) {
  return String(round1(x));
}

export function formatChange(x) {
  const r = round1(x);
  return `${r >= 0 ? "+" : ""}${r.toFixed(1)}`;
}

// ---------------------------------------------------------------- feedback

export function buildFeedback({ user, weekStart: week, answer, otherText = "", now = new Date() }) {
  if (!FEEDBACK_OPTIONS.includes(answer)) throw new ValidationError(`Unknown answer: ${answer}`);
  const other = oneLine(otherText);
  if (answer === "Other" && !other) {
    throw new ValidationError("Tell us what made it hard, or pick another option");
  }
  parseISODate(week);
  return {
    submitted_at: now.toISOString(),
    user: cleanName(user),
    week_start: week,
    answer,
    other_text: answer === "Other" ? other : "",
  };
}

export function answeredThisWeek(feedback, user, week) {
  return feedback.some((f) => f.user === user && f.week_start === week);
}

// --------------------------------------------------------------------- CSV

const TEXT_COLUMNS = new Set(["user", "notes", "answer", "other_text"]);

function csvCell(value, column) {
  let s = value == null ? "" : String(value);
  // Stop spreadsheet apps running a tester's text as a formula.
  if (TEXT_COLUMNS.has(column) && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(rows, columns) {
  const lines = [columns.join(",")];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c], c)).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** Scores and feedback in one CSV, one row per record, for collecting results. */
export function exportRows(scores, feedback) {
  return [
    ...sortScores(scores).map((s) => ({ record_type: "score", ...s })),
    ...feedback.map((f) => ({ record_type: "feedback", saved_at: f.submitted_at, ...f })),
  ];
}
