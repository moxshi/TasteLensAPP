import { loadState } from "../storage.js";
import { pickMatches, TAG_LABELS } from "../rules.js";
import { setMatchGoal } from "../stateActions.js";
import { toast } from "../toast.js";

const GOALS = [
  { id: "explore", label: "探索" },
  { id: "comfort", label: "舒适" },
  { id: "health", label: "健康" },
  { id: "social", label: "社交" },
];

/**
 * Module 5: fake personas + reasons — no backend social graph.
 */
export function renderMatch(root) {
  const state = loadState();
  const goal = state.matchGoal || "explore";
  const matches = pickMatches(state, goal);

  root.innerHTML = `
    <div class="card">
      <h2>意义匹配 · Meaning-Based Social（模拟器）</h2>
      <p class="small-note">根据你的口味画像权重与目标，挑选两个虚构搭子；用于演示对话与共餐灵感。</p>
      <div class="field">
        <label for="goal">我的当下目标</label>
        <select id="goal">
          ${GOALS.map((g) => `<option value="${g.id}" ${g.id === goal ? "selected" : ""}>${g.label}</option>`).join("")}
        </select>
      </div>
      <div class="btn-row">
        <button type="button" class="btn" id="btn-apply-goal">更新匹配</button>
      </div>
    </div>
    <div class="grid-2" id="match-grid">
      ${matches.map((m) => cardHtml(m)).join("")}
    </div>
  `;

  root.querySelector("#btn-apply-goal").addEventListener("click", () => {
    const g = root.querySelector("#goal").value;
    setMatchGoal(g);
    toast("目标已保存");
    renderMatch(root);
  });
}

function cardHtml(m) {
  return `
    <div class="match-card">
      <h3><span aria-hidden="true">${escapeHtml(m.emoji)}</span> ${escapeHtml(m.name)}</h3>
      <p class="small-note">${escapeHtml(m.bio)}</p>
      <p><strong>Match reason</strong><br/>${escapeHtml(m.matchReason)}</p>
      <p><strong>Conversation starter</strong><br/>${escapeHtml(m.starter)}</p>
      <p><strong>一起挑战的菜</strong><br/>${escapeHtml(m.challengeDish)}</p>
      <div>${m.tags.map((t) => `<span class="tag">${escapeHtml(TAG_LABELS[t] || t)}</span>`).join("")}</div>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
