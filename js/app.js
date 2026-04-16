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

const pageTitles = {
  "/home": "Your Taste Profile",
  "/menu": "Chat · Menu Lens",
  "/taste": "Personal Taste",
  "/growth": "For You",
  "/journal": "Reflective Journal",
  "/match": "Meaning Match",
};

function parseHash() {
  const h = (location.hash || "#/home").replace(/^#/, "") || "/home";
  const path = h.split("?")[0];
  return path.startsWith("/") ? path : `/${path}`;
}

function setActiveNav(path) {
  document.querySelectorAll(".bottom-nav a[data-route]").forEach((a) => {
    const p = new URL(a.href).hash.replace(/^#/, "") || "/home";
    const normalized = p.startsWith("/") ? p : `/${p}`;
    a.classList.toggle("active", normalized === path);
  });
}

function setPageTitle(path) {
  const el = document.getElementById("page-title");
  if (el) el.textContent = pageTitles[path] || "TasteLens";
}

function render() {
  const path = parseHash();
  setActiveNav(path);
  setPageTitle(path);
  const app = document.getElementById("app");
  const renderer = routes[path] || routes["/home"];
  app.innerHTML = "";
  renderer(app);
}

window.addEventListener("hashchange", render);
document.getElementById("btn-reset")?.addEventListener("click", () => {
  if (confirm("Reset all local Food Learning Companion data?")) {
    clearAll();
    toast("Data reset successfully");
    render();
  }
});

// Dev convenience: expose for debugging
window.FLC = { loadState, saveState, clearAll };

render();
