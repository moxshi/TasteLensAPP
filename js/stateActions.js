import { loadState, saveState } from "./storage.js";

const uid = () => Math.random().toString(36).slice(2, 10);

/**
 * Persist one "I ate this" event and nudge profile tallies.
 * MVP: linear score — no ML; enough to drive Taste Map + Growth + Match.
 */
export function addEat(dish, rating, tags, source = "manual") {
  const state = loadState();
  const entry = {
    id: uid(),
    dish: dish.trim(),
    rating: Number(rating),
    tags: [...new Set(tags)],
    date: new Date().toISOString().slice(0, 10),
    source,
  };
  state.eats.unshift(entry);
  state.eats = state.eats.slice(0, 200);

  const w = rating >= 4 ? 2 : rating <= 2 ? -1 : 0.5;
  for (const t of entry.tags) {
    if (rating >= 3) {
      state.profile.tagLikes[t] = (state.profile.tagLikes[t] || 0) + (rating >= 4 ? 2 : 0.5);
    }
    if (rating <= 2) {
      state.profile.tagAvoids[t] = (state.profile.tagAvoids[t] || 0) + 2;
    }
  }
  if (rating >= 4) {
    for (const t of entry.tags) {
      state.profile.recentDiscoveries.unshift({ tag: t, at: entry.date });
    }
    state.profile.recentDiscoveries = state.profile.recentDiscoveries.slice(0, 30);
  }
  saveState(state);
  return entry;
}

export function addMenuCorrection(correction) {
  const state = loadState();
  state.menuCorrections.unshift({ ...correction, at: new Date().toISOString() });
  state.menuCorrections = state.menuCorrections.slice(0, 50);
  saveState(state);
}

export function pushMenuHistory(item) {
  const state = loadState();
  state.menuHistory.unshift(item);
  state.menuHistory = state.menuHistory.slice(0, 40);
  saveState(state);
}

export function setUserReflection(text) {
  const state = loadState();
  state.journalMeta.userReflection = text;
  saveState(state);
}

export function setMatchGoal(goal) {
  const state = loadState();
  state.matchGoal = goal;
  saveState(state);
}

export function markJournalWeekGenerated(weekKey) {
  const state = loadState();
  state.journalMeta.lastWeekKey = weekKey;
  saveState(state);
}
