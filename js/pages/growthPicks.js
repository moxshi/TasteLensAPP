import { loadState } from "../storage.js";
import { pickGrowth, TAG_LABELS } from "../rules.js";

/**
 * Module 3: Safe + Stretch from tag adjacency + exposure counts.
 */
export function renderGrowth(root) {
  const state = loadState();
  const { safe, stretch } = pickGrowth(state);

  root.innerHTML = `
    <div class="card">
      <h2>成长推荐 · Adaptive Recommendation</h2>
      <p class="small-note">安全区来自高频好评标签；挑战区来自“相邻标签但尝试少”。</p>
      <div class="grid-2">
        <div class="output-block" style="background:linear-gradient(135deg,#e8f8f2,#fff);">
          <p class="section-label">Safe · 安全区</p>
          <h3 style="margin:0.25rem 0;">${escapeHtml(safe.dish)}</h3>
          <p class="tag safe">${escapeHtml(TAG_LABELS[safe.tag] || safe.tag)}</p>
          <p>${escapeHtml(safe.reason)}</p>
        </div>
        <div class="output-block" style="background:linear-gradient(135deg,#fff5e6,#fff);">
          <p class="section-label">Stretch · 小挑战</p>
          <h3 style="margin:0.25rem 0;">${escapeHtml(stretch.dish)}</h3>
          <p class="tag spicy">${escapeHtml(TAG_LABELS[stretch.tag] || stretch.tag)}</p>
          <p>${escapeHtml(stretch.reason)}</p>
        </div>
      </div>
      <p class="small-note">去「菜单透镜」或「口味地图」增加记录后刷新本页，推荐会随之变化。</p>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
