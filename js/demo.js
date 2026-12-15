// Sample scores for the "Demo" profile, used to show how the progress chart
// works in a talk. Not real results: the app labels them on screen, and they
// live in memory only (never in localStorage or "Export all").

import { addDays, todayISO, weekStart } from "./analytics.js";

export const DEMO_USER = "Demo";
export const DEMO_NOTE = "Sample data, not real results";

// Six weeks, oldest first. Knee-to-wall right improves by only 1.2 cm, under
// the 1.5 cm measurement error, so the demo also shows the "within
// measurement error" note.
const WEEKS = {
  knee_to_wall: { left: [8.2, 8.6, 9.1, 9.0, 9.8, 10.4], right: [7.6, 7.9, 7.7, 8.2, 8.4, 8.8] },
  sit_and_reach: { left: [-4, -3, -3.5, -1.5, -0.5, 1], right: [-5, -4.5, -3, -2.5, -1, 0] },
  shoulder_reach: { left: [-12, -11, -11, -9, -8, -7], right: [-6, -6, -5, -4, -4, -3] },
};

/**
 * One row per test for each of the 6 weeks before this one (tested on the
 * Wednesday). This week is left empty so logging live in the demo adds week 7.
 */
export function sampleScores(today = todayISO()) {
  const thisWeek = weekStart(today);
  const rows = [];
  for (let i = 0; i < 6; i++) {
    const date = addDays(thisWeek, 2 - 7 * (6 - i));
    for (const [testId, sides] of Object.entries(WEEKS)) {
      rows.push({
        date,
        user: DEMO_USER,
        test_id: testId,
        left: sides.left[i],
        right: sides.right[i],
        notes: DEMO_NOTE,
        saved_at: `${date}T18:00:00.000Z`,
      });
    }
  }
  return rows;
}
