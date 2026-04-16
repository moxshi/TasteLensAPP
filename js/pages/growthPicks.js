import { loadState } from "../storage.js";
import { pickGrowth, TAG_LABELS } from "../rules.js";

/**
 * Module 3 (For You Screen): Growth Recommendations — iOS-style redesign.
 * All JS logic and data flow UNCHANGED.
 */
export function renderGrowth(root) {
  const state = loadState();
  const { safe, stretch } = pickGrowth(state);

  root.innerHTML = `
    <div class="page-header">
      <h2>For You</h2>
      <p class="powered-by">powered by AI</p>
    </div>

    <p class="section-title">You'd Probably Like</p>

    <!-- Safe Zone Card -->
    <div class="rec-card" aria-label="Safe recommendation: ${escapeHtml(safe.dish)}">
      <div class="rec-card-body">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:1.5rem;" aria-hidden="true">🟢</span>
          <span class="section-label" style="margin:0;color:var(--green-dark);">Safe Zone</span>
        </div>
        <p class="dish-name" style="margin:0 0 4px;">${escapeHtml(safe.dish)}</p>
        <p class="dish-sub">${escapeHtml(TAG_LABELS[safe.tag] || safe.tag)}</p>
        <p style="font-size:0.875rem;color:var(--text-2);margin:8px 0 0;">${escapeHtml(safe.reason)}</p>
      </div>
      <div class="rec-card-action">
        <button class="btn-add-try" aria-label="Add ${escapeHtml(safe.dish)} to Want to Try">+<br/>Add to<br/>Want<br/>To Try</button>
      </div>
    </div>

    <!-- Stretch Zone Card -->
    <div class="rec-card" aria-label="Stretch recommendation: ${escapeHtml(stretch.dish)}">
      <div class="rec-card-body">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:1.5rem;" aria-hidden="true">🟡</span>
          <span class="section-label" style="margin:0;color:#B8860B;">Stretch Zone</span>
        </div>
        <p class="dish-name" style="margin:0 0 4px;">${escapeHtml(stretch.dish)}</p>
        <p class="dish-sub">${escapeHtml(TAG_LABELS[stretch.tag] || stretch.tag)}</p>
        <p style="font-size:0.875rem;color:var(--text-2);margin:8px 0 0;">${escapeHtml(stretch.reason)}</p>
      </div>
      <div class="rec-card-action">
        <button class="btn-add-try" aria-label="Add ${escapeHtml(stretch.dish)} to Want to Try">+<br/>Add to<br/>Want<br/>To Try</button>
      </div>
    </div>

    <!-- Context info -->
    <div class="card" style="margin-top:6px;">
      <h2 style="font-size:0.9375rem;">ℹ️ How This Works</h2>
      <p class="small-note">
        <strong>Safe Zone</strong> — from your most-liked tags.<br/>
        <strong>Stretch Zone</strong> — adjacent tags you haven't tried much yet.
      </p>
      <p class="small-note" style="margin-top:8px;">
        Add more records in Chat or Archive — recommendations update instantly.
      </p>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
