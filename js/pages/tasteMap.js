import { loadState } from "../storage.js";
import { addEat } from "../stateActions.js";
import { TAG_LABELS } from "../rules.js";
import { toast } from "../toast.js";

/**
 * Module 2: manual log + profile viz (radar / word cloud style).
 * MVP: tag counts from saved eats — no clustering.
 */
export function renderTasteMap(root) {
  const state = loadState();
  const likes = state.profile.tagLikes || {};
  const avoids = state.profile.tagAvoids || {};

  const topLikes = Object.entries(likes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const topAvoids = Object.entries(avoids)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const recent = (state.profile.recentDiscoveries || []).slice(0, 10);

  const radarTags = topLikes.slice(0, 6).map(([k]) => k);
  if (radarTags.length < 3) {
    ["umami", "fresh", "light"].forEach((t) => {
      if (!radarTags.includes(t)) radarTags.push(t);
    });
  }

  root.innerHTML = `
    <div class="card">
      <h2>口味地图 · Personal Taste Schema</h2>
      <p class="small-note">每次保存“吃过记录”，喜欢标签会累积；这里用简单统计代替真实建模。</p>
      <div class="grid-2">
        <div>
          <h3>快速记录</h3>
          <div class="field">
            <label for="dish">吃了什么</label>
            <input type="text" id="dish" placeholder="例：冬阴功汤" />
          </div>
          <div class="field">
            <label for="rating">喜欢程度 1–5</label>
            <input type="number" id="rating" min="1" max="5" value="4" />
          </div>
          <div class="field">
            <label for="tags">标签（逗号分隔）</label>
            <input type="text" id="tags" placeholder="例：spicy, umami 或用中文辣,鲜" />
          </div>
          <button type="button" class="btn" id="btn-add">保存记录</button>
          <p class="small-note">提示：标签可与规则库一致（spicy / umami / fresh…）也可随意写——随意标签会显示在词云中。</p>
        </div>
        <div>
          <h3>雷达（Top 喜欢标签）</h3>
          <div class="radar-wrap"><canvas id="radar" width="280" height="240" aria-label="口味雷达图"></canvas></div>
        </div>
      </div>
    </div>
    <div class="card">
      <h3>词云感 · 标签大小 ∝ 喜欢权重</h3>
      <div class="wordcloud" id="wc"></div>
    </div>
    <div class="grid-2">
      <div class="card">
        <h3>Top likes</h3>
        <ul id="list-likes" style="margin:0;padding-left:1.1rem;"></ul>
      </div>
      <div class="card">
        <h3>Top avoids</h3>
        <ul id="list-avoid" style="margin:0;padding-left:1.1rem;"></ul>
      </div>
    </div>
    <div class="card">
      <h3>Recent discoveries</h3>
      <ul id="list-recent" style="margin:0;padding-left:1.1rem;"></ul>
    </div>
  `;

  drawRadar(root.querySelector("#radar"), radarTags, likes);
  renderWordCloud(root.querySelector("#wc"), likes);
  fillList(root.querySelector("#list-likes"), topLikes, true);
  fillList(root.querySelector("#list-avoid"), topAvoids, false);
  const recentUl = root.querySelector("#list-recent");
  if (!recent.length) {
    recentUl.innerHTML = '<li class="small-note">暂无，先去菜单透镜保存一条高评分记录吧。</li>';
  } else {
    recentUl.innerHTML = recent.map((r) => `<li><span class="tag">${escapeHtml(TAG_LABELS[r.tag] || r.tag)}</span> · ${escapeHtml(r.at)}</li>`).join("");
  }

  root.querySelector("#btn-add").addEventListener("click", () => {
    const dish = root.querySelector("#dish").value.trim();
    if (!dish) {
      toast("填写菜名哦");
      return;
    }
    const rating = Number(root.querySelector("#rating").value);
    const raw = root.querySelector("#tags").value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    const normalized = raw.map((t) => zhToTag(t) || t);
    addEat(dish, rating, normalized, "manual");
    toast("已保存");
    renderTasteMap(root);
  });
}

function zhToTag(s) {
  const m = {
    辣: "spicy",
    鲜: "umami",
    甜: "sweet",
    清爽: "fresh",
    清淡: "light",
    炸: "fried",
    浓郁: "rich",
    花生: "peanut",
  };
  return m[s] || null;
}

function fillList(ul, entries, isLike) {
  if (!entries.length) {
    ul.innerHTML = `<li class="small-note">${isLike ? "还没有喜欢标签积累" : "还没有回避信号"}</li>`;
    return;
  }
  ul.innerHTML = entries
    .map(([k, v]) => `<li><strong>${escapeHtml(TAG_LABELS[k] || k)}</strong> · ${v.toFixed(1)}</li>`)
    .join("");
}

function renderWordCloud(el, likes) {
  const entries = Object.entries(likes).sort((a, b) => b[1] - a[1]).slice(0, 16);
  if (!entries.length) {
    el.innerHTML = '<span class="small-note">保存几条记录后会出现～</span>';
    return;
  }
  const max = entries[0][1] || 1;
  el.innerHTML = entries
    .map(([k, v]) => {
      const size = 0.75 + (v / max) * 1.1;
      return `<span class="tag" style="font-size:${size}rem;opacity:${0.65 + (v / max) * 0.35}">${escapeHtml(TAG_LABELS[k] || k)}</span>`;
    })
    .join("");
}

/**
 * Canvas radar: regular polygon, one axis per tag.
 * MVP: visual flair without charting libs.
 */
function drawRadar(canvas, tags, likes) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2 + 6;
  const r = Math.min(w, h) * 0.36;
  const n = tags.length;
  if (n < 3) {
    ctx.fillStyle = "#8a7f92";
    ctx.font = "14px Nunito, sans-serif";
    ctx.fillText("多保存几条偏好数据～", 40, h / 2);
    return;
  }
  const maxVal = Math.max(...tags.map((t) => likes[t] || 0.1), 1);
  const pts = tags.map((t, i) => {
    const ang = (-Math.PI / 2) + (i * 2 * Math.PI) / n;
    const v = (likes[t] || 0.3) / maxVal;
    return { x: cx + r * v * Math.cos(ang), y: cy + r * v * Math.sin(ang), label: TAG_LABELS[t] || t, ang };
  });

  ctx.strokeStyle = "#ecdce8";
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ang = (-Math.PI / 2) + (i * 2 * Math.PI) / n;
      const rr = (r * k) / 3;
      const x = cx + rr * Math.cos(ang);
      const y = cy + rr * Math.sin(ang);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = "rgba(168, 230, 207, 0.35)";
  ctx.fill();
  ctx.strokeStyle = "#a8e6cf";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#3d3546";
  ctx.font = "600 11px Nunito, sans-serif";
  tags.forEach((t, i) => {
    const ang = (-Math.PI / 2) + (i * 2 * Math.PI) / n;
    const lx = cx + (r + 18) * Math.cos(ang);
    const ly = cy + (r + 18) * Math.sin(ang);
    const label = TAG_LABELS[t] || t;
    ctx.fillText(label, lx - ctx.measureText(label).width / 2, ly);
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
