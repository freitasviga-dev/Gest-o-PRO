// =====================================================================
//  nav.js — o "casco" do app: menu lateral, barra inferior, botão +,
//  bloqueio por PIN, aviso de versão nova e proteção de login.
//  Toda página chama:  requireAuth(async (user, ctx) => { ... })
//
//  PARA ADICIONAR UMA PÁGINA NO MENU: acrescente uma linha em NAV abaixo.
// =====================================================================

import "./tilt.js";
import { auth } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { APP } from "./app-config.js";
import { icon } from "./icons.js";
import { applyPrivacy, applyAccent, togglePrivacy, prefs, pin, showLockScreen, openSheet, toast, h, friendlyError } from "./ui.js";
import { escapeHtml, firstName, initials, todayISO } from "./utils.js";
import { companiesForNav, cachedCompanies, ensureProfile, onChanged } from "./data.js";
import { initQuickAdd, openQuickAdd } from "./quickadd.js";

// guarda o convite de instalação do navegador (usado pelo botão "Instalar app" em Configurações)
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__gfInstall = e; window.dispatchEvent(new Event("gf:install-ready")); });
window.addEventListener("appinstalled", () => { window.__gfInstall = null; window.dispatchEvent(new Event("gf:installed")); });

export const NAV = [
  { group: "Visão geral", items: [
    { href: "dashboard.html", label: "Painel", icon: "home" },
    { href: "extrato.html", label: "Extrato", icon: "list" },
    { href: "agenda.html", label: "Agenda", icon: "calendar" },
  ] },
  { group: "Planejamento", items: [
    { href: "despesas-fixas.html", label: "Despesas fixas", icon: "repeat" },
    { href: "dividas.html", label: "Dívidas", icon: "scale" },
    { href: "cartoes.html", label: "Cartões", icon: "card" },
    { href: "reserva.html", label: "Reserva e metas", icon: "shield" },
  ] },
  { group: "Negócios", items: [{ href: "empresas.html", label: "Empresas", icon: "building", companies: true }] },
  { group: "Inteligência", items: [
    { href: "assistente.html", label: "Conselheiro", icon: "sparkles" },
    { href: "relatorios.html", label: "Relatórios", icon: "pie" },
  ] },
  { group: "Conta", items: [{ href: "configuracoes.html", label: "Configurações", icon: "settings" }] },
];

const SHELL_KEY = "gf.shell"; // lembra quem está logado neste aparelho, para o menu aparecer no primeiro quadro
const here = () => location.pathname.split("/").pop() || "index.html";
const slugNow = () => new URLSearchParams(location.search).get("slug");
const readShell = () => { try { return JSON.parse(localStorage.getItem(SHELL_KEY) || "null"); } catch { return null; } };

function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js").catch(() => { /* sem service worker não tem problema */ });
}

// ---------- montagem ----------
function navLinkHtml(it, active, companies) {
  const on = active === it.href;
  let html = `<a class="nav-link ${on ? "active" : ""}" href="${it.href}" ${on ? 'aria-current="page"' : ""}>${icon(it.icon, { size: 20 })}<span>${it.label}</span></a>`;
  if (it.companies && companies.length) {
    html += companies.map((c) => `<a class="nav-sub ${active === "empresa.html" && slugNow() === c.slug ? "active" : ""}" href="empresa.html?slug=${encodeURIComponent(c.slug)}"><i class="nav-dot"></i><span class="ellipsis">${escapeHtml(c.name)}</span></a>`).join("");
  }
  return html;
}
const navHtml = (active, companies) => NAV.filter((g) => g.group !== "Conta").map((g) => `<div class="nav-group"><div class="nav-label">${g.group}</div>${g.items.map((it) => navLinkHtml(it, active, companies)).join("")}</div>`).join("");

function sidebarHtml(u, active, companies) {
  const name = firstName(u.name) || u.email?.split("@")[0] || "Você";
  const eye = prefs.get("privacy") === "1" ? "eyeOff" : "eye";
  return `<aside class="sidebar" aria-label="Menu principal">
    <a class="brand" href="dashboard.html"><span class="brand-coin">R$</span><span class="brand-name">Gestão<small>PRO</small></span></a>
    <button class="btn btn-primary side-new" type="button" data-quick="gasto">${icon("plus", { size: 20, stroke: 2.4 })} Novo lançamento</button>
    <nav>${navHtml(active, companies)}</nav>
    <div class="side-foot">
      <a class="side-me" href="configuracoes.html" title="Perfil e configurações">
        <div class="avatar" data-avatar>${initials(u.name || u.email)}</div>
        <div class="side-user"><b data-user-name>${escapeHtml(name)}</b><span class="ellipsis">${escapeHtml(u.email || "")}</span></div>
      </a>
      <div class="side-tools">
        <button class="icon-btn sm" type="button" data-privacy-btn title="Esconder valores" aria-label="Esconder valores">${icon(eye, { size: 18 })}</button>
        <button class="icon-btn sm" type="button" data-lock-btn title="Bloquear agora" aria-label="Bloquear">${icon("lock", { size: 18 })}</button>
        <a class="icon-btn sm ${active === "configuracoes.html" ? "active" : ""}" href="configuracoes.html" title="Configurações" aria-label="Configurações">${icon("settings", { size: 18 })}</a>
        <button class="icon-btn sm" type="button" data-logout title="Sair da conta" aria-label="Sair">${icon("logout", { size: 18 })}</button>
      </div>
    </div>
  </aside>`;
}
function topbarHtml(u) {
  const eye = prefs.get("privacy") === "1" ? "eyeOff" : "eye";
  return `<header class="topbar"><a class="brand" href="dashboard.html"><span class="brand-coin">R$</span><span class="brand-name">Gestão<small>PRO</small></span></a>
    <div class="row nowrap" style="gap:8px"><button class="icon-btn" type="button" data-privacy-btn aria-label="Esconder valores">${icon(eye, { size: 20 })}</button><button class="avatar" type="button" data-more aria-label="Menu" style="border:0;cursor:pointer" data-avatar>${initials(u.name || u.email)}</button></div></header>`;
}
function bottomNavHtml(active) {
  const item = (href, label, ic) => `<a class="bn-item ${active === href ? "active" : ""}" href="${href}">${icon(ic, { size: 24 })}<span>${label}</span></a>`;
  return `<nav class="bottom-nav" aria-label="Menu">${item("dashboard.html", "Painel", "home")}${item("extrato.html", "Extrato", "list")}<button class="bn-fab" type="button" data-quick="gasto" aria-label="Novo lançamento">${icon("plus", { size: 30, stroke: 2.6 })}</button>${item("agenda.html", "Agenda", "calendar")}<button class="bn-item" type="button" data-more>${icon("menu", { size: 24 })}<span>Mais</span></button></nav>
    <button class="fab" type="button" data-quick="gasto" aria-label="Novo lançamento" title="Novo lançamento (tecla N)">${icon("plus", { size: 30, stroke: 2.6 })}</button>`;
}

let companiesCache = [];
function openMore() {
  const all = NAV.flatMap((g) => g.items).filter((i) => !["dashboard.html", "extrato.html", "agenda.html"].includes(i.href));
  const on = prefs.get("privacy") === "1";
  const s = openSheet({
    title: "Menu",
    html: `<div class="more-grid">${all.map((i) => `<a class="more-tile" href="${i.href}">${icon(i.icon, { size: 26 })}<span>${i.label}</span></a>`).join("")}</div>
      ${companiesCache.length ? `<div class="group-title">Minhas empresas</div><div class="more-grid">${companiesCache.map((c) => `<a class="more-tile" href="empresa.html?slug=${encodeURIComponent(c.slug)}"><span class="company-mark" style="width:40px;height:40px;font-size:.95rem">${initials(c.name)}</span><span>${escapeHtml(c.name)}</span></a>`).join("")}</div>` : ""}
      <div class="row mt-4" style="gap:8px"><button class="btn btn-secondary grow" data-privacy-btn data-label type="button">${icon(on ? "eyeOff" : "eye", { size: 18 })} ${on ? "Mostrar valores" : "Esconder valores"}</button><button class="btn btn-secondary grow" data-lock-btn type="button">${icon("lock", { size: 18 })} Bloquear</button></div>
      <button class="btn btn-ghost btn-block mt-3" data-logout type="button">${icon("logout", { size: 18 })} Sair da conta</button>`,
  });
  s.el.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => s.close()));
}

async function logout() {
  pin.clear();
  try { localStorage.removeItem(SHELL_KEY); } catch { /* ok */ }
  try { await signOut(auth); } catch { /* ok */ }
  location.replace("index.html");
}

let wired = false;
function wireGlobal() {
  if (wired) return; wired = true;
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-quick]");
    if (t) { e.preventDefault(); openQuickAdd(t.dataset.quick || "gasto"); return; }
    if (e.target.closest("[data-privacy-btn]")) { togglePrivacy(); return; }
    if (e.target.closest("[data-lock-btn]")) {
      if (!pin.isSet()) { toast("Crie um PIN em Configurações para poder bloquear.", { action: { label: "Criar PIN", onClick: () => (location.href = "configuracoes.html#seguranca") } }); return; }
      pin.lock(); location.reload(); return;
    }
    if (e.target.closest("[data-logout]")) { logout(); return; }
    if (e.target.closest("[data-more]")) openMore();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "n" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(input|textarea|select)$/i.test(document.activeElement?.tagName || "") || document.querySelector(".backdrop,.lock")) return;
    e.preventDefault(); openQuickAdd("gasto");
  });
  // voltou ao app depois de um tempo fora → pede o PIN de novo
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (pin.isSet() && hiddenAt && Date.now() - hiddenAt > 120000) { pin.lock(); location.reload(); }
  });
  window.addEventListener("offline", () => { if (!document.querySelector(".offline")) document.body.appendChild(h('<div class="offline">Sem internet — suas alterações podem não salvar.</div>')); });
  window.addEventListener("online", () => document.querySelector(".offline")?.remove());
  if (!navigator.onLine) window.dispatchEvent(new Event("offline"));
  window.addEventListener("unhandledrejection", (e) => {
    const code = e.reason?.code;
    console.error(e.reason);
    if (typeof code === "string" && /^(auth\/|permission-denied|unavailable|failed-precondition|resource-exhausted|unauthenticated)/.test(code)) toast(friendlyError(e.reason), { type: "err", duration: 6000 });
  });
}

async function checkVersion() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return;
    const { version } = await r.json();
    if (version && version !== APP.version) {
      toast(`Nova versão disponível (${version}).`, {
        duration: 0,
        action: { label: "Atualizar agora", onClick: async () => { await Promise.all(APP.assets.map((a) => fetch(a, { cache: "reload" }).catch(() => {}))); location.reload(); } },
      });
    }
  } catch { /* offline: ignora */ }
}

function showFatal(err) {
  console.error(err);
  const c = document.getElementById("content");
  if (!c) return;
  const denied = err?.code === "permission-denied";
  c.insertAdjacentHTML("afterbegin", `<div class="banner err" role="alert">${icon("warning", { size: 22 })}<div class="grow"><b>${denied ? "O banco recusou o acesso" : "Não consegui carregar esta página"}</b><br><span class="small">${escapeHtml(friendlyError(err))}</span></div><button class="btn btn-secondary btn-sm" type="button" onclick="location.reload()">Tentar de novo</button></div>`);
}

let shellMounted = false;
function mountShell(u, active, companies) {
  if (shellMounted) return;
  shellMounted = true;
  document.body.insertAdjacentHTML("afterbegin", sidebarHtml(u, active, companies));
  const main = document.querySelector("main.content") || document.getElementById("content");
  const wrap = document.createElement("div");
  wrap.className = "main";
  main.parentNode.insertBefore(wrap, main);
  wrap.insertAdjacentHTML("beforeend", topbarHtml(u));
  wrap.appendChild(main);
  document.body.insertAdjacentHTML("beforeend", bottomNavHtml(active));
  applyPrivacy();
  wireGlobal();
  document.body.classList.add("ready");
}
const hideSplash = () => { const s = document.getElementById("splash"); if (s) { s.classList.add("out"); setTimeout(() => s.remove(), 600); } };

/** Protege a página: só abre para quem está logado (e passou do PIN, se houver). */
export function requireAuth(onReady, { active = here() } = {}) {
  registerSW();
  applyAccent();
  const cached = readShell();

  // 1) PIN primeiro: se este aparelho tem PIN, nada aparece antes dele.
  let unlocked = Promise.resolve();
  if (pin.isSet() && !pin.unlocked()) {
    unlocked = showLockScreen({ name: firstName(cached?.name), onForgot: logout });
    document.getElementById("splash")?.classList.add("out");
  }
  // 2) Já conhecemos a pessoa? Então o menu aparece no primeiro quadro, enquanto o login é conferido.
  if (cached?.uid) { companiesCache = cachedCompanies(cached.uid); mountShell(cached, active, companiesCache); hideSplash(); }

  let started = false;
  onAuthStateChanged(auth, async (user) => {
    if (!user) { try { localStorage.removeItem(SHELL_KEY); } catch { /* ok */ } location.replace("index.html"); return; }
    if (started) return;
    started = true;
    try {
      const me = { uid: user.uid, name: user.displayName || cached?.name || "", email: user.email || "" };
      if (cached?.uid && cached.uid !== user.uid) { localStorage.setItem(SHELL_KEY, JSON.stringify(me)); location.reload(); return; }
      await unlocked;
      const nav = await companiesForNav(user.uid);
      companiesCache = nav.cached;
      mountShell(me, active, nav.cached);
      try { localStorage.setItem(SHELL_KEY, JSON.stringify(me)); } catch { /* ok */ }
      hideSplash();
      initQuickAdd(user);

      // atualiza em segundo plano: nome real e empresas do menu
      ensureProfile(user.uid, user.displayName || "").then((p) => {
        const nm = firstName(p.fullName) || firstName(user.displayName);
        if (nm) document.querySelectorAll("[data-user-name]").forEach((e) => (e.textContent = nm));
        const ini = initials(p.fullName || user.displayName || user.email);
        document.querySelectorAll("[data-avatar]").forEach((e) => (e.textContent = ini));
        if (p.fullName && p.fullName !== me.name) { me.name = p.fullName; try { localStorage.setItem(SHELL_KEY, JSON.stringify(me)); } catch { /* ok */ } }
      }).catch(() => {});
      const refreshCompanies = () => nav.fresh().then((items) => {
        const changedList = JSON.stringify(items) !== JSON.stringify(companiesCache);
        companiesCache = items;
        if (changedList) { const side = document.querySelector(".sidebar nav"); if (side) side.innerHTML = navHtml(active, items); }
      }).catch(() => {});
      refreshCompanies();
      onChanged((e) => { if (e.detail.kind === "companies") refreshCompanies(); });
      checkVersion();

      const deep = new URLSearchParams(location.search).get("novo");
      if (deep) { history.replaceState(null, "", location.pathname + location.search.replace(/([?&])novo=[^&]*&?/, "$1").replace(/[?&]$/, "")); openQuickAdd(deep); }

      await onReady(user, { today: todayISO(), nowHour: new Date().getHours() });
    } catch (err) {
      document.body.classList.add("ready");
      hideSplash();
      showFatal(err);
    }
  });
}
