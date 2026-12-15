// Scores and feedback saved in the browser (localStorage), one JSON array each.
// Data never leaves the device unless the tester exports it as CSV.

import { answeredThisWeek, listUsers, sortScores } from "./analytics.js";

export const KEYS = {
  scores: "mobility.v1.scores",
  feedback: "mobility.v1.feedback",
};

export class StorageUnavailableError extends Error {}

export function createStore(storage) {
  function read(key) {
    let raw;
    try {
      raw = storage.getItem(key);
    } catch (err) {
      throw new StorageUnavailableError(`This browser won't let the app save data (${err.message}).`);
    }
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through
    }
    // Keep the unreadable data under another key rather than overwrite it.
    try {
      storage.setItem(`${key}.corrupt-${Date.now()}`, raw);
    } catch {
      // ignore
    }
    console.warn(`Stored data under ${key} was unreadable; starting fresh.`);
    return [];
  }

  function append(key, row) {
    const rows = read(key);
    rows.push(row);
    try {
      storage.setItem(key, JSON.stringify(rows));
    } catch (err) {
      throw new StorageUnavailableError(`Couldn't save in this browser (${err.message}).`);
    }
    return row;
  }

  return {
    loadScores(user) {
      const rows = read(KEYS.scores);
      return sortScores(user == null ? rows : rows.filter((r) => r.user === user));
    },
    addScore(row) {
      return append(KEYS.scores, row);
    },
    listUsers() {
      return listUsers(read(KEYS.scores));
    },
    loadFeedback(user) {
      const rows = read(KEYS.feedback);
      return user == null ? rows : rows.filter((r) => r.user === user);
    },
    addFeedback(row) {
      return append(KEYS.feedback, row);
    },
    answeredThisWeek(user, week) {
      return answeredThisWeek(read(KEYS.feedback), user, week);
    },
  };
}

/** A Storage-like object kept in memory: for tests and the Demo profile. */
export function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    keys: () => [...data.keys()],
  };
}
