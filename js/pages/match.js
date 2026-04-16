import { loadState } from "../storage.js";
import { pickMatches, TAG_LABELS } from "../rules.js";
import { setMatchGoal } from "../stateActions.js";
import { toast } from "../toast.js";

const GOALS = [
  { id: "explore", label: "Explore 🧭" },
  { id: "comfort", label: "Comfort 🏠" },
  { id: "health", label: "Health 🥦" },
  { id: "social", label: "Social 👥" },
];

/**
 * Module 5 (Match Screen): Meaning-Based Social — iOS-style redesign.
 * All JS logic and data flow UNCHANGED.
 */
export function renderMatch(root) {
  const state = loadState();
  const goal = state.matchGoal || "explore";
  const matches = pickMatches(state, goal);

  root.innerHTML = `
    <div class="page-header">
      <h2>Meaning Match</h2>
      <p class="powered-by">social simulator · no backend</p>
    </div>

    <div class="card">
      <h2 style="font-size:0.9375rem;">🎯 My Current Goal</h2>
      <p class="small-note" style="margin-bottom:12px;">Affects which dinner companions are surfaced for you.</p>
      <div class="field">
        <select id="goal">
          ${GOALS.map((g) => `<option value="${g.id}" ${g.id === goal ? "selected" : ""}>${g.label}</option>`).join("")}
        </select>
      </div>
      <div class="btn-row">
        <button type="button" class="btn" id="btn-apply-goal" style="width:100%;">Update Matches</button>
      </div>
    </div>

    <p class="section-title">Your Dinner Companions</p>

    <div id="match-grid">
      ${matches.map((m) => cardHtml(m)).join("")}
    </div>
  `;

  root.querySelector("#btn-apply-goal").addEventListener("click", () => {
    const g = root.querySelector("#goal").value;
    setMatchGoal(g);
    toast("Goal saved ✓");
    renderMatch(root);
  });
}

function cardHtml(m) {
  return `
    <div class="match-card" style="margin-bottom:12px;">
      <h3><span aria-hidden="true">${escapeHtml(m.emoji)}</span> ${escapeHtml(m.name)}</h3>
      <p class="small-note" style="margin:0 0 10px;">${escapeHtml(m.bio)}</p>
      <div class="output-block">
        <p class="section-label">Match Reason</p>
        <p style="margin:0;font-size:0.875rem;">${escapeHtml(m.matchReason)}</p>
      </div>
      <div class="output-block">
        <p class="section-label">Conversation Starter</p>
        <p style="margin:0;font-size:0.875rem;">${escapeHtml(m.starter)}</p>
      </div>
      <div class="output-block">
        <p class="section-label">Challenge Dish Together</p>
        <p style="margin:0;font-size:0.875rem;font-weight:600;">${escapeHtml(m.challengeDish)}</p>
      </div>
      <div style="margin-top:8px;">${m.tags.map((t) => `<span class="tag">${escapeHtml(TAG_LABELS[t] || t)}</span>`).join("")}</div>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
