/**
 * Central persistence for MVP: one JSON blob in localStorage.
 * Why one object: simpler reset, atomic updates, and cross-module reads stay consistent.
 */
const KEY = "flc_state_v1";

/** @returns {import('./types.js').AppState} */
export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed, profile: { ...defaultState().profile, ...parsed.profile } };
  } catch {
    return defaultState();
  }
}

/** @param {import('./types.js').AppState} next */
export function saveState(next) {
  localStorage.setItem(KEY, JSON.stringify(next));
}

export function clearAll() {
  localStorage.removeItem(KEY);
}

function defaultState() {
  return {
    version: 1,
    /** Corrections from Menu Lens (e.g. user says "actually not spicy") — bias next interpretations */
    menuCorrections: [],
    /** Saved menu interpretation snapshots (for history / debugging MVP) */
    menuHistory: [],
    /** Each eat updates taste profile tags */
    eats: [],
    profile: {
      /** tag -> positive weight from likes */
      tagLikes: {},
      /** tag -> weight from avoids / negative signals */
      tagAvoids: {},
      /** recent positive tags with timestamps */
      recentDiscoveries: [],
    },
    /** Last generated journal card id (week key) to avoid dupes in demo */
    journalMeta: { lastWeekKey: null, userReflection: "" },
    /** explore | comfort | health | social */
    matchGoal: "explore",
  };
}
