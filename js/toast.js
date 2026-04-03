/** Tiny toast — separated from app.js to avoid circular imports with pages. */
export function toast(msg) {
  let el = document.getElementById("flc-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "flc-toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2400);
}
