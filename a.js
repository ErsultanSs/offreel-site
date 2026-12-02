// Cookieless visit counting (see api/hit.mjs): the page, where it came from, screen and language; which sections
// were reached, what was clicked (App Store buttons with their placement), plan rules tried; and, when the tab
// closes, how long it was open and how far it was scrolled. Nothing is stored in the browser, except on the
// owner's own devices ("offreel-owner"), which are left out of the numbers.
(() => {
  let owner = false;
  try { owner = !!localStorage.getItem("offreel-owner"); } catch {}
  if (owner) return;
  const q = new URLSearchParams(location.search);
  const tag = q.get("s") || q.get("utm_source") || q.get("ref") || "";
  const send = (o) => { try { navigator.sendBeacon("/api/hit", JSON.stringify({ p: location.pathname, u: tag, r: document.referrer, ...o })); } catch {} };
  send({ t: "pv", cp: q.get("utm_campaign") || "", l: navigator.language, tp: navigator.maxTouchPoints || 0 });

  const at = (el) => el.closest(".nav") ? "nav" : el.closest(".hero") ? "hero" : el.closest(".film") ? "film" : el.closest(".final") ? "final" : el.closest("footer") ? "footer" : "other";
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a, button"); if (!a) return;
    if (a.hasAttribute("data-appstore")) send({ t: "cl", w: "appstore", at: at(a) });
    else if (a.matches(".links a")) send({ t: "cl", w: "nav " + (a.getAttribute("href") || "").replace("#", "") });
    else if (a.matches(".qa button") && a.getAttribute("aria-expanded") === "false") send({ t: "cl", w: "faq " + a.textContent.trim().slice(0, 30) });
    else if (a.id === "sound") send({ t: "cl", w: "film sound" });
    else if (a.closest("footer") && a.tagName === "A") send({ t: "cl", w: "footer " + a.textContent.trim() });
  }, true);

  let planSent = 0;
  document.addEventListener("change", (e) => {
    const id = e.target.id;
    if (["bed", "focus", "limit", "hours"].includes(id) && planSent++ < 8) send({ t: "pl", r: id, v: e.target.value });
  });

  const seen = {};
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return;
    const s = en.target.dataset.sec; if (seen[s]) return; seen[s] = 1; send({ t: "sec", s });
  }), { threshold: 0.3 });
  [["#statement", "1 statement"], ["#how .pin", "2 story"], ["#plan", "3 plan"], ["#film", "4 film"], [".works", "5 apps"], ["#faq", "6 faq"], [".final", "7 final"]]
    .forEach(([sel, name]) => { const el = document.querySelector(sel); if (el) { el.dataset.sec = name; io.observe(el); } });

  let deepest = 0, done = false;
  const t0 = performance.now();
  const measure = () => { const h = document.documentElement; deepest = Math.max(deepest, Math.round(100 * (scrollY + innerHeight) / h.scrollHeight)); };
  addEventListener("scroll", measure, { passive: true }); measure();
  const leave = () => { if (done) return; done = true; send({ t: "en", sec: Math.round((performance.now() - t0) / 1000), sc: deepest }); };
  addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") leave(); });
})();
