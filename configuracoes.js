// =====================================================================
//  configuracoes.js — tudo o que é seu: renda e meta, lembrete diário,
//  aparência, PIN, instalar o app, backup e apagar dados.
//  Cada "cartão" abaixo é independente: para mudar um, mexa só na função dele.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { auth } from "./firebase-config.js";
import { sendPasswordResetEmail, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getProfile, saveProfile, loadContext, exportAll, wipeAll } from "./data.js";
import { isPersonal } from "./finance.js";
import {
  prefs, ACCENTS, applyAccent, applyTextSize, TEXT_SIZES, togglePrivacy, pin, toast, toastOk, toastErr, friendlyError, openSheet, initMoneyInputs,
  moneyField, SKELETON,
} from "./ui.js";
import { notificationSupport, enableNotifications, disableNotifications, sendTestNotification, localToken } from "./notifications.js";
import { APP } from "./app-config.js";
import { daysInMonth, downloadFile, escapeHtml, firstName, formatBRL, initials, monthKey, parseMoney, roundMoney, sum } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
const num = (el) => { const v = parseMoney(el?.value); return Number.isFinite(v) && v >= 0 ? v : 0; };

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  view.innerHTML = SKELETON(4, 120);

  let profile = await getProfile(uid);
  let commitments = 0;
  try {
    const ctx = await loadContext(uid, today, { before: 0, after: 0 });
    commitments = roundMoney(sum(ctx.obligations(cur, { companies: false }).filter(isPersonal), (o) => o.amount));
  } catch (e) { console.error(e); }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz && profile.timezone !== tz) saveProfile(uid, { timezone: tz }).catch(() => {});

  // ---------- cartões ----------
  const cardRenda = () => `<div class="card o" style="--o:0" id="renda">
    <div class="card-title"><h2>${icon("wallet", { size: 20 })} Renda e meta do mês</h2></div>
    <p class="muted small mb-3">É com esses dois números que eu calculo quanto você pode gastar por dia.</p>
    <div class="form-grid">
      ${moneyField({ id: "cf-income", label: "Renda mensal", value: profile.monthlyIncome || "", hint: "O que entra todo mês (salário, benefício, renda fixa). Rendas extras você lança em “Renda”." })}
      ${moneyField({ id: "cf-goal", label: "Quanto quer que sobre", value: profile.monthEndGoal || "", optional: true, hint: "Meta de sobra no fim do mês." })}
    </div>
    <div id="cf-preview" aria-live="polite"></div>
    <button class="btn btn-primary mt-3" type="button" data-act="save-income">${icon("check", { size: 18 })} Salvar renda e meta</button></div>`;

  const cardPerfil = () => `<div class="card o" style="--o:1" id="perfil">
    <div class="card-title"><h2>${icon("user", { size: 20 })} Seu perfil</h2></div>
    <div class="form-grid">
      <div class="field full"><label class="label" for="cf-name">Seu nome</label><input id="cf-name" value="${escapeHtml(profile.fullName || user.displayName || "")}" maxlength="60" autocomplete="name" /></div>
      <div class="field full"><label class="label" for="cf-email">E-mail de acesso</label><input id="cf-email" value="${escapeHtml(user.email || "")}" disabled /></div>
    </div>
    <div class="row mt-3"><button class="btn btn-primary" type="button" data-act="save-name">${icon("check", { size: 18 })} Salvar nome</button><button class="btn btn-secondary" type="button" data-act="reset-password">${icon("key", { size: 18 })} Trocar senha</button></div>
    <p class="hint mt-2">“Trocar senha” envia um e-mail com o link seguro para você criar uma senha nova.</p></div>`;

  function cardNotif() {
    const sup = notificationSupport();
    const tokens = profile.fcmTokens || [];
    const mine = !!localToken() && tokens.includes(localToken());
    const on = profile.notifDailyEnabled ?? true;
    let status;
    if (sup.needsInstall) status = `<div class="sec-note warn">${icon("info", { size: 18 })}<span>No iPhone/iPad as notificações só funcionam com o app instalado na Tela de Início. Veja “Instalar o app” abaixo.</span></div>`;
    else if (!sup.supported) status = `<div class="sec-note warn">${icon("warning", { size: 18 })}<span>Este navegador não suporta notificações. Use o Chrome ou o Samsung Internet.</span></div>`;
    else if (sup.permission === "denied") status = `<div class="sec-note warn">${icon("warning", { size: 18 })}<span>As notificações estão bloqueadas para este site. Toque no cadeado ao lado do endereço e libere “Notificações”.</span></div>`;
    else if (mine) status = `<div class="sec-note">${icon("check", { size: 18 })}<span><b>Este aparelho está pronto</b> para receber o lembrete${tokens.length > 1 ? ` (${tokens.length} aparelhos na sua conta)` : ""}.</span></div>`;
    else status = `<div class="sec-note">${icon("bell", { size: 18 })}<span>Toque em “Ativar neste aparelho” e permita as notificações quando o navegador perguntar.</span></div>`;
    return `<div class="card o" style="--o:2" id="notificacoes">
      <div class="card-title"><h2>${icon("bell", { size: 20 })} Lembrete diário</h2></div>
      <p class="muted small mb-3">Todo dia eu aviso: “Que tal anotar seus gastos de hoje?” — e lembro das contas que vencem hoje ou amanhã.</p>
      <label class="switch"><input type="checkbox" id="cf-notif" ${on ? "checked" : ""} data-act="notif-toggle" /><span class="track"></span><span class="txt">Lembrete diário ligado</span></label>
      <div class="form-grid mt-3"><div class="field"><label class="label" for="cf-time">Horário</label><input id="cf-time" type="time" value="${escapeHtml(String(profile.notifDailyTime || "20:00").slice(0, 5))}" data-act="notif-time" /></div></div>
      <div class="mt-3">${status}</div>
      <div class="row mt-3">${mine
        ? `<button class="btn btn-secondary" type="button" data-act="notif-test">${icon("bell", { size: 18 })} Enviar teste agora</button><button class="btn btn-ghost" type="button" data-act="notif-disable">Desativar neste aparelho</button>`
        : `<button class="btn btn-primary" type="button" data-act="notif-enable" ${sup.supported && !sup.needsInstall ? "" : "disabled"}>${icon("bell", { size: 18 })} Ativar neste aparelho</button>`}</div>
      <details class="fold mt-4"><summary>Como o lembrete chega até aqui?</summary>
        <p class="muted small mt-2">O aviso é enviado por um servidor, no horário escolhido. Há dois caminhos (detalhes no README): o <b>gratuito</b>, com uma automação do GitHub que roda uma vez por dia; ou as <b>Cloud Functions</b> do Firebase (exigem o plano Blaze). Este botão só registra o seu aparelho para receber.</p></details></div>`;
  }

  const cardAparencia = () => {
    const accent = prefs.get("accent", "ouro"), size = prefs.get("textsize", "normal");
    return `<div class="card o" style="--o:3" id="aparencia">
      <div class="card-title"><h2>${icon("sparkles", { size: 20 })} Aparência</h2></div>
      <div class="label mb-2">Cor de destaque</div>
      <div class="accent-dots" role="group" aria-label="Cor de destaque">${ACCENTS.map((a) => `<button type="button" class="accent-dot ${a.id === accent ? "on" : ""}" data-act="accent" data-accent="${a.id}" style="--c:${a.color}" aria-label="${a.label}" aria-pressed="${a.id === accent}"><span>${a.id === accent ? icon("check", { size: 18, stroke: 3 }) : ""}</span><em>${a.label}</em></button>`).join("")}</div>
      <div class="label mt-4 mb-2">Tamanho do texto</div>
      <div class="seg seg-full" id="cf-size" role="group">${TEXT_SIZES.map((t) => `<button type="button" data-act="textsize" data-v="${t.id}" class="${t.id === size ? "active" : ""}">${t.label}</button>`).join("")}</div>
      <label class="switch mt-3"><input type="checkbox" id="cf-privacy" data-act="privacy" ${prefs.get("privacy") === "1" ? "checked" : ""} /><span class="track"></span><span class="txt">Esconder valores nas telas (modo privacidade)</span></label>
      <p class="hint">Útil quando alguém está olhando sua tela. Também dá para alternar pelo ícone do olho.</p></div>`;
  };

  const cardSeguranca = () => {
    const has = pin.isSet();
    return `<div class="card o" style="--o:4" id="seguranca">
      <div class="card-title"><h2>${icon("lock", { size: 20 })} Segurança</h2>${has ? `<span class="badge pos">PIN ativo</span>` : `<span class="badge">sem PIN</span>`}</div>
      <p class="muted small mb-3">O PIN de 4 números tranca o app <b>neste aparelho</b>: ele é pedido ao abrir e quando você volta depois de alguns minutos. Fica guardado só aqui — não vai para a internet.</p>
      <div class="row">${has
        ? `<button class="btn btn-secondary" type="button" data-act="pin-lock">${icon("lock", { size: 18 })} Bloquear agora</button><button class="btn btn-secondary" type="button" data-act="pin-change">Trocar PIN</button><button class="btn btn-ghost" type="button" data-act="pin-remove">Remover PIN</button>`
        : `<button class="btn btn-primary" type="button" data-act="pin-create">${icon("lock", { size: 18 })} Criar PIN</button>`}</div>
      <p class="hint mt-3">Esqueceu o PIN? Toque em “Sair da conta” na tela de bloqueio e entre de novo com e-mail e senha — o PIN é apagado.</p></div>`;
  };

  function cardInstalar() {
    const standalone = !!(window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
    const ua = navigator.userAgent || "";
    let body;
    if (standalone) body = `<div class="sec-note">${icon("check", { size: 18 })}<span><b>Você já está usando o app instalado.</b> Ele abre em tela cheia, direto da tela inicial.</span></div>`;
    else if (window.__gfInstall) body = `<p class="muted small mb-3">Instale para abrir em tela cheia, direto da tela inicial, como um aplicativo de verdade.</p><button class="btn btn-primary" type="button" data-act="install">${icon("download", { size: 18 })} Instalar o app agora</button>`;
    else {
      const how = /iphone|ipad|ipod/i.test(ua) ? "Toque no botão <b>Compartilhar</b> (quadrado com seta) e escolha <b>Adicionar à Tela de Início</b>."
        : /samsungbrowser/i.test(ua) ? "Toque no menu <b>≡</b> (embaixo, à direita) e escolha <b>Adicionar página a</b> → <b>Tela inicial</b>."
          : /android/i.test(ua) ? "Toque nos três pontinhos <b>⋮</b> do Chrome e escolha <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>)."
            : "No Chrome ou Edge, clique no ícone de instalar (um monitor com seta) na barra de endereço, ou em <b>⋮ → Instalar Gestão PRO</b>.";
      body = `<p class="muted small mb-2">Instale para abrir em tela cheia, direto da tela inicial, como um aplicativo de verdade.</p><div class="sec-note">${icon("info", { size: 18 })}<span>${how}</span></div>`;
    }
    return `<div class="card o" style="--o:5" id="instalar"><div class="card-title"><h2>${icon("phone", { size: 20 })} Instalar o app</h2></div>${body}</div>`;
  }

  const cardDados = () => `<div class="card o" style="--o:6" id="dados">
    <div class="card-title"><h2>${icon("download", { size: 20 })} Seus dados</h2></div>
    <p class="muted small mb-3">Baixe uma cópia de tudo (lançamentos, dívidas, cartões, empresas, reserva…) em um arquivo. Guarde em um lugar seguro — ele tem informações financeiras suas.</p>
    <button class="btn btn-secondary" type="button" data-act="backup">${icon("download", { size: 18 })} Baixar backup completo</button><span class="muted small" id="cf-backup-msg" style="margin-left:10px"></span>
    <p class="hint mt-3">Para planilhas prontas do Excel, use “Baixar planilha” no Extrato, nos Relatórios e em cada empresa.</p></div>`;

  const cardSobre = () => `<div class="card o" style="--o:7" id="sobre">
    <div class="card-title"><h2>${icon("info", { size: 20 })} Sobre e ajuda</h2></div>
    <div class="about"><div><span>Versão</span><b>${escapeHtml(APP.version)}</b></div><div><span>Conta</span><b class="ellipsis">${escapeHtml(user.email || "—")}</b></div><div><span>Fuso horário</span><b>${escapeHtml(tz || "—")}</b></div><div><span>Acompanhando desde</span><b>${profile.trackingSince ? escapeHtml(String(profile.trackingSince).slice(0, 10).split("-").reverse().join("/")) : "—"}</b></div></div>
    <div class="row mt-3"><button class="btn btn-secondary" type="button" data-act="check-update">${icon("refresh", { size: 18 })} Procurar atualização</button><button class="btn btn-secondary" type="button" data-act="check-db">${icon("bolt", { size: 18 })} Testar conexão</button><button class="btn btn-ghost" type="button" data-logout>${icon("logout", { size: 18 })} Sair da conta</button></div>
    <p class="small mt-3" id="cf-diag" aria-live="polite"></p></div>`;

  const cardPerigo = () => `<div class="card o danger-zone" style="--o:8" id="perigo">
    <div class="card-title"><h2>${icon("warning", { size: 20 })} Zona de perigo</h2></div>
    <p class="muted small mb-3">Apaga <b>todos</b> os seus lançamentos, dívidas, cartões, empresas e a reserva. A conta e o login continuam. <b>Não dá para desfazer</b> — baixe um backup antes.</p>
    <button class="btn btn-danger" type="button" data-act="wipe">${icon("trash", { size: 18 })} Apagar todos os meus dados</button></div>`;

  function paint() {
    view.innerHTML = `<div class="dash"><div class="stack">${cardRenda()}${cardNotif()}${cardSeguranca()}${cardDados()}${cardPerigo()}</div><div class="stack">${cardPerfil()}${cardAparencia()}${cardInstalar()}${cardSobre()}</div></div>`;
    initMoneyInputs(view);
    paintPreview();
  }
  const replaceCard = (id, html) => { const old = document.getElementById(id); if (!old) return; const t = document.createElement("template"); t.innerHTML = html.trim(); old.replaceWith(t.content.firstElementChild); };

  // ---------- prévia do orçamento ----------
  function paintPreview() {
    const host = $("#cf-preview");
    if (!host) return;
    const inc = num($("#cf-income")), goal = num($("#cf-goal"));
    if (!(inc > 0)) { host.innerHTML = `<p class="muted small mt-3">Digite sua renda e eu mostro quanto sobra por dia depois das contas do mês.</p>`; return; }
    const free = roundMoney(inc - commitments - goal), perDay = free / daysInMonth(cur);
    host.innerHTML = free < 0
      ? `<div class="sec-note warn mt-3">${icon("warning", { size: 18 })}<span>Contas do mês (${formatBRL(commitments)}) + meta de sobra (${formatBRL(goal)}) passam da renda em <b>${formatBRL(-free)}</b>. Reduza a meta ou revise as despesas.</span></div>`
      : `<div class="sim-grid"><div class="sim-box"><span>Contas do mês</span><b class="money">${formatBRL(commitments)}</b><small class="faint">fixas, dívidas e faturas</small></div><div class="sim-box"><span>Livre para gastar</span><b class="money">${formatBRL(free)}</b><small class="faint">renda − contas − meta</small></div><div class="sim-box good"><span>Por dia</span><b class="pos money">${formatBRL(perDay)}</b><small class="faint">em ${daysInMonth(cur)} dias</small></div></div>`;
  }

  // ---------- janelas ----------
  function pinSheet(mode) {
    const s = openSheet({
      title: mode === "create" ? "Criar PIN" : "Trocar PIN",
      html: `<p class="muted small mb-3">Escolha 4 números fáceis de lembrar. Ele tranca o app neste aparelho.</p><div class="form-grid">
        ${mode === "change" ? `<div class="field full"><label class="label" for="pin-old">PIN atual</label><input id="pin-old" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" /></div>` : ""}
        <div class="field"><label class="label" for="pin-a">${mode === "change" ? "Novo PIN" : "PIN"}</label><input id="pin-a" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" /></div>
        <div class="field"><label class="label" for="pin-b">Repita o PIN</label><input id="pin-b" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" /></div></div>
        <p class="error-text mt-2" id="pin-err" hidden></p><button class="btn btn-primary btn-lg btn-block mt-3" id="pin-ok" type="button">Salvar PIN</button>`,
    });
    s.el.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => { i.value = i.value.replace(/\D/g, "").slice(0, 4); $("#pin-err", s.el).hidden = true; }));
    const fail = (m, field) => { const e = $("#pin-err", s.el); e.textContent = m; e.hidden = false; $(field, s.el)?.focus(); };
    $("#pin-ok", s.el).addEventListener("click", async () => {
      const a = $("#pin-a", s.el).value, b = $("#pin-b", s.el).value;
      if (mode === "change" && !(await pin.check($("#pin-old", s.el).value))) return fail("O PIN atual está incorreto.", "#pin-old");
      if (!/^\d{4}$/.test(a)) return fail("O PIN precisa ter exatamente 4 números.", "#pin-a");
      if (a !== b) return fail("Os dois PINs não são iguais.", "#pin-b");
      await pin.set(a);
      pin.markUnlocked();
      s.close();
      toastOk(mode === "create" ? "PIN criado. O app vai pedir esse código ao abrir." : "PIN trocado.");
      replaceCard("seguranca", cardSeguranca());
    });
    setTimeout(() => $(mode === "change" ? "#pin-old" : "#pin-a", s.el)?.focus(), 380);
  }

  function wipeSheet() {
    const s = openSheet({
      title: "Apagar todos os dados?",
      html: `<p class="mb-3">Isso apaga <b>tudo</b> que você lançou: gastos, rendas, dívidas, cartões, empresas, reserva e metas. <b>Não dá para desfazer.</b></p>
        <div class="field"><label class="label" for="wipe-word">Para confirmar, digite APAGAR</label><input id="wipe-word" autocomplete="off" autocapitalize="characters" placeholder="APAGAR" /></div>
        <button class="btn btn-danger btn-lg btn-block mt-3" id="wipe-ok" type="button" disabled>${icon("trash", { size: 18 })} Apagar tudo para sempre</button>`,
    });
    const word = $("#wipe-word", s.el), ok = $("#wipe-ok", s.el);
    word.addEventListener("input", () => { ok.disabled = word.value.trim().toUpperCase() !== "APAGAR"; });
    ok.addEventListener("click", async () => {
      ok.disabled = true; ok.textContent = "Apagando…";
      try { await wipeAll(uid); s.close(); toastOk("Tudo apagado. Você pode recomeçar do zero."); setTimeout(() => location.reload(), 900); }
      catch (e) { console.error(e); toastErr(friendlyError(e)); ok.disabled = false; ok.innerHTML = `${icon("trash", { size: 18 })} Apagar tudo para sempre`; }
    });
  }

  // ---------- cliques ----------
  const busyBtn = async (btn, fn) => { if (!btn || btn.disabled) return; btn.disabled = true; try { await fn(); } finally { btn.disabled = false; } };
  view.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const act = btn.dataset.act;
    try {
      if (act === "save-income") await busyBtn(btn, async () => {
        const incEl = $("#cf-income"), goalEl = $("#cf-goal");
        const inc = incEl.value.trim() ? parseMoney(incEl.value) : 0, goal = goalEl.value.trim() ? parseMoney(goalEl.value) : 0;
        if (!Number.isFinite(inc) || inc < 0) { incEl.classList.add("invalid"); incEl.focus(); return toastErr("Não entendi o valor da renda. Use só números, por exemplo 3500 ou 3.500,00."); }
        if (!Number.isFinite(goal) || goal < 0) { goalEl.classList.add("invalid"); goalEl.focus(); return toastErr("Não entendi o valor da meta. Use só números."); }
        await saveProfile(uid, { monthlyIncome: roundMoney(inc), monthEndGoal: roundMoney(goal) });
        profile = { ...profile, monthlyIncome: roundMoney(inc), monthEndGoal: roundMoney(goal) };
        toastOk("Renda e meta salvas. O orçamento do dia já foi recalculado.", { action: { label: "Ver painel", onClick: () => (location.href = "dashboard.html") } });
      });
      else if (act === "save-name") await busyBtn(btn, async () => {
        const name = $("#cf-name").value.trim();
        if (!name) { $("#cf-name").classList.add("invalid"); return toastErr("Digite seu nome."); }
        await saveProfile(uid, { fullName: name });
        try { if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name }); } catch { /* só enfeite */ }
        profile.fullName = name;
        document.querySelectorAll("[data-user-name]").forEach((x) => (x.textContent = firstName(name)));
        document.querySelectorAll("[data-avatar]").forEach((x) => (x.textContent = initials(name)));
        toastOk("Nome salvo");
      });
      else if (act === "reset-password") await busyBtn(btn, async () => {
        if (!user.email) return toastErr("Sua conta não tem e-mail cadastrado.");
        await sendPasswordResetEmail(auth, user.email);
        toastOk(`Enviei um e-mail para ${user.email} com o link para criar uma senha nova.`);
      });
      else if (act === "notif-enable") await busyBtn(btn, async () => {
        await enableNotifications(uid);
        if (!(profile.notifDailyEnabled ?? true)) await saveProfile(uid, { notifDailyEnabled: true });
        profile = await getProfile(uid);
        replaceCard("notificacoes", cardNotif());
        toastOk("Pronto! Este aparelho vai receber o lembrete diário.");
      });
      else if (act === "notif-test") await busyBtn(btn, async () => { await sendTestNotification(); toastOk("Enviei uma notificação de teste — veja na barra do aparelho."); });
      else if (act === "notif-disable") await busyBtn(btn, async () => { await disableNotifications(uid); profile = await getProfile(uid); replaceCard("notificacoes", cardNotif()); toastOk("Este aparelho não receberá mais o lembrete."); });
      else if (act === "accent") {
        prefs.set("accent", btn.dataset.accent); applyAccent(btn.dataset.accent);
        replaceCard("aparencia", cardAparencia());
      } else if (act === "textsize") {
        prefs.set("textsize", btn.dataset.v); applyTextSize(btn.dataset.v);
        replaceCard("aparencia", cardAparencia());
      } else if (act === "pin-create") pinSheet("create");
      else if (act === "pin-change") pinSheet("change");
      else if (act === "pin-remove") {
        const { confirmDialog } = await import("./ui.js");
        if (await confirmDialog({ title: "Remover o PIN?", text: "O app deixará de pedir o código neste aparelho.", confirmLabel: "Remover PIN", danger: false, iconName: "unlock" })) { pin.clear(); replaceCard("seguranca", cardSeguranca()); toastOk("PIN removido"); }
      } else if (act === "pin-lock") { pin.lock(); location.reload(); }
      else if (act === "install") await busyBtn(btn, async () => {
        const ev = window.__gfInstall;
        if (!ev) return;
        ev.prompt();
        const choice = await ev.userChoice.catch(() => null);
        window.__gfInstall = null;
        replaceCard("instalar", cardInstalar());
        if (choice?.outcome === "accepted") toastOk("Instalando… procure o ícone “Gestão PRO” na tela inicial.");
      });
      else if (act === "backup") await busyBtn(btn, async () => {
        const data = await exportAll(uid);
        const name = `gestao-pro-backup-${today}.json`;
        downloadFile(name, JSON.stringify(data, null, 2), "application/json");
        const n = ["expenses", "incomes", "debts", "fixedExpenses", "creditCards", "cardPurchases", "payments", "goals"].reduce((a, k) => a + (data[k]?.length || 0), 0) + (data.companies || []).reduce((a, c) => a + 1 + (c.entries?.length || 0), 0);
        $("#cf-backup-msg").textContent = `${n} registros salvos em ${name}`;
        toastOk("Backup baixado. Guarde o arquivo em um lugar seguro.");
      });
      else if (act === "check-db") await busyBtn(btn, async () => {
        const t0 = performance.now();
        await getProfile(uid);
        const ms = Math.round(performance.now() - t0);
        $("#cf-diag").innerHTML = `<span class="pos">${icon("check", { size: 16 })} Conexão com o banco OK</span> <span class="muted">(${ms} ms${navigator.onLine ? "" : ", mas o aparelho diz que está offline"})</span>`;
      });
      else if (act === "check-update") await busyBtn(btn, async () => {
        const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
        const { version } = await r.json();
        if (version && version !== APP.version) {
          toast(`Nova versão disponível (${version}).`, { duration: 0, action: { label: "Atualizar agora", onClick: async () => { await Promise.all(APP.assets.map((a) => fetch(a, { cache: "reload" }).catch(() => {}))); location.reload(); } } });
        } else toastOk(`Você já está na versão mais recente (${APP.version}).`);
      });
      else if (act === "wipe") wipeSheet();
    } catch (err) { if (!err?.userMessage) console.error(err); toastErr(err?.userMessage || friendlyError(err)); }
  });

  view.addEventListener("input", (e) => {
    if (e.target.matches("#cf-income, #cf-goal")) { e.target.classList.remove("invalid"); paintPreview(); }
  });
  view.addEventListener("change", async (e) => {
    const t = e.target;
    try {
      if (t.id === "cf-notif") { await saveProfile(uid, { notifDailyEnabled: t.checked }); profile.notifDailyEnabled = t.checked; toastOk(t.checked ? "Lembrete diário ligado" : "Lembrete diário desligado"); }
      else if (t.id === "cf-time") { if (!t.value) return; await saveProfile(uid, { notifDailyTime: t.value }); profile.notifDailyTime = t.value; toastOk(`Vou lembrar às ${t.value}`); }
      else if (t.id === "cf-privacy") { if ((prefs.get("privacy") === "1") !== t.checked) togglePrivacy(); }
    } catch (err) { console.error(err); toastErr(friendlyError(err)); }
  });
  window.addEventListener("gf:install-ready", () => replaceCard("instalar", cardInstalar()));
  window.addEventListener("gf:installed", () => replaceCard("instalar", cardInstalar()));

  paint();
  const id = location.hash.slice(1);
  const target = id && document.getElementById(id);
  if (target) setTimeout(() => { target.scrollIntoView({ behavior: "smooth", block: "start" }); target.classList.add("flash"); setTimeout(() => target.classList.remove("flash"), 1900); }, 350);
});
