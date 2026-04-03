import { loadState } from "../storage.js";
import { interpretMenu, TAG_LABELS } from "../rules.js";
import { addEat, addMenuCorrection, pushMenuHistory } from "../stateActions.js";
import { toast } from "../toast.js";

/**
 * Module 1: paste menu text → rule-based sections A–E + corrections + save eat.
 */
export function renderMenuLens(root) {
  const state = loadState();

  root.innerHTML = `
    <div class="card">
      <h2>菜单透镜 · Context-Aware Menu Interpretation</h2>
      <p class="small-note">输入菜名或粘贴菜单片段；规则匹配模拟“解释”，可随时纠正。</p>
      <div class="field">
        <label for="menu-text">菜名 / 菜单文本</label>
        <textarea id="menu-text" placeholder="例：麻婆豆腐、Tom Yum Kung、花生酱凉拌鸡丝…"></textarea>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>过敏源（勾选需警惕）</label>
          <div class="chk-row" id="allergen-row">
            <label><input type="checkbox" data-a="peanut" /> 花生/坚果</label>
            <label><input type="checkbox" data-a="dairy" /> 乳制品</label>
            <label><input type="checkbox" data-a="shellfish" /> 甲壳类</label>
            <label><input type="checkbox" data-a="gluten" /> 麸质</label>
          </div>
        </div>
        <div class="field">
          <label for="budget">预算上限（演示用，元）</label>
          <input type="number" id="budget" min="0" placeholder="例如 60" />
        </div>
      </div>
      <div class="chk-row">
        <label><input type="checkbox" id="avoid-spicy" /> 不能吃辣</label>
        <label for="lang">语言偏好</label>
        <select id="lang">
          <option value="zh">中文点单句</option>
          <option value="en">English line</option>
        </select>
      </div>
      <div class="btn-row">
        <button type="button" class="btn" id="btn-interpret">生成解释</button>
      </div>
    </div>
    <div class="card" id="out-card" hidden>
      <h2>输出</h2>
      <div id="out-a" class="output-block"></div>
      <div id="out-b" class="output-block"></div>
      <div id="out-c" class="output-block"></div>
      <div id="out-d" class="output-block"></div>
      <div id="out-e" class="output-block"></div>
      <details class="correction">
        <summary>我不确定 / 不对 · 纠正信号</summary>
        <div class="field small-note">纠正会写入本地，并在下次匹配到相似文本时影响推测（简单包含匹配）。</div>
        <div class="chk-row">
          <label><input type="radio" name="corr" value="not_spicy" /> 其实不辣</label>
          <label><input type="radio" name="corr" value="has_peanut" /> 含花生</label>
          <label><input type="radio" name="corr" value="no_peanut" /> 不含花生</label>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost btn-small" id="btn-save-corr">保存纠正</button>
        </div>
      </details>
      <hr style="border:none;border-top:1px solid var(--border);margin:1rem 0;" />
      <h3>保存到吃过记录（驱动口味画像）</h3>
      <div class="grid-2">
        <div class="field">
          <label for="eat-rating">喜欢程度 1–5</label>
          <input type="number" id="eat-rating" min="1" max="5" value="4" />
        </div>
        <div class="field">
          <label for="eat-tags">额外标签（逗号分隔，可选）</label>
          <input type="text" id="eat-tags" placeholder="例：夜宵, 街边" />
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-save-eat">保存吃过记录</button>
      </div>
      <p class="small-note">保存后请到「口味地图」「成长推荐」查看联动。</p>
    </div>
  `;

  let lastText = "";
  let lastResult = null;
  let lastConstraints = null;

  const gatherConstraints = () => {
    const allergens = {};
    root.querySelectorAll("[data-a]").forEach((el) => {
      if (el.checked) allergens[el.getAttribute("data-a")] = true;
    });
    const budgetRaw = root.querySelector("#budget").value;
    return {
      allergens,
      avoidSpicy: root.querySelector("#avoid-spicy").checked,
      budgetMax: budgetRaw ? Number(budgetRaw) : null,
      lang: root.querySelector("#lang").value,
    };
  };

  const runInterpret = () => {
    const text = root.querySelector("#menu-text").value.trim();
    if (!text) {
      toast("请先输入菜名或菜单文本");
      return;
    }
    lastText = text;
    lastConstraints = gatherConstraints();
    const fresh = loadState();
    lastResult = interpretMenu(text, lastConstraints, fresh.menuCorrections);

    root.querySelector("#out-card").hidden = false;
    root.querySelector("#out-a").innerHTML = `<p class="section-label">A 解释</p><p>${escapeHtml(lastResult.explainA)}</p>`;
    root.querySelector("#out-b").innerHTML = `<p class="section-label">B 口味 / 质地</p><p>${lastResult.tasteTexture.map(escapeHtml).join("<br/>")}</p>
      <div>${lastResult.tags.map((t) => `<span class="tag">${escapeHtml(TAG_LABELS[t] || t)}</span>`).join("")}</div>`;

    const r = lastResult.risks;
    const riskHtml = [
      ...r.allergy.map((x) => `<span class="tag risk">${escapeHtml(x)}</span>`),
      ...r.avoid.map((x) => `<span class="tag risk">${escapeHtml(x)}</span>`),
    ].join("");
    root.querySelector("#out-c").innerHTML = `<p class="section-label">C 风险检查 + 置信度</p>
      <div>${riskHtml || '<span class="tag safe">未发现与约束冲突的关键词</span>'}</div>
      <p class="small-note">置信度（演示）：${Math.round(r.confidence * 100)}%</p>
      <div class="confidence-bar"><span style="width:${r.confidence * 100}%"></span></div>`;
    root.querySelector("#out-d").innerHTML = `<p class="section-label">D 点单句</p><p>${escapeHtml(lastResult.orderLine)}</p>`;
    root.querySelector("#out-e").innerHTML = `<p class="section-label">E 文化小知识</p><p>${escapeHtml(lastResult.culture)}</p>`;
  };

  root.querySelector("#btn-interpret").addEventListener("click", runInterpret);

  root.querySelector("#btn-save-corr").addEventListener("click", () => {
    const sel = root.querySelector('input[name="corr"]:checked');
    if (!sel) {
      toast("请选择一项纠正");
      return;
    }
    const snippet = lastText.slice(0, 24);
    addMenuCorrection({ type: sel.value, textSnippet: snippet });
    toast("已保存纠正");
    sel.checked = false;
    if (lastText) runInterpret();
  });

  root.querySelector("#btn-save-eat").addEventListener("click", () => {
    if (!lastResult || !lastText) {
      toast("请先生成解释");
      return;
    }
    const rating = Number(root.querySelector("#eat-rating").value);
    const extra = root.querySelector("#eat-tags").value
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const tags = [...new Set([...lastResult.tags, ...extra])];
    addEat(lastText.slice(0, 80), rating, tags, "menu");
    pushMenuHistory({
      id: Math.random().toString(36).slice(2),
      inputText: lastText,
      constraints: lastConstraints,
      result: lastResult,
      savedAt: new Date().toISOString(),
    });
    toast("已保存吃过记录");
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
