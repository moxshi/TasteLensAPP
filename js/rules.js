/**
 * Rule + template "AI" for menu interpretation and recommendations.
 * MVP reasoning: deterministic heuristics demo the product loop without API keys or latency.
 */

export const TAG_LABELS = {
  spicy: "辣/辛香",
  umami: "鲜/咸香",
  sweet: "甜",
  fresh: "清爽",
  fried: "油炸/酥脆",
  rich: "浓郁厚重",
  herbal: "草本/香料",
  dairy: "乳制品",
  peanut: "花生/坚果风险",
  shellfish: "甲壳类风险",
  gluten: "麸质相关",
  light: "清淡",
};

/** Adjacent tags for "stretch" picks: user likes A → suggest nearby B they rarely log */
export const TAG_ADJACENCY = {
  spicy: ["umami", "herbal", "fried"],
  umami: ["spicy", "rich", "light"],
  sweet: ["fresh", "rich"],
  fresh: ["light", "sweet", "umami"],
  fried: ["rich", "spicy", "umami"],
  rich: ["umami", "sweet", "fried"],
  herbal: ["spicy", "fresh", "light"],
  light: ["fresh", "umami"],
  dairy: ["sweet", "rich"],
  peanut: [],
  shellfish: ["fresh", "umami"],
  gluten: ["fried", "rich"],
};

const KEYWORD_RULES = [
  { tags: ["spicy"], keys: ["辣", "麻辣", "spicy", "chili", "curry", "咖喱", "泡椒", "剁椒"] },
  { tags: ["peanut"], keys: ["花生", "peanut", "沙茶", "satay", "沙爹"] },
  { tags: ["shellfish"], keys: ["虾", "蟹", "贝", "蚝", "龙虾", "shrimp", "crab", "prawn"] },
  { tags: ["dairy"], keys: ["奶", "芝士", "奶酪", "cream", "cheese", "黄油", "酸奶"] },
  { tags: ["gluten"], keys: ["面", "饺", "包", "饼", "wheat", "noodle", "bread"] },
  { tags: ["fried"], keys: ["炸", "酥", "fried", "crispy", "天妇罗"] },
  { tags: ["sweet"], keys: ["甜", "糖", "蜜", "sweet", "dessert", "布丁", "糕"] },
  { tags: ["herbal"], keys: ["香菜", "薄荷", "罗勒", "香茅", "herb", "basil", "cilantro"] },
  { tags: ["rich"], keys: ["浓", "奶油", "红烧", "炖", "heavy", "stew"] },
  { tags: ["fresh"], keys: ["沙拉", "凉拌", "刺身", "sashimi", "salad", "生食"] },
  { tags: ["light"], keys: ["清汤", "蒸", "水煮", "steamed", "clear soup"] },
  { tags: ["umami"], keys: ["鲜", "高汤", "菌", "mushroom", "番茄", "tomato", "海鲜汤"] },
];

function norm(s) {
  return (s || "").toLowerCase();
}

/**
 * Merge user corrections: strings that flip or reinforce signals for repeated dishes.
 */
export function applyCorrections(text, corrections) {
  let t = norm(text);
  const overrides = { forceNotSpicy: false, forceHasPeanut: false, forceNoPeanut: false };
  for (const c of corrections) {
    if (!c || !c.textSnippet) continue;
    if (!t.includes(norm(c.textSnippet))) continue;
    if (c.type === "not_spicy") overrides.forceNotSpicy = true;
    if (c.type === "has_peanut") overrides.forceHasPeanut = true;
    if (c.type === "no_peanut") overrides.forceNoPeanut = true;
  }
  return overrides;
}

/**
 * Interpret menu / dish text with constraints → structured MVP output.
 */
export function interpretMenu(text, constraints, corrections) {
  const t = norm(text);
  const ov = applyCorrections(text, corrections);
  const hitTags = new Set();

  for (const rule of KEYWORD_RULES) {
    if (rule.tags.includes("spicy") && ov.forceNotSpicy) continue;
    if (rule.tags.includes("peanut")) {
      if (ov.forceNoPeanut) continue;
    }
    for (const k of rule.keys) {
      if (t.includes(k.toLowerCase())) {
        rule.tags.forEach((tag) => hitTags.add(tag));
      }
    }
  }
  if (ov.forceHasPeanut) hitTags.add("peanut");

  const allergyRisk = [];
  if (constraints.allergens?.peanut && hitTags.has("peanut")) allergyRisk.push("含花生相关关键词");
  if (constraints.allergens?.dairy && hitTags.has("dairy")) allergyRisk.push("含乳制品相关关键词");
  if (constraints.allergens?.shellfish && hitTags.has("shellfish")) allergyRisk.push("含甲壳类相关关键词");
  if (constraints.allergens?.gluten && hitTags.has("gluten")) allergyRisk.push("含麸质相关关键词");

  const avoidRisk = [];
  if (constraints.avoidSpicy && hitTags.has("spicy")) avoidRisk.push("可能偏辣");
  if (constraints.budgetMax && constraints.budgetMax < 80) {
    if (hitTags.has("rich") || /龙虾|和牛|wagyu|lobster/i.test(text)) avoidRisk.push("可能超出紧预算（启发式）");
  }

  const lang = constraints.lang || "zh";
  const orderLine =
    lang === "en"
      ? `Could I get this mild / no peanuts, please? (${text.slice(0, 40)}...)`
      : `你好，这道菜可以少辣吗？有花生吗？谢谢。（${text.slice(0, 24)}…）`;

  const culture =
    "许多菜名是“意象 + 做法”，不一定列出全部配料；不确定时礼貌追问配料与辣度，比猜更安全。";

  let confidence = 0.35;
  if (hitTags.size > 0) confidence += Math.min(0.45, hitTags.size * 0.08);
  if (allergyRisk.length || avoidRisk.length) confidence += 0.1;
  confidence = Math.min(0.92, confidence);

  const textureTaste = [];
  if (hitTags.has("fried")) textureTaste.push("口感偏酥脆");
  if (hitTags.has("rich")) textureTaste.push("质地偏厚重");
  if (hitTags.has("light") || hitTags.has("fresh")) textureTaste.push("整体偏清爽");
  if (hitTags.has("spicy")) textureTaste.push("刺激度可能较高");
  if (textureTaste.length === 0) textureTaste.push("信息不足，建议结合图片或询问店员");

  const explainA = `基于菜名/菜单文本的关键词匹配：推测标签为「${[...hitTags].map((x) => TAG_LABELS[x] || x).join("、") || "暂无"}」。此为演示规则，非真实识别。`;

  return {
    tags: [...hitTags],
    explainA,
    tasteTexture: textureTaste,
    risks: { allergy: allergyRisk, avoid: avoidRisk, confidence },
    orderLine,
    culture,
  };
}

/**
 * Pick safe + stretch recommendations from profile + eat history.
 */
export function pickGrowth(state) {
  const likes = state.profile.tagLikes || {};
  const avoids = state.profile.tagAvoids || {};
  const sortedLikes = Object.entries(likes).sort((a, b) => b[1] - a[1]);
  const topLike = sortedLikes[0]?.[0] || "umami";
  const exposure = tagExposure(state.eats);

  const safeTag = topLike;
  const safeReason = `你常给「${TAG_LABELS[safeTag] || safeTag}」相关记录好评，先巩固舒适区。`;

  const neighbors = TAG_ADJACENCY[safeTag] || ["fresh", "light"];
  let stretchTag = neighbors.find((n) => (exposure[n] || 0) < 2) || neighbors[0] || "herbal";
  if (avoids[stretchTag] > (likes[stretchTag] || 0) * 2) {
    stretchTag = neighbors[1] || "light";
  }
  const stretchReason = `「${TAG_LABELS[stretchTag] || stretchTag}」与喜欢的「${TAG_LABELS[safeTag] || safeTag}」相邻，但你最近尝试较少，适合小步探索。`;

  return {
    safe: { tag: safeTag, dish: suggestDish(safeTag, true), reason: safeReason },
    stretch: { tag: stretchTag, dish: suggestDish(stretchTag, false), reason: stretchReason },
  };
}

function tagExposure(eats) {
  const m = {};
  for (const e of eats) {
    for (const tg of e.tags || []) {
      m[tg] = (m[tg] || 0) + 1;
    }
  }
  return m;
}

function suggestDish(tag, safe) {
  const map = {
    spicy: safe ? "微辣版番茄锅底涮蔬菜" : "椒麻拌面（可先试一口）",
    umami: safe ? "菌菇豆腐汤" : "味噌烤茄子",
    sweet: safe ? "红豆年糕汤（小份）" : "咸甜口糖醋里脊配饭",
    fresh: safe ? "柠檬草拌青木瓜丝" : "薄荷酸奶黄瓜沙拉",
    fried: safe ? "空气炸锅版少油鸡块" : "脆皮豆腐蘸泰式酸辣酱",
    rich: safe ? "小份奶油蘑菇意面" : "沙茶牛腩煲（分享装）",
    herbal: safe ? "香菜末拌皮蛋（可去香菜）" : "九层塔炒蛤蜊",
    dairy: safe ? "希腊酸奶配莓果" : "蓝纹奶酪配饼干（极小份试味）",
    light: safe ? "清蒸鱼配姜丝" : "越式生春卷蘸鱼露",
    peanut: safe ? "无花生版凉拌鸡丝" : "沙茶牛肉（先确认酱料）",
    shellfish: safe ? "蔬菜海鲜粥（去壳）" : "蒜蓉蒸虾（半份）",
    gluten: safe ? "米饭套餐替代面食" : "手工饺子双拼（小份）",
  };
  return map[tag] || "附近轻食拼盘";
}

/**
 * Fake personas for social matching demo.
 */
export const FAKE_PERSONAS = [
  {
    id: "p1",
    name: "Lin · 背包客",
    emoji: "🎒",
    tags: ["spicy", "umami", "fried"],
    goal: "explore",
    bio: "喜欢用辣打开一座城市。",
  },
  {
    id: "p2",
    name: "Sam · 无麸质",
    emoji: "🌾",
    tags: ["fresh", "light", "sweet"],
    goal: "health",
    bio: "关注配料表，也爱甜品。",
  },
  {
    id: "p3",
    name: "Mira · 社交饭局",
    emoji: "🥂",
    tags: ["rich", "umami", "dairy"],
    goal: "social",
    bio: "爱分享大盘菜与故事。",
  },
  {
    id: "p4",
    name: "Noa · 舒适区",
    emoji: "🍚",
    tags: ["light", "fresh", "gluten"],
    goal: "comfort",
    bio: "米饭+清炒就安心。",
  },
];

export function pickMatches(state, goal) {
  const likes = state.profile.tagLikes || {};
  const topUserTags = Object.entries(likes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k]) => k);

  const scored = FAKE_PERSONAS.map((p) => {
    const overlap = p.tags.filter((t) => topUserTags.includes(t));
    const complement = p.tags.filter((t) => !topUserTags.includes(t));
    let score = overlap.length * 3 + (p.goal === goal ? 2 : 0);
    return { p, overlap, complement, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const picks = scored.slice(0, 2).map(({ p, overlap, complement }) => {
    const common = overlap.map((t) => TAG_LABELS[t] || t).join("、") || "口味画像尚在积累";
    const comp = complement.map((t) => TAG_LABELS[t] || t).join("、") || "温和补充";
    const starter =
      goal === "explore"
        ? "你最近一次“冒险点菜”是什么？如果重来会改哪一步？"
        : goal === "health"
          ? "你本周最满意的一顿“轻负担餐”是哪道菜？"
          : goal === "social"
            ? "你愿意为一道菜排队多久？为什么？"
            : "有没有一道菜让你想起家？愿意聊聊吗？";
    const dish = suggestDish(p.tags[0], false);
    return {
      ...p,
      matchReason: `共同点：${common}。互补：可以尝试「${comp}」。`,
      starter,
      challengeDish: dish,
    };
  });
  return picks;
}

/** ISO week key e.g. 2026-W14 */
export function weekKey(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function buildJournalCard(state) {
  const wk = weekKey();
  const since = new Date();
  since.setDate(since.getDate() - 7);
  const recent = state.eats.filter((e) => new Date(e.date) >= since);
  const tagSet = new Set();
  for (const e of recent) (e.tags || []).forEach((t) => tagSet.add(t));
  const newTags = [...tagSet].slice(0, 8);
  const surprise = recent.sort((a, b) => b.rating - a.rating)[0];
  const diversity = tagSet.size;
  return {
    weekKey: wk,
    newTags,
    surpriseLine: surprise
      ? `本周最惊喜：「${surprise.dish}」（${surprise.rating}/5）`
      : "本周还没有记录，去菜单透镜或口味地图补一条吧。",
    nextChallenge: pickGrowth(state).stretch.dish,
    diversity,
  };
}
