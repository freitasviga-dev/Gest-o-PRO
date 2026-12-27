// =====================================================================
//  ui.js — peças de interface reutilizadas em todas as páginas:
//  avisos (toast), confirmações, janelas, campos de dinheiro,
//  modo privacidade, tema, PIN e confete.
// =====================================================================

import { icon } from "./icons.js";
import { escapeHtml, formatBRL, formatNumber, parseMoney, sha256Hex, uid } from "./utils.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
export function haptic(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } }

// ---------- preferências neste aparelho ----------
export const prefs = {
  get(key, fallback = null) { try { const v = localStorage.getItem("gf." + key); return v == null ? fallback : v; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem("gf." + key, value); } catch { /* modo privado */ } },
  del(key) { try { localStorage.removeItem("gf." + key); } catch { /* ok */ } },
};
export const ACCENTS = [
  { id: "ouro", label: "Ouro", color: "#cda45e" },
  { id: "esmeralda", label: "Esmeralda", color: "#3fb68b" },
  { id: "safira", label: "Safira", color: "#5b8def" },
  { id: "rubi", label: "Rubi", color: "#d1566a" },
];
export function applyAccent(id = prefs.get("accent", "ouro")) {
  document.documentElement.dataset.accent = ACCENTS.some((a) => a.id === id) ? id : "ouro";
  const color = { ouro: "#0b0a09", esmeralda: "#07100d", safira: "#080b12", rubi: "#100809" }[document.documentElement.dataset.accent];
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color || "#0b0a09");
}
export function applyPrivacy() { document.body.classList.toggle("privacy", prefs.get("privacy") === "1"); }
export function togglePrivacy() {
  prefs.set("privacy", prefs.get("privacy") === "1" ? "0" : "1");
  applyPrivacy();
  const on = prefs.get("privacy") === "1";
  document.querySelectorAll("[data-privacy-btn]").forEach((b) => {
    b.classList.toggle("on", on);
    const withLabel = b.hasAttribute("data-label");
    b.innerHTML = icon(on ? "eyeOff" : "eye", { size: withLabel ? 18 : 20 }) + (withLabel ? ` ${on ? "Mostrar valores" : "Esconder valores"}` : "");
  });
  return on;
}
applyAccent();

// tamanho do texto (acessibilidade): 100% / 112% / 125%
export const TEXT_SIZES = [{ id: "normal", label: "Normal", scale: 1 }, { id: "grande", label: "Grande", scale: 1.12 }, { id: "enorme", label: "Bem grande", scale: 1.25 }];
export function applyTextSize(id = prefs.get("textsize", "normal")) {
  const t = TEXT_SIZES.find((x) => x.id === id) || TEXT_SIZES[0];
  document.documentElement.style.setProperty("--ts", String(t.scale));
}
applyTextSize();

// ---------- avisos ----------
let toastBox;
export function toast(message, { type = "info", action = null, duration = 3800 } = {}) {
  if (!toastBox) { toastBox = h('<div class="toasts" aria-live="polite"></div>'); document.body.appendChild(toastBox); }
  const ic = type === "ok" ? "check" : type === "err" ? "warning" : "info";
  const el = h(`<div class="toast ${type}" role="status">${icon(ic, { size: 20 })}<span class="grow">${escapeHtml(message)}</span>${action ? `<button class="t-act" type="button">${escapeHtml(action.label)}</button>` : ""}</div>`);
  toastBox.appendChild(el);
  let closed = false;
  const dismiss = () => { if (closed) return; closed = true; el.classList.add("out"); setTimeout(() => el.remove(), 320); };
  if (action) el.querySelector(".t-act").addEventListener("click", () => { dismiss(); action.onClick?.(); });
  if (duration > 0) setTimeout(dismiss, action ? Math.max(duration, 6000) : duration);
  return dismiss;
}
export const toastOk = (m, o = {}) => toast(m, { type: "ok", ...o });
export const toastErr = (m, o = {}) => toast(m, { type: "err", duration: 6000, ...o });

/** Traduz erros do Firebase para uma frase que a pessoa entende. */
export function friendlyError(err) {
  const code = String(err?.code || "").replace("firestore/", "");
  if (code === "permission-denied") return "O banco recusou o acesso. Publique as regras do Firestore (arquivo firestore.rules) no console do Firebase.";
  if (code === "unavailable" || code === "auth/network-request-failed") return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (code === "failed-precondition") return "Essa consulta precisa de um índice no Firestore. Me avise para ajustar.";
  if (code === "not-found") return "Item não encontrado — talvez já tenha sido apagado.";
  if (code === "unauthenticated") return "Sua sessão expirou. Entre novamente.";
  if (code === "resource-exhausted") return "Limite gratuito do dia atingido no Firebase. Tente amanhã.";
  return "Algo deu errado. Tente de novo.";
}

// ---------- janelas ----------
let lockedScroll = 0;
const lockScroll = (on) => { lockedScroll += on ? 1 : -1; document.documentElement.style.overflow = lockedScroll > 0 ? "hidden" : ""; };

export function openSheet({ title = "", html = "", wide = false, className = "", onClose = null, dismissible = true } = {}) {
  const el = h(`<div class="backdrop" role="dialog" aria-modal="true"><div class="sheet ${wide ? "wide" : ""} ${className}">
    <div class="sheet-handle"></div>
    ${title ? `<div class="sheet-head"><h2>${escapeHtml(title)}</h2>${dismissible ? `<button class="icon-btn sm" type="button" data-close aria-label="Fechar">${icon("x", { size: 18 })}</button>` : ""}</div>` : ""}
    <div class="sheet-body">${html}</div></div></div>`);
  document.body.appendChild(el);
  lockScroll(true);
  requestAnimationFrame(() => el.classList.add("open"));
  let closed = false;
  const api = {
    el, body: el.querySelector(".sheet-body"), sheet: el.querySelector(".sheet"),
    close(result) {
      if (closed) return; closed = true;
      el.classList.remove("open");
      document.removeEventListener("keydown", onKey);
      setTimeout(() => { el.remove(); lockScroll(false); onClose?.(result); }, 280);
    },
  };
  const onKey = (e) => { if (e.key === "Escape" && dismissible) api.close(); };
  document.addEventListener("keydown", onKey);
  if (dismissible) {
    el.addEventListener("pointerdown", (e) => { if (e.target === el) api.close(); });
    el.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => api.close()));
  }
  return api;
}

/** Pergunta "tem certeza?" — devolve uma Promise<boolean>. */
export function confirmDialog({ title = "Tem certeza?", text = "", confirmLabel = "Confirmar", cancelLabel = "Cancelar", danger = true, iconName = "trash" } = {}) {
  return new Promise((resolve) => {
    const s = openSheet({
      className: "confirm", dismissible: true, onClose: (r) => resolve(r === true),
      html: `<div class="ico ${danger ? "" : "gold"}">${icon(iconName, { size: 26 })}</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p>
        <div class="row nowrap"><button class="btn btn-secondary" data-no type="button">${escapeHtml(cancelLabel)}</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-yes type="button">${escapeHtml(confirmLabel)}</button></div>`,
    });
    s.el.querySelector("[data-no]").addEventListener("click", () => s.close(false));
    s.el.querySelector("[data-yes]").addEventListener("click", () => s.close(true));
    s.el.querySelector("[data-yes]").focus();
  });
}

// ---------- números e animações ----------
export function countUp(el, to, { format = formatBRL, duration = 900 } = {}) {
  if (!el) return;
  const target = Number(to) || 0;
  const from = Number(el.dataset.v ?? 0);
  el.dataset.v = String(target);
  if (reduceMotion() || from === target || duration <= 0) { el.textContent = format(target); return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min((t - t0) / duration, 1);
    const e = 1 - Math.pow(1 - p, 4);
    el.textContent = format(from + (target - from) * e);
    if (p < 1) requestAnimationFrame(step); else el.textContent = format(target);
  };
  requestAnimationFrame(step);
}
/** Dispara as animações de gráficos/barras que estão dentro de `root`. */
export function animateIn(root = document) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll(".chart-wrap, .chart").forEach((e) => e.classList.add("in"));
    root.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.width = Math.max(0, Math.min(100, Number(e.dataset.w) || 0)) + "%"; });
  }));
}
export function staggerIn(container) {
  [...container.children].forEach((c, i) => c.style.setProperty("--n", i));
  container.classList.add("reveal");
}

// ---------- campos de dinheiro ----------
/** Deixa o campo [data-money] amigável: aceita "10,50", formata ao sair e avisa se estiver inválido. */
export function initMoneyInputs(root = document) {
  root.querySelectorAll("input[data-money]:not([data-ready])").forEach((inp) => {
    inp.dataset.ready = "1";
    inp.setAttribute("inputmode", "decimal");
    inp.setAttribute("autocomplete", "off");
    if (!inp.placeholder) inp.placeholder = "0,00";
    inp.addEventListener("input", () => inp.classList.remove("invalid"));
    inp.addEventListener("blur", () => {
      if (!inp.value.trim()) return;
      const n = parseMoney(inp.value);
      if (Number.isFinite(n)) inp.value = formatNumber(n); else inp.classList.add("invalid");
    });
  });
}
export const moneyValue = (inp) => parseMoney(inp?.value);
export function setMoney(inp, n) { if (inp) inp.value = n == null || n === "" ? "" : formatNumber(n); }
/** Valida um campo de dinheiro obrigatório; devolve o número ou null (e marca o campo). */
export function requireMoney(inp, { allowZero = false } = {}) {
  const n = parseMoney(inp?.value);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) { inp?.classList.add("invalid"); inp?.focus(); return null; }
  return n;
}
export function moneyField({ id, label, value = "", optional = false, hint = "" }) {
  return `<div class="field"><label class="label" for="${id}">${escapeHtml(label)}${optional ? ' <span class="opt">(opcional)</span>' : ""}</label><div class="money-input"><input id="${id}" data-money value="${value === "" ? "" : formatNumber(value)}" /></div>${hint ? `<span class="hint">${escapeHtml(hint)}</span>` : ""}</div>`;
}

// ---------- PIN (bloqueio local do aparelho) ----------
export const pin = {
  isSet: () => !!prefs.get("pin"),
  async set(code) { const salt = uid(); prefs.set("pin", JSON.stringify({ salt, hash: await sha256Hex(salt + code) })); },
  async check(code) { try { const { salt, hash } = JSON.parse(prefs.get("pin")); return (await sha256Hex(salt + code)) === hash; } catch { return false; } },
  clear() { prefs.del("pin"); sessionStorage.removeItem("gf.unlocked"); },
  unlocked: () => sessionStorage.getItem("gf.unlocked") === "1",
  markUnlocked() { sessionStorage.setItem("gf.unlocked", "1"); },
  lock() { sessionStorage.removeItem("gf.unlocked"); },
};

/** Tela de PIN. Resolve quando o PIN correto for digitado. */
export function showLockScreen({ name = "", onForgot = null } = {}) {
  return new Promise((resolve) => {
    const el = h(`<div class="lock" role="dialog" aria-modal="true">
      <div class="brand-coin" style="width:64px;height:64px;font-size:1.4rem">R$</div>
      <h2>${name ? `Olá, ${escapeHtml(name)}` : "Gestão PRO"}</h2><p class="muted small" id="lock-msg">Digite seu PIN para abrir</p>
      <div class="pin-dots" id="pin-dots"><i></i><i></i><i></i><i></i></div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" type="button" data-k="${n}">${n}</button>`).join("")}<button class="key alt" type="button" data-k="forgot" aria-label="Esqueci">?</button><button class="key" type="button" data-k="0">0</button><button class="key alt" type="button" data-k="del" aria-label="Apagar">${icon("chevronLeft", { size: 22 })}</button></div>
      <button class="btn btn-ghost btn-sm" type="button" id="lock-out">Sair da conta</button></div>`);
    document.body.appendChild(el);
    lockScroll(true);
    let code = "";
    const dots = el.querySelectorAll("#pin-dots i");
    const paint = () => dots.forEach((d, i) => d.classList.toggle("on", i < code.length));
    const done = () => { document.removeEventListener("keydown", onKey); lockScroll(false); el.remove(); pin.markUnlocked(); resolve(); };
    const press = async (k) => {
      haptic(8);
      if (k === "del") code = code.slice(0, -1);
      else if (k === "forgot") { toast("Esqueceu o PIN? Toque em “Sair da conta” e entre de novo com e-mail e senha — o PIN é removido.", { duration: 6000 }); return; }
      else if (code.length < 4) code += k;
      paint();
      if (code.length === 4) {
        if (await pin.check(code)) done();
        else {
          const box = el.querySelector("#pin-dots"); box.classList.add("shake"); haptic(60);
          el.querySelector("#lock-msg").textContent = "PIN incorreto, tente de novo";
          setTimeout(() => { box.classList.remove("shake"); code = ""; paint(); }, 450);
        }
      }
    };
    const onKey = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("del"); };
    document.addEventListener("keydown", onKey);
    el.querySelectorAll(".key").forEach((b) => b.addEventListener("click", () => press(b.dataset.k)));
    el.querySelector("#lock-out").addEventListener("click", () => { document.removeEventListener("keydown", onKey); onForgot?.(); });
  });
}

// ---------- confete ----------
export function celebrate() {
  if (reduceMotion()) return;
  const colors = ["#efcf93", "#cda45e", "#5ccb9a", "#6aa6de", "#ef6b5b", "#fff3d4", "#b78ddb"];
  const box = h('<div class="confetti" aria-hidden="true"></div>');
  for (let i = 0; i < 60; i++) {
    const p = document.createElement("i");
    p.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};--dx:${(Math.random() - 0.5) * 240}px;--rot:${360 + Math.random() * 720}deg;--dur:${2.2 + Math.random() * 1.6}s;--delay:${Math.random() * 0.5}s;height:${9 + Math.random() * 9}px`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  haptic([30, 40, 30]);
  setTimeout(() => box.remove(), 4800);
}

export const SKELETON = (n = 3, h = 64) => Array.from({ length: n }, () => `<div class="skel" style="height:${h}px;margin-bottom:10px"></div>`).join("");
