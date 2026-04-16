import { loadState } from "../storage.js";
import { addEat } from "../stateActions.js";
import { TAG_LABELS } from "../rules.js";
import { toast } from "../toast.js";

/**
 * Module 2 (Archive Screen): Taste Map — iOS-style redesign.
 * All JS logic, event listeners, and localStorage data flow UNCHANGED.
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

  // Build dish-like entries from eats history
  const eats = (state.profile.eats || []).slice().reverse();

  root.innerHTML = `
    <div class="page-header">
      <h2>Your Personal Taste</h2>
      <p class="powered-by">powered by AI</p>
    </div>

    <!-- Filter Tabs -->
    <div class="filter-tabs" role="tablist">
      <button class="filter-tab active" data-filter="all" role="tab" aria-selected="true">All</button>
      <button class="filter-tab" data-filter="tried" role="tab" aria-selected="false">Tried</button>
      <button class="filter-tab" data-filter="manual" role="tab" aria-selected="false">Manual Log</button>
    </div>

    <!-- Eats / Dish Archive List -->
    <div id="dish-list">
      ${eats.length ? eats.map((e, i) => dishCardHtml(e, i)).join("") : `<div class="card" style="text-align:center;padding:32px 20px;">
        <p style="font-size:2rem;margin:0 0 10px;">🍽️</p>
        <p style="color:var(--muted);margin:0;font-size:0.9375rem;">No dishes yet.<br/>Go to Chat to log your first dish!</p>
      </div>`}
    </div>

    <!-- Quick Manual Log -->
    <div class="card" style="margin-top:6px;">
      <h2 style="font-size:0.9375rem;">+ Quick Log</h2>
      <div class="grid-2">
        <div class="field">
          <label for="dish">Dish name</label>
          <input type="text" id="dish" placeholder="e.g. 冬阴功汤" />
        </div>
        <div class="field">
          <label for="rating">Rating 1–5</label>
          <input type="number" id="rating" min="1" max="5" value="4" />
        </div>
      </div>
      <div class="field">
        <label for="tags">Tags (comma-separated)</label>
        <input type="text" id="tags" placeholder="e.g. spicy, umami or 辣, 鲜" />
      </div>
      <button type="button" class="btn btn-secondary" id="btn-add" style="width:100%;">Save Record</button>
      <p class="small-note">Tags can match the rules library (spicy / umami / fresh…) or be freeform.</p>
    </div>

    <!-- Radar & Profile -->
    <div class="card">
      <h2 style="font-size:0.9375rem;">🕸️ Taste Radar</h2>
      <p class="small-note" style="margin-bottom:10px;">Built from your saved like-tags.</p>
      <div class="radar-wrap"><canvas id="radar" width="280" height="240" aria-label="Taste radar chart"></canvas></div>
    </div>

    <!-- Word Cloud -->
    <div class="card">
      <h2 style="font-size:0.9375rem;">☁️ Tag Cloud</h2>
      <p class="small-note" style="margin-bottom:10px;">Size ∝ like weight.</p>
      <div class="wordcloud" id="wc"></div>
    </div>

    <!-- Top Lists -->
    <div class="grid-2">
      <div class="card">
        <h3>❤️ Top Likes</h3>
        <ul id="list-likes" style="margin:0;padding-left:1.1rem;"></ul>
      </div>
      <div class="card">
        <h3>⚠️ Top Avoids</h3>
        <ul id="list-avoid" style="margin:0;padding-left:1.1rem;"></ul>
      </div>
    </div>

    <div class="card">
      <h3>🔍 Recent Discoveries</h3>
      <ul id="list-recent" style="margin:0;padding-left:1.1rem;"></ul>
    </div>
  `;

  // Filter tab behavior
  root.querySelectorAll(".filter-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".filter-tab").forEach((b) => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      const filter = btn.dataset.filter;
      root.querySelectorAll(".dish-card").forEach((card) => {
        const src = card.dataset.source || "manual";
        if (filter === "all") {
          card.style.display = "";
        } else if (filter === "tried") {
          card.style.display = src === "menu" ? "" : "none";
        } else if (filter === "manual") {
          card.style.display = src === "manual" ? "" : "none";
        }
      });
    });
  });

  drawRadar(root.querySelector("#radar"), radarTags, likes);
  renderWordCloud(root.querySelector("#wc"), likes);
  fillList(root.querySelector("#list-likes"), topLikes, true);
  fillList(root.querySelector("#list-avoid"), topAvoids, false);
  const recentUl = root.querySelector("#list-recent");
  if (!recent.length) {
    recentUl.innerHTML = '<li class="small-note">None yet — save a high-rating record to see discoveries.</li>';
  } else {
    recentUl.innerHTML = recent.map((r) => `<li><span class="tag">${escapeHtml(TAG_LABELS[r.tag] || r.tag)}</span> · <span class="small-note">${escapeHtml(r.at)}</span></li>`).join("");
  }

  root.querySelector("#btn-add").addEventListener("click", () => {
    const dish = root.querySelector("#dish").value.trim();
    if (!dish) {
      toast("Please enter a dish name");
      return;
    }
    const rating = Number(root.querySelector("#rating").value);
    const raw = root.querySelector("#tags").value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    const normalized = raw.map((t) => zhToTag(t) || t);
    addEat(dish, rating, normalized, "manual");
    toast("Saved ✓");
    renderTasteMap(root);
  });
}

function dishCardHtml(eat, i) {
  const emoji = eatEmoji(eat.tags);
  const sourceBadge = eat.source === "menu" ? "Tried" : "Manual";
  return `
    <div class="dish-card" data-source="${escapeHtml(eat.source || 'manual')}" data-index="${i}">
      <div class="dish-thumb" aria-hidden="true">${emoji}</div>
      <div class="dish-info">
        <p class="dish-name">${escapeHtml(eat.dish)}</p>
        <p class="dish-sub">${eat.tags.slice(0, 3).map(t => escapeHtml(TAG_LABELS[t] || t)).join(' · ')} ${eat.tags.length ? '' : '—'}</p>
        <p class="dish-sub" style="margin-top:2px;">⭐ ${eat.rating}/5 · ${sourceBadge}</p>
      </div>
      <div class="dish-actions">
        <button class="btn-like" aria-label="Like this dish">
          <span aria-hidden="true">♥</span>
          <span>Like</span>
        </button>
      </div>
    </div>
  `;
}

function eatEmoji(tags) {
  if (!tags || !tags.length) return "🍽️";
  if (tags.includes("spicy")) return "🌶️";
  if (tags.includes("umami")) return "🍜";
  if (tags.includes("fresh")) return "🥗";
  if (tags.includes("sweet")) return "🍮";
  if (tags.includes("fried")) return "🍟";
  if (tags.includes("rich")) return "🍲";
  return "🍴";
}

function zhToTag(s) {
  const m = {
    辣: "spicy", 鲜: "umami", 甜: "sweet",
    清爽: "fresh", 清淡: "light", 炸: "fried",
    浓郁: "rich", 花生: "peanut",
  };
  return m[s] || null;
}

function fillList(ul, entries, isLike) {
  if (!entries.length) {
    ul.innerHTML = `<li class="small-note">${isLike ? "No like-tags yet" : "No avoid signals yet"}</li>`;
    return;
  }
  ul.innerHTML = entries
    .map(([k, v]) => `<li><strong>${escapeHtml(TAG_LABELS[k] || k)}</strong> · ${v.toFixed(1)}</li>`)
    .join("");
}

function renderWordCloud(el, likes) {
  const entries = Object.entries(likes).sort((a, b) => b[1] - a[1]).slice(0, 16);
  if (!entries.length) {
    el.innerHTML = '<span class="small-note">Save a few records to see your tag cloud.</span>';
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
 * Canvas radar — logic UNCHANGED from original.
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
    ctx.fillStyle = "#8E8E93";
    ctx.font = "14px Inter, sans-serif";
    ctx.fillText("Save a few records to see the radar.", 20, h / 2);
    return;
  }
  const maxVal = Math.max(...tags.map((t) => likes[t] || 0.1), 1);
  const pts = tags.map((t, i) => {
    const ang = (-Math.PI / 2) + (i * 2 * Math.PI) / n;
    const v = (likes[t] || 0.3) / maxVal;
    return { x: cx + r * v * Math.cos(ang), y: cy + r * v * Math.sin(ang), label: TAG_LABELS[t] || t, ang };
  });

  ctx.strokeStyle = "rgba(60,60,67,0.1)";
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
  ctx.fillStyle = "rgba(173, 255, 47, 0.25)";
  ctx.fill();
  ctx.strokeStyle = "#7CBA00";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#1C1C1E";
  ctx.font = "600 11px Inter, sans-serif";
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
