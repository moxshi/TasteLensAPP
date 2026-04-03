import { loadState } from "../storage.js";
import { buildJournalCard, TAG_LABELS } from "../rules.js";
import { setUserReflection, markJournalWeekGenerated } from "../stateActions.js";
import { toast } from "../toast.js";

/**
 * Module 4: weekly reflection card + diversity score + optional user line.
 */
export function renderJournal(root) {
  const state = loadState();
  const card = buildJournalCard(state);
  const reflection = state.journalMeta.userReflection || "";

  root.innerHTML = `
    <div class="card">
      <h2>反思日志 · Reflective Journal</h2>
      <p class="small-note">卡片数据来自最近 7 天的吃过记录；多样性分数 = 不同标签种数。</p>
      <div class="output-block" style="background:linear-gradient(180deg,#faf7fb,#fff);">
        <p class="section-label">本周反思卡片 · ${escapeHtml(card.weekKey)}</p>
        <p><strong>新尝试标签：</strong> ${card.newTags.length ? card.newTags.map((t) => `<span class="tag">${escapeHtml(TAG_LABELS[t] || t)}</span>`).join("") : "暂无"}</p>
        <p><strong>${escapeHtml(card.surpriseLine)}</strong></p>
        <p><strong>下次想挑战：</strong> ${escapeHtml(card.nextChallenge)}</p>
        <p><strong>Diversity score：</strong> ${card.diversity} 种标签（7 天内）</p>
        <div class="confidence-bar" title="多样性可视化"><span style="width:${Math.min(100, card.diversity * 12)}%;background:linear-gradient(90deg,var(--accent4),var(--accent));"></span></div>
      </div>
      <div class="field">
        <label for="refl">写一句你的反思（可选）</label>
        <textarea id="refl" placeholder="例：我发现自己对“酸辣”比纯辣更耐受…"></textarea>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-save-refl">保存反思</button>
        <button type="button" class="btn btn-ghost btn-small" id="btn-refresh-card">刷新卡片（标记本周已生成）</button>
      </div>
      <p class="small-note">“标记本周已生成”会把周键写入本地，演示上避免误以为重复生成；数据仍随吃饭记录变化。</p>
    </div>
  `;

  root.querySelector("#refl").value = reflection;

  root.querySelector("#btn-save-refl").addEventListener("click", () => {
    setUserReflection(root.querySelector("#refl").value.trim());
    toast("反思已保存");
  });

  root.querySelector("#btn-refresh-card").addEventListener("click", () => {
    markJournalWeekGenerated(card.weekKey);
    toast("已记录本周卡片版本");
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
