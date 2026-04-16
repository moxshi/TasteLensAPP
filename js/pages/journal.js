import { loadState } from "../storage.js";
import { buildJournalCard, TAG_LABELS } from "../rules.js";
import { setUserReflection, markJournalWeekGenerated } from "../stateActions.js";
import { toast } from "../toast.js";

/**
 * Module 4 (Journal Screen): Reflective Journal — iOS-style redesign.
 * All JS logic and data flow UNCHANGED.
 */
export function renderJournal(root) {
  const state = loadState();
  const card = buildJournalCard(state);
  const reflection = state.journalMeta.userReflection || "";

  root.innerHTML = `
    <div class="page-header">
      <h2>Reflective Journal</h2>
      <p class="powered-by">powered by AI</p>
    </div>

    <div class="card">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">
        <span style="font-size:1.25rem;">📅</span>
        <h2 style="margin:0;font-size:0.9375rem;">Weekly Card · ${escapeHtml(card.weekKey)}</h2>
      </div>

      <div class="output-block">
        <p class="section-label">New Tags This Week</p>
        <div>${card.newTags.length
      ? card.newTags.map((t) => `<span class="tag">${escapeHtml(TAG_LABELS[t] || t)}</span>`).join("")
      : '<span class="small-note">None yet this week</span>'
    }</div>
      </div>

      <div class="output-block">
        <p class="section-label">Surprise of the Week</p>
        <p style="margin:0;font-weight:600;">${escapeHtml(card.surpriseLine)}</p>
      </div>

      <div class="output-block">
        <p class="section-label">Next Challenge</p>
        <p style="margin:0;">${escapeHtml(card.nextChallenge)}</p>
      </div>

      <div class="output-block">
        <p class="section-label">Diversity Score (7 days)</p>
        <p style="margin:0 0 6px;font-weight:700;font-size:1.125rem;">${card.diversity} <span style="font-size:0.875rem;font-weight:400;color:var(--muted);">unique tags</span></p>
        <div class="confidence-bar" title="Diversity visualization">
          <span style="width:${Math.min(100, card.diversity * 12)}%;background:linear-gradient(90deg,var(--purple),var(--green));"></span>
        </div>
      </div>
    </div>

    <div class="card">
      <h2 style="font-size:0.9375rem;">✍️ Your Reflection (optional)</h2>
      <div class="field">
        <textarea id="refl" placeholder="e.g. I noticed I prefer sour-spicy over pure spicy…"></textarea>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-save-refl" style="flex:1;">Save Reflection</button>
        <button type="button" class="btn btn-ghost btn-small" id="btn-refresh-card">Mark Week Generated</button>
      </div>
      <p class="small-note">"Mark Week Generated" records the week key locally; data still updates with new eat records.</p>
    </div>
  `;

  root.querySelector("#refl").value = reflection;

  root.querySelector("#btn-save-refl").addEventListener("click", () => {
    setUserReflection(root.querySelector("#refl").value.trim());
    toast("Reflection saved ✓");
  });

  root.querySelector("#btn-refresh-card").addEventListener("click", () => {
    markJournalWeekGenerated(card.weekKey);
    toast("Week card version recorded");
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
