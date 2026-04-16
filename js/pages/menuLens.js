import { loadState } from "../storage.js";
import { interpretMenu, TAG_LABELS } from "../rules.js";
import { addEat, addMenuCorrection, pushMenuHistory } from "../stateActions.js";
import { toast } from "../toast.js";

/* ------------------------------------------------------------------ */
/* Gemini API integration                                              */
/* ------------------------------------------------------------------ */

// Try in order — first available model wins
// gemini-flash-latest confirmed working for new API keys (resolves to latest preview)
const GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-2.0-flash-exp",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-pro",
];
const API_KEY_STORAGE = "flc_gemini_key";

function getApiKey() {
  return localStorage.getItem(API_KEY_STORAGE) || "";
}

function saveApiKey(key) {
  localStorage.setItem(API_KEY_STORAGE, key.trim());
}

/**
 * Compress image via canvas — resize to max 1024px, convert to JPEG 0.82.
 * Keeps Gemini inline_data well under the 4 MB limit.
 */
function compressImage(base64, mimeType) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const MAX = 1024;
      let { width, height } = img;
      if (width > MAX || height > MAX) {
        if (width > height) { height = Math.round(height * MAX / width); width = MAX; }
        else { width = Math.round(width * MAX / height); height = MAX; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      resolve({ b64: dataUrl.split(",")[1], mime: "image/jpeg" });
    };
    img.onerror = () => resolve({ b64: base64, mime: mimeType }); // fallback: use original
    img.src = `data:${mimeType};base64,${base64}`;
  });
}

/**
 * Extract JSON from a string that might be wrapped in markdown code fences.
 */
function extractJson(raw) {
  // Strip ```json ... ``` or ``` ... ``` wrappers
  const stripped = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start !== -1 && end !== -1) return JSON.parse(stripped.slice(start, end + 1));
  return JSON.parse(stripped);
}

/**
 * Call Gemini API — tries GEMINI_MODELS in order, returns first successful parse.
 *
 * KEY FIX: `responseMimeType: "application/json"` is NOT set when an image is
 * attached — combining JSON-mode with vision causes 400 errors on some Gemini
 * model versions. For text-only we keep it to get cleaner output.
 */
async function callGemini(text, constraints, imageBase64, imageMime) {
  const key = getApiKey();
  if (!key) throw new Error("NO_KEY");

  const hasImage = !!(imageBase64 && imageMime);

  // Compress image before sending to stay under API size limits
  let b64 = imageBase64;
  let mime = imageMime;
  if (hasImage) {
    const c = await compressImage(imageBase64, imageMime);
    b64 = c.b64;
    mime = c.mime;
  }

  const allergenList = Object.keys(constraints.allergens || {}).join(", ") || "none";
  const dishHint = text && text !== "(image)" ? text : "(identify from the image)";

  const promptText = `You are TasteLens, a food AI expert. Analyze the dish or menu item and return ONLY a valid JSON — no extra text, no markdown fences.

JSON format (fill every field — empty arrays are OK):
{
  "explainA": "2-3 sentence description of the dish",
  "tasteTexture": ["descriptor1", "descriptor2", "descriptor3"],
  "tags": ["tag1", "tag2"],
  "risks": {
    "allergy": [],
    "avoid": [],
    "confidence": 0.85
  },
  "orderLine": "polite phrase to order this dish",
  "culture": "one interesting cultural fact"
}

Tags must come from: spicy, umami, sweet, fresh, light, fried, rich, peanut, dairy, seafood, vegetarian, comfort, healthy, adventurous.
Allergens to flag if present: ${allergenList}
Avoid spicy: ${constraints.avoidSpicy ? "yes" : "no"}
Budget max: ${constraints.budgetMax ? constraints.budgetMax + " yuan" : "no limit"}
orderLine language: ${constraints.lang === "zh" ? "Chinese (中文)" : "English"}
${hasImage ? "An image is attached — visually identify the dish even if no text name is given." : ""}

Dish / menu text: ${dishHint}

IMPORTANT: Return ONLY the raw JSON object — no markdown, no explanation.`;

  const parts = [{ text: promptText }];
  if (hasImage) {
    parts.push({ inline_data: { mime_type: mime, data: b64 } });
  }

  // Do NOT set responseMimeType when image is present — it conflicts with vision
  const generationConfig = hasImage
    ? { temperature: 0.35 }
    : { responseMimeType: "application/json", temperature: 0.35 };

  let lastError = new Error("All Gemini models unavailable");

  for (const model of GEMINI_MODELS) {
    let response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig,
          }),
        }
      );
    } catch (networkErr) {
      lastError = networkErr;
      continue;
    }

    // Model not found or deprecated → try next
    if (response.status === 404) {
      lastError = new Error(`Model ${model} not found`);
      continue;
    }

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      const msg = errBody?.error?.message || `HTTP ${response.status}`;
      // Skip to next model if it's a model-availability/deprecation issue
      const isModelIssue =
        msg.toLowerCase().includes("no longer available") ||
        msg.toLowerCase().includes("not found") ||
        msg.toLowerCase().includes("deprecated") ||
        response.status === 404 ||
        response.status === 400;
      if (isModelIssue) {
        lastError = new Error(msg);
        continue;
      }
      // Real errors (bad key, quota exceeded, etc.) — throw immediately
      throw new Error(msg);
    }

    const data = await response.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    console.log(`[TasteLens] Gemini (${model}) raw:`, raw.slice(0, 300));

    try {
      return extractJson(raw);
    } catch (parseErr) {
      throw new Error("AI responded but JSON parse failed. Raw: " + raw.slice(0, 120));
    }
  }

  throw lastError;
}

/* ------------------------------------------------------------------ */
/* Render function                                                      */
/* ------------------------------------------------------------------ */

/**
 * Module 1 (Chat Screen): menu interpretation with Gemini AI + file upload.
 */
export function renderMenuLens(root) {
  const hasKey = !!getApiKey();

  root.innerHTML = `
    <div class="chat-greeting">
      <p class="hi-text">Hi Karina!</p>
      <h2 class="main-question">What's on your<br/>plate today?</h2>
    </div>

    <!-- Waveform visualization -->
    <div class="waveform-container" aria-hidden="true">
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
      <div class="wave-bar"></div>
    </div>

    <!-- AI Mode indicator -->
    <div class="ai-mode-badge ${hasKey ? "ai-mode-on" : "ai-mode-off"}" id="ai-mode-badge">
      <span class="ai-dot"></span>
      <span>${hasKey ? "Gemini AI · Active" : "Rule-based mode · Set API key to enable AI"}</span>
    </div>

    <!-- Chat Input Area -->
    <div class="chat-input-area">
      <!-- Image preview area (hidden until image selected) -->
      <div id="image-preview-area" style="display:none;margin-bottom:10px;position:relative;">
        <img id="image-preview" src="" alt="Selected dish image" style="width:100%;max-height:180px;object-fit:cover;border-radius:12px;border:1px solid var(--border);" />
        <button type="button" id="btn-remove-image" aria-label="Remove image" style="position:absolute;top:6px;right:6px;width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,0.55);color:#fff;border:none;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;">✕</button>
      </div>

      <div class="chat-input-row">
        <textarea id="menu-text" class="chat-textarea" placeholder="Describe the menu... e.g. 麻婆豆腐, Tom Yum Kung" rows="2"></textarea>
        <button type="button" class="send-btn" id="btn-interpret" aria-label="Send / Interpret">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
        </button>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;">
        <!-- Hidden real file input -->
        <input type="file" id="file-input" accept="image/*" style="display:none;" aria-label="Upload dish image" />
        <button type="button" class="upload-btn" id="btn-upload-trigger">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>
          Upload Photo
        </button>
        <div class="toggle-row" style="border:none;padding:0;margin:0;gap:8px;">
          <span class="toggle-label">Auto-Save Dish Card</span>
          <label class="toggle-switch" aria-label="Auto-Save Dish Card">
            <input type="checkbox" id="auto-save-toggle" />
            <span class="toggle-track"></span>
            <span class="toggle-thumb"></span>
          </label>
        </div>
      </div>
    </div>

    <!-- API Key Settings (collapsible) -->
    <details class="card api-key-card" id="api-key-details" ${hasKey ? "" : "open"}>
      <summary style="cursor:pointer;font-weight:700;font-size:0.9375rem;display:flex;align-items:center;gap:8px;list-style:none;padding:2px 0;">
        <span>🔑</span>
        <span>Gemini API Key Setup</span>
        <span style="margin-left:auto;font-size:0.75rem;font-weight:500;color:${hasKey ? "var(--green-dark)" : "var(--red)"};">${hasKey ? "✓ Configured" : "Not set"}</span>
      </summary>
      <div style="margin-top:14px;">
        <p class="small-note" style="margin-bottom:10px;">
          Get a free key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--purple);font-weight:600;">aistudio.google.com/apikey</a> — stored only in your browser.
        </p>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="password" id="api-key-input" placeholder="AIza..." value="${getApiKey()}" style="flex:1;" aria-label="Gemini API Key" autocomplete="off" />
          <button type="button" class="btn btn-ghost btn-small" id="btn-save-key" style="flex-shrink:0;">Save</button>
        </div>
        <p class="small-note" style="margin-top:8px;">Without a key, the app uses the local rule-based engine.</p>
      </div>
    </details>

    <!-- Context & Constraints Card -->
    <div class="card">
      <h2 style="font-size:0.9375rem;">⚙️ Context & Constraints</h2>
      <div class="grid-2">
        <div class="field">
          <label>Allergens (check to flag)</label>
          <div class="chk-row" id="allergen-row">
            <label><input type="checkbox" data-a="peanut" /> 🥜 Peanut/Nut</label>
            <label><input type="checkbox" data-a="dairy" /> 🥛 Dairy</label>
            <label><input type="checkbox" data-a="shellfish" /> 🦐 Shellfish</label>
            <label><input type="checkbox" data-a="gluten" /> 🌾 Gluten</label>
          </div>
        </div>
        <div class="field">
          <label for="budget">Budget cap (demo, ¥)</label>
          <input type="number" id="budget" min="0" placeholder="e.g. 60" />
        </div>
      </div>
      <div class="chk-row" style="margin-top:4px;">
        <label><input type="checkbox" id="avoid-spicy" /> 🌶️ No spicy</label>
        <label for="lang">Language</label>
        <select id="lang">
          <option value="zh">中文点单句</option>
          <option value="en">English line</option>
        </select>
      </div>
    </div>

    <!-- Output Card -->
    <div class="card" id="out-card" hidden>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:0.9375rem;">✨ Interpretation</h2>
        <span id="out-source-badge" class="tag" style="margin:0;font-size:0.7rem;"></span>
      </div>
      <div id="out-a" class="output-block"></div>
      <div id="out-b" class="output-block"></div>
      <div id="out-c" class="output-block"></div>
      <div id="out-d" class="output-block"></div>
      <div id="out-e" class="output-block"></div>
      <details class="correction">
        <summary>Not sure / Incorrect? Correct it</summary>
        <div class="field small-note" style="margin-top:10px;">Corrections are saved locally and influence future rule-based matching for similar text.</div>
        <div class="chk-row">
          <label><input type="radio" name="corr" value="not_spicy" /> Not actually spicy</label>
          <label><input type="radio" name="corr" value="has_peanut" /> Contains peanut</label>
          <label><input type="radio" name="corr" value="no_peanut" /> No peanut</label>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost btn-small" id="btn-save-corr">Save Correction</button>
        </div>
      </details>
      <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />
      <h3>Save to Taste Archive</h3>
      <div class="grid-2">
        <div class="field">
          <label for="eat-rating">Rating 1–5</label>
          <input type="number" id="eat-rating" min="1" max="5" value="4" />
        </div>
        <div class="field">
          <label for="eat-tags">Extra tags (comma-sep)</label>
          <input type="text" id="eat-tags" placeholder="e.g. late night, street food" />
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-save-eat" style="flex:1;">💾 Save to Archive</button>
      </div>
      <p class="small-note">After saving, check Archive & For You to see your taste profile update.</p>
    </div>
  `;

  /* ---- State ---- */
  let lastText = "";
  let lastResult = null;
  let lastConstraints = null;
  let uploadedImageBase64 = null;
  let uploadedImageMime = null;

  /* ---- API Key ---- */
  root.querySelector("#btn-save-key").addEventListener("click", () => {
    const val = root.querySelector("#api-key-input").value.trim();
    saveApiKey(val);
    toast(val ? "API key saved ✓ — AI mode active" : "API key cleared");
    renderMenuLens(root); // re-render to update badge
  });

  /* ---- File Upload ---- */
  const fileInput = root.querySelector("#file-input");
  const previewArea = root.querySelector("#image-preview-area");
  const previewImg = root.querySelector("#image-preview");

  root.querySelector("#btn-upload-trigger").addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("Please select an image file");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast("Image too large (max 20 MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      uploadedImageBase64 = dataUrl.split(",")[1];
      uploadedImageMime = file.type;
      previewImg.src = dataUrl;
      previewArea.style.display = "block";
      toast("Photo ready — tap ↑ to analyze");
    };
    reader.readAsDataURL(file);
  });

  root.querySelector("#btn-remove-image").addEventListener("click", () => {
    uploadedImageBase64 = null;
    uploadedImageMime = null;
    previewArea.style.display = "none";
    previewImg.src = "";
    fileInput.value = "";
    toast("Photo removed");
  });

  /* ---- Gather Constraints ---- */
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

  /* ---- Render Output ---- */
  const renderOutput = (result, source) => {
    root.querySelector("#out-card").hidden = false;
    const badge = root.querySelector("#out-source-badge");
    badge.textContent = source === "gemini" ? "🤖 Gemini AI" : "📋 Rule-based";
    badge.style.background = source === "gemini"
      ? "rgba(155,114,207,0.15)" : "rgba(0,0,0,0.06)";

    root.querySelector("#out-a").innerHTML =
      `<p class="section-label">A · Explanation</p><p>${escapeHtml(result.explainA)}</p>`;

    const tasteLines = (result.tasteTexture || []).map(escapeHtml).join("<br/>");
    const tagSpans = (result.tags || []).map((t) =>
      `<span class="tag">${escapeHtml(TAG_LABELS[t] || t)}</span>`).join("");
    root.querySelector("#out-b").innerHTML =
      `<p class="section-label">B · Taste & Texture</p><p>${tasteLines}</p><div>${tagSpans}</div>`;

    const r = result.risks || { allergy: [], avoid: [], confidence: 0.5 };
    const riskHtml = [
      ...(r.allergy || []).map((x) => `<span class="tag risk">${escapeHtml(x)}</span>`),
      ...(r.avoid || []).map((x) => `<span class="tag risk">${escapeHtml(x)}</span>`),
    ].join("");
    root.querySelector("#out-c").innerHTML =
      `<p class="section-label">C · Risk Check + Confidence</p>
       <div>${riskHtml || '<span class="tag safe">No conflicts found</span>'}</div>
       <p class="small-note">Confidence: ${Math.round((r.confidence || 0.5) * 100)}%</p>
       <div class="confidence-bar"><span style="width:${(r.confidence || 0.5) * 100}%"></span></div>`;

    root.querySelector("#out-d").innerHTML =
      `<p class="section-label">D · Order Line</p><p>${escapeHtml(result.orderLine)}</p>`;
    root.querySelector("#out-e").innerHTML =
      `<p class="section-label">E · Cultural Note</p><p>${escapeHtml(result.culture)}</p>`;

    // Scroll output into view
    root.querySelector("#out-card").scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  /* ---- Spinner helpers ---- */
  const SPINNER_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="animation:spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;
  const SEND_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`;

  if (!document.getElementById("spin-style")) {
    const s = document.createElement("style");
    s.id = "spin-style";
    s.textContent = "@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}";
    document.head.appendChild(s);
  }

  /* ---- Main Interpret (AI-first, fallback to rules) ---- */
  const runInterpret = async () => {
    const text = root.querySelector("#menu-text").value.trim();
    const hasImage = !!uploadedImageBase64;

    if (!text && !hasImage) {
      toast("Please enter a dish name or upload a photo");
      return;
    }

    lastText = text || "(image)";
    lastConstraints = gatherConstraints();

    const sendBtn = root.querySelector("#btn-interpret");
    sendBtn.disabled = true;
    sendBtn.innerHTML = SPINNER_SVG;

    try {
      if (getApiKey()) {
        // --- Gemini AI path ---
        lastResult = await callGemini(text, lastConstraints, uploadedImageBase64, uploadedImageMime);
        renderOutput(lastResult, "gemini");
      } else {
        // --- Fallback: local rules ---
        if (!text) {
          toast("Enter a dish name, or set your Gemini API key to analyze images");
          return;
        }
        const fresh = loadState();
        lastResult = interpretMenu(text, lastConstraints, fresh.menuCorrections);
        renderOutput(lastResult, "rules");
      }
    } catch (err) {
      if (err.message === "NO_KEY") {
        toast("Set your Gemini API key first ↑");
      } else {
        console.error("[TasteLens] Gemini error:", err);
        toast(`AI error: ${err.message.slice(0, 80)}`);
        // Graceful fallback to rules if text is available
        if (text) {
          const fresh = loadState();
          lastResult = interpretMenu(text, lastConstraints, fresh.menuCorrections);
          renderOutput(lastResult, "rules");
        }
      }
    } finally {
      sendBtn.disabled = false;
      sendBtn.innerHTML = SEND_SVG;
    }
  };

  root.querySelector("#btn-interpret").addEventListener("click", runInterpret);

  // Enter (without Shift) submits
  root.querySelector("#menu-text").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      runInterpret();
    }
  });

  /* ---- Correction ---- */
  root.querySelector("#btn-save-corr").addEventListener("click", () => {
    const sel = root.querySelector('input[name="corr"]:checked');
    if (!sel) { toast("Please select a correction option"); return; }
    addMenuCorrection({ type: sel.value, textSnippet: lastText.slice(0, 24) });
    toast("Correction saved");
    sel.checked = false;
  });

  /* ---- Save to Archive ---- */
  root.querySelector("#btn-save-eat").addEventListener("click", () => {
    if (!lastResult || !lastText) { toast("Please interpret a dish first"); return; }
    const rating = Number(root.querySelector("#eat-rating").value);
    const extra = root.querySelector("#eat-tags").value
      .split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    const tags = [...new Set([...(lastResult.tags || []), ...extra])];
    addEat(lastText.slice(0, 80), rating, tags, "menu");
    pushMenuHistory({
      id: Math.random().toString(36).slice(2),
      inputText: lastText,
      constraints: lastConstraints,
      result: lastResult,
      savedAt: new Date().toISOString(),
    });
    toast("Saved to archive ✓");
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
