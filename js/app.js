import { loadState, saveState, clearAll } from "./storage.js";
import { renderHome } from "./pages/home.js";
import { renderMenuLens } from "./pages/menuLens.js";
import { renderTasteMap } from "./pages/tasteMap.js";
import { renderGrowth } from "./pages/growthPicks.js";
import { renderJournal } from "./pages/journal.js";
import { renderMatch } from "./pages/match.js";
import { toast } from "./toast.js";

const routes = {
  "/home": renderHome,
  "/menu": renderMenuLens,
  "/taste": renderTasteMap,
  "/growth": renderGrowth,
  "/journal": renderJournal,
  "/match": renderMatch,
};

function parseHash() {
  const h = (location.hash || "#/home").replace(/^#/, "") || "/home";
  const path = h.split("?")[0];
  return path.startsWith("/") ? path : `/${path}`;
}

function setActiveNav(path) {
  document.querySelectorAll(".nav-tabs a[data-route]").forEach((a) => {
    const p = new URL(a.href).hash.replace(/^#/, "") || "/home";
    const normalized = p.startsWith("/") ? p : `/${p}`;
    a.classList.toggle("active", normalized === path);
  });
}

function render() {
  const path = parseHash();
  setActiveNav(path);
  const app = document.getElementById("app");
  const renderer = routes[path] || routes["/home"];
  app.innerHTML = "";
  renderer(app);
}

window.addEventListener("hashchange", render);
document.getElementById("btn-reset")?.addEventListener("click", () => {
  if (confirm("确定清除本机全部 Food Learning Companion 数据？")) {
    clearAll();
    toast("已重置本地数据");
    render();
  }
});

// Dev convenience: expose for debugging
window.FLC = { loadState, saveState, clearAll };

render();
