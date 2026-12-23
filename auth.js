// =====================================================================
//  auth.js — login, criar conta, recuperar senha e a cena 3D da entrada.
// =====================================================================

import { auth } from "./firebase-config.js";
import {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, sendEmailVerification,
  sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence, GoogleAuthProvider, signInWithPopup,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { APP } from "./app-config.js";
import { icon } from "./icons.js";
import { initMoneyInputs, moneyValue, prefs, haptic } from "./ui.js";
import { ensureProfile, saveProfile } from "./data.js";
import { todayISO } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
// erros "normais" (senha errada, e-mail repetido…) não precisam sujar o console; só os inesperados
const EXPECTED_AUTH = /^auth\/(invalid-credential|wrong-password|user-not-found|invalid-email|too-many-requests|email-already-in-use|weak-password|network-request-failed|popup-closed-by-user|cancelled-popup-request|user-disabled|operation-not-allowed|missing-password)$/;
const logUnexpected = (err) => { if (!EXPECTED_AUTH.test(String(err?.code || ""))) console.error(err); };

const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- ícones (o HTML marca onde com data-icon) ----------
$$("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon, { size: Number(el.dataset.size) || 20 }); });
$$("[data-eye]").forEach((b) => { b.innerHTML = icon("eye", { size: 20 }); });
initMoneyInputs();
if (APP.features.google) $$(".google-area").forEach((e) => e.classList.remove("hidden"));

// ---------- cena 3D: moeda + parallax ----------
(function scene3d() {
  const coin = $("#coin"), scene = $("#scene");
  if (!coin || !scene) return;
  const N = 18, pitch = 1.7, half = ((N - 1) * pitch) / 2;
  coin.style.setProperty("--zf", `${half + 0.4}px`);
  let html = "";
  for (let i = 0; i < N; i++) html += `<i class="slice" style="--z:${(i * pitch - half).toFixed(2)}px;--t:${(i / (N - 1)).toFixed(2)}"></i>`;
  html += '<div class="face front"><b>R$</b><small>PRO</small></div><div class="face back"><b>$</b><small>GESTÃO</small></div>';
  coin.innerHTML = html;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]still\b/.test(location.search);
  let tx = 0, ty = 0, cx = 0, cy = 0, spin = -28, boost = 0, last = performance.now();
  const apply = () => {
    coin.style.transform = `rotateX(${(-13 - cy * 12).toFixed(2)}deg) rotateY(${(spin + cx * 26).toFixed(2)}deg)`;
    scene.style.setProperty("--px", cx.toFixed(3));
    scene.style.setProperty("--py", cy.toFixed(3));
  };
  window.addEventListener("pointermove", (e) => {
    tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2));
    ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight - 0.5) * 2));
  }, { passive: true });
  document.addEventListener("pointerleave", () => { tx = ty = 0; });
  window.__spinCoin = () => { boost = 0.55; scene.classList.add("fast"); setTimeout(() => scene.classList.remove("fast"), 1200); };
  scene.addEventListener("click", () => window.__spinCoin());
  if (still) { apply(); return; }
  const frame = (t) => {
    const dt = Math.min(64, t - last); last = t;
    cx += (tx - cx) * 0.07; cy += (ty - cy) * 0.07;
    spin += (0.02 + boost) * dt;
    boost *= 0.955;
    apply();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();

// ---------- erros em português ----------
export function authError(err) {
  const c = err?.code || "";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-login-credentials"].includes(c)) return "E-mail ou senha incorretos. Confira e tente de novo.";
  if (c === "auth/email-already-in-use") return "Esse e-mail já tem conta. Toque em “Entrar”.";
  if (c === "auth/weak-password") return "Senha fraca demais. Use pelo menos 6 caracteres.";
  if (c === "auth/invalid-email") return "E-mail inválido. Confira se digitou certo.";
  if (c === "auth/too-many-requests") return "Muitas tentativas seguidas. Espere alguns minutos ou use “Esqueci a senha”.";
  if (c === "auth/network-request-failed") return "Sem conexão com a internet. Confira o sinal e tente de novo.";
  if (c === "auth/operation-not-allowed") return "Esse jeito de entrar ainda não foi ativado no Firebase (Authentication → Método de login).";
  if (c === "auth/unauthorized-domain") return "Este endereço do site não está autorizado no Firebase (Authentication → Configurações → Domínios autorizados).";
  if (c === "auth/popup-blocked") return "O navegador bloqueou a janela do Google. Permita pop-ups e tente de novo.";
  if (c === "auth/user-disabled") return "Essa conta foi desativada.";
  if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "";
  if (c === "permission-denied" || c === "firestore/permission-denied") return "Conta criada, mas o banco recusou salvar seu perfil. Publique as regras do Firestore (veja o README).";
  return "Não consegui concluir agora. Tente de novo em instantes.";
}

// ---------- abas ----------
let tab = "in";
let busy = false;
const panels = { in: $("#panel-in"), up: $("#panel-up"), reset: $("#panel-reset") };
function show(which, { focus = true } = {}) {
  tab = which;
  const isTab = which === "in" || which === "up";
  $("#tabs").classList.toggle("hidden", !isTab);
  if (isTab) { $("#tabs").dataset.tab = which; $$("#tabs button").forEach((b) => { const on = b.dataset.tab === which; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); }); }
  for (const [k, el] of Object.entries(panels)) { const on = k === which; el.classList.toggle("hidden", !on); if (on) { el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; } }
  ["in-msg", "up-msg", "rs-msg"].forEach((id) => setMsg(id, ""));
  if (focus && matchMedia("(pointer: fine)").matches) setTimeout(() => $({ in: "#in-email", up: "#up-name", reset: "#rs-email" }[which])?.focus(), 60);
}
function setMsg(id, text, kind = "err") { const el = $("#" + id); el.textContent = text; el.className = `form-msg ${text ? kind : ""}`; }
$$("#tabs button").forEach((b) => b.addEventListener("click", () => { if (!busy) show(b.dataset.tab); }));
$("#to-reset").addEventListener("click", () => { $("#rs-email").value = $("#in-email").value; show("reset"); });
$("#rs-back").addEventListener("click", () => show("in"));
const wanted = new URLSearchParams(location.search).get("aba");
if (wanted === "cadastro") show("up", { focus: false });

// último e-mail usado
const lastEmail = prefs.get("lastEmail");
if (lastEmail) $("#in-email").value = lastEmail;

// ---------- olho da senha, Caps Lock, força ----------
$$("[data-eye]").forEach((b) => b.addEventListener("click", () => {
  const input = $("#" + b.dataset.eye);
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  b.innerHTML = icon(show ? "eyeOff" : "eye", { size: 20 });
  b.setAttribute("aria-label", show ? "Esconder senha" : "Mostrar senha");
  input.focus();
}));
for (const id of ["in-pass"]) {
  const inp = $("#" + id);
  const check = (e) => $("#in-caps").classList.toggle("on", !!e.getModifierState?.("CapsLock"));
  inp.addEventListener("keydown", check); inp.addEventListener("keyup", check); inp.addEventListener("blur", () => $("#in-caps").classList.remove("on"));
}
const WEAK = ["123456", "1234567", "12345678", "123456789", "senha", "senha123", "password", "qwerty", "abc123", "111111", "000000", "minhasenha"];
export function passwordScore(p) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 6) s++;
  if (p.length >= 9) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s += 0.5; else if (/[a-zA-Z]/.test(p) && /\d/.test(p)) s += 0.5;
  if (/\d/.test(p) && /[a-zA-Z]/.test(p)) s += 0.5;
  if (/[^a-zA-Z0-9]/.test(p) && p.length >= 8) s += 1;
  if (WEAK.includes(p.toLowerCase()) || /^(.)\1+$/.test(p)) s = Math.min(s, 1);
  return Math.max(1, Math.min(4, Math.floor(s)));
}
$("#up-pass").addEventListener("input", (e) => {
  const v = e.target.value; const s = v ? passwordScore(v) : 0;
  $("#meter").dataset.s = String(s);
  $("#meter-label").textContent = !v ? "" : ["", "Fraca — misture letras e números", "Razoável — dá pra melhorar", "Boa senha", "Senha forte 💪"][s];
});

// ---------- fluxo de entrada ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normEmail = (s) => String(s || "").trim().toLowerCase();
function setBusy(btn, on, label) {
  busy = on; btn.disabled = on;
  if (on) { btn.dataset.label = btn.innerHTML; btn.innerHTML = `<span class="spinner"></span> ${label}`; } else if (btn.dataset.label) { btn.innerHTML = btn.dataset.label; }
}
function fail(msgId, text, fieldId) {
  setMsg(msgId, text);
  const f = fieldId && $("#" + fieldId);
  if (f) { f.classList.add("invalid"); f.focus(); f.addEventListener("input", () => f.classList.remove("invalid"), { once: true }); }
  haptic(40);
  const card = $("#auth-card"); card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
}
function goDashboard() {
  window.__spinCoin?.();
  $("#auth-card").style.transition = "opacity .5s, transform .6s";
  setTimeout(() => { location.replace("dashboard.html"); }, 650);
}
async function applyPersistence(remember) {
  try { await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence); } catch { /* segue com o padrão */ }
}

$("#form-in").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const email = normEmail($("#in-email").value), pass = $("#in-pass").value;
  if (!EMAIL_RE.test(email)) return fail("in-msg", "Digite um e-mail válido.", "in-email");
  if (!pass) return fail("in-msg", "Digite sua senha.", "in-pass");
  setMsg("in-msg", "");
  const btn = $("#in-submit");
  setBusy(btn, true, "Entrando…");
  try {
    await applyPersistence($("#in-remember").checked);
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    prefs.set("lastEmail", email);
    ensureProfile(cred.user.uid, cred.user.displayName || "").catch(() => {});
    setMsg("in-msg", "Tudo certo! Abrindo seu painel…", "ok");
    goDashboard();
  } catch (err) {
    logUnexpected(err);
    setBusy(btn, false);
    fail("in-msg", authError(err));
  }
});

$("#form-up").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const name = $("#up-name").value.trim().replace(/\s+/g, " "), email = normEmail($("#up-email").value), pass = $("#up-pass").value;
  if (name.length < 2) return fail("up-msg", "Como podemos te chamar? Digite seu nome.", "up-name");
  if (!EMAIL_RE.test(email)) return fail("up-msg", "Digite um e-mail válido.", "up-email");
  if (pass.length < 6) return fail("up-msg", "A senha precisa ter pelo menos 6 caracteres.", "up-pass");
  const incomeRaw = $("#up-income").value.trim(), goalRaw = $("#up-goal").value.trim();
  const income = incomeRaw ? moneyValue($("#up-income")) : 0, goal = goalRaw ? moneyValue($("#up-goal")) : 0;
  if (!Number.isFinite(income) || income < 0) { $("#more-opts").open = true; return fail("up-msg", "A renda mensal está com um valor inválido.", "up-income"); }
  if (!Number.isFinite(goal) || goal < 0) { $("#more-opts").open = true; return fail("up-msg", "O valor que quer guardar está inválido.", "up-goal"); }
  setMsg("up-msg", "");
  const btn = $("#up-submit");
  setBusy(btn, true, "Criando conta…");
  try {
    await applyPersistence(true);
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    prefs.set("lastEmail", email);
    try { await updateProfile(cred.user, { displayName: name }); } catch { /* nome salvo no perfil de qualquer forma */ }
    try {
      await saveProfile(cred.user.uid, {
        fullName: name, monthlyIncome: income, monthEndGoal: goal, notifDailyEnabled: true, notifDailyTime: "20:00",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo", trackingSince: todayISO(), createdAt: new Date().toISOString(),
      });
    } catch (profileErr) {
      console.error(profileErr);
      setMsg("up-msg", authError(profileErr), "err");
      await new Promise((r) => setTimeout(r, 2600));
    }
    sendEmailVerification(cred.user).catch(() => {});
    setMsg("up-msg", "Conta criada! Abrindo seu painel…", "ok");
    goDashboard();
  } catch (err) {
    logUnexpected(err);
    setBusy(btn, false);
    if (err?.code === "auth/email-already-in-use") { fail("up-msg", authError(err), "up-email"); }
    else fail("up-msg", authError(err), err?.code === "auth/weak-password" ? "up-pass" : err?.code === "auth/invalid-email" ? "up-email" : null);
  }
});

$("#form-reset").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const email = normEmail($("#rs-email").value);
  if (!EMAIL_RE.test(email)) return fail("rs-msg", "Digite o e-mail da sua conta.", "rs-email");
  const btn = $("#rs-submit");
  setBusy(btn, true, "Enviando…");
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    if (err?.code !== "auth/user-not-found") { logUnexpected(err); setBusy(btn, false); return fail("rs-msg", authError(err)); }
  }
  setBusy(btn, false);
  setMsg("rs-msg", "Pronto! Se esse e-mail tiver uma conta, o link chega em instantes. Olhe também a caixa de spam.", "ok");
  btn.textContent = "Enviar de novo";
});

// ---------- Google (só se estiver ligado em app-config.js) ----------
$$("[data-google]").forEach((b) => b.addEventListener("click", async () => {
  if (busy) return;
  const msgId = tab === "up" ? "up-msg" : "in-msg";
  busy = true; b.disabled = true;
  try {
    await applyPersistence(true);
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    await ensureProfile(cred.user.uid, cred.user.displayName || "");
    try { await saveProfile(cred.user.uid, { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); } catch { /* ok */ }
    goDashboard();
  } catch (err) {
    logUnexpected(err);
    busy = false; b.disabled = false;
    const m = authError(err);
    if (m) fail(msgId, m);
  }
}));

// ---------- quem já está logado vai direto pro painel ----------
let resolved = false;
onAuthStateChanged(auth, (user) => {
  if (user && !busy) { location.replace("dashboard.html"); return; }
  if (!resolved) {
    resolved = true;
    if (!user) {
      const splash = $("#splash");
      splash.classList.add("out"); setTimeout(() => splash.remove(), 600);
      if (wanted !== "cadastro" && matchMedia("(pointer: fine)").matches) $(lastEmail ? "#in-pass" : "#in-email")?.focus();
    }
  }
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
