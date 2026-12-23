// =====================================================================
//  tilt.js — inclinação 3D nos cartões (.tilt): com o mouse, o cartão
//  acompanha o ponteiro; no toque, ele se inclina na direção do dedo
//  e volta ao normal ao soltar. Funciona também em cartões criados depois.
// =====================================================================

const MAX_DEG = 8;
const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let current = null;
let raf = 0;
let resetTimer = 0;

function apply(el, clientX, clientY) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const x = (clientX - r.left) / r.width;
  const y = (clientY - r.top) / r.height;
  // cartões grandes inclinam menos (senão parecem "tombar")
  const max = MAX_DEG * Math.min(1, Math.max(0.35, 420 / r.width));
  el.style.setProperty("--ry", ((x - 0.5) * 2 * max).toFixed(2) + "deg");
  el.style.setProperty("--rx", ((0.5 - y) * 2 * max).toFixed(2) + "deg");
  el.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
  el.style.setProperty("--my", (y * 100).toFixed(1) + "%");
  el.classList.add("is-tilting");
}
function release(el) {
  if (!el) return;
  el.style.setProperty("--rx", "0deg");
  el.style.setProperty("--ry", "0deg");
  el.classList.remove("is-tilting");
}
function findTilt(target) {
  const el = target?.closest?.(".tilt");
  return el && !el.classList.contains("no-tilt") ? el : null;
}

export function initTilt() {
  if (reduce || window.__tiltReady) return;
  window.__tiltReady = true;

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" && e.buttons === 0) return;
    const el = findTilt(e.target);
    if (current && current !== el) { release(current); current = null; }
    if (!el) return;
    current = el;
    clearTimeout(resetTimer);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => apply(el, e.clientX, e.clientY));
  }, { passive: true });

  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    const el = findTilt(e.target);
    if (!el) return;
    current = el;
    clearTimeout(resetTimer);
    apply(el, e.clientX, e.clientY);
  }, { passive: true });

  const end = (e) => {
    if (!current) return;
    const el = current;
    if (e.pointerType === "touch") { resetTimer = setTimeout(() => { release(el); if (current === el) current = null; }, 420); }
  };
  document.addEventListener("pointerup", end, { passive: true });
  document.addEventListener("pointercancel", end, { passive: true });
  document.addEventListener("pointerleave", () => { release(current); current = null; });
  document.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch" || !current) return;
    if (!e.relatedTarget || !current.contains(e.relatedTarget)) { release(current); current = null; }
  }, { passive: true });
}
initTilt();
