// =====================================================================
//  quickadd.js — o botão "+" que existe em TODAS as telas.
//  Abre uma janela para lançar rapidinho: gasto, renda, despesa fixa,
//  dívida, movimento de empresa ou compra no cartão.
// =====================================================================

import { icon } from "./icons.js";
import { openSheet, h, toastOk, toastErr, friendlyError, initMoneyInputs, requireMoney, moneyValue, haptic, prefs } from "./ui.js";
import { addDays, escapeHtml, formatBRL, formatNumber, parseMoney, todayISO } from "./utils.js";
import { EXPENSE_CATEGORIES, FIXED_CATEGORIES, COMPANY_COST_CATEGORIES } from "./finance.js";
import { addExpense, addIncome, create, patch, remove, list, addCompanyEntry, onChanged } from "./data.js";

let user = null;
const cache = { companies: null, cards: null };
export function initQuickAdd(u) {
  user = u;
  onChanged((e) => { if (e.detail.kind === "companies") cache.companies = null; if (e.detail.kind === "creditCards") cache.cards = null; });
}

const TYPES = [
  { id: "gasto", label: "Gasto", icon: "arrowUp" },
  { id: "renda", label: "Renda", icon: "arrowDown" },
  { id: "fixa", label: "Despesa fixa", icon: "repeat" },
  { id: "divida", label: "Dívida", icon: "scale" },
  { id: "empresa", label: "Empresa", icon: "building" },
  { id: "cartao", label: "Cartão", icon: "card" },
];
const INCOME_IDEAS = ["Salário", "Extra", "Venda", "Pix", "Reembolso"];

const fmtTyped = (s) => {
  if (!s) return "0,00";
  const [i, d] = s.split(",");
  const ip = (i || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return d === undefined ? ip : `${ip},${d}`;
};

export function openQuickAdd(type = "gasto", { edit = null } = {}) {
  if (!user) return;
  if (document.querySelector(".quick-sheet")) return;
  const uid = user.uid;
  const st = {
    type: edit ? (edit.kind === "income" ? "renda" : "gasto") : TYPES.some((t) => t.id === type) ? type : "gasto",
    amount: edit ? String(edit.amount).replace(".", ",") : "",
    category: edit?.category || prefs.get("lastCat") || "Mercado",
    desc: edit?.description || "",
    dateMode: "hoje", date: todayISO(),
    fixCat: "Outros", cCat: "Material / Peças", cType: "receita",
  };
  if (edit) { const d = edit.date; st.date = d; st.dateMode = d === todayISO() ? "hoje" : d === addDays(todayISO(), -1) ? "ontem" : "outra"; }

  const s = openSheet({
    title: edit ? "Editar lançamento" : "Novo lançamento", className: "quick-sheet", wide: true,
    html: `${edit ? "" : `<div class="type-tabs" id="qa-tabs">${TYPES.map((t) => `<button class="type-tab" type="button" data-t="${t.id}">${icon(t.icon, { size: 22 })}<span>${t.label}</span></button>`).join("")}</div>`}<div id="qa-body"></div>`,
  });
  const body = s.el.querySelector("#qa-body");
  const $ = (sel) => s.el.querySelector(sel);

  // ---------- trechos reutilizados ----------
  const dateBlock = () => `<div class="field"><label class="label">Data</label>
    <div class="seg" id="qa-seg"><button type="button" data-d="hoje">Hoje</button><button type="button" data-d="ontem">Ontem</button><button type="button" data-d="outra">Outra data</button></div>
    <input type="date" id="qa-date" class="${st.dateMode === "outra" ? "" : "hidden"}" value="${st.date}" max="${todayISO()}" style="margin-top:6px" /></div>`;
  const bindDate = () => {
    const paint = () => s.el.querySelectorAll("#qa-seg button").forEach((b) => b.classList.toggle("active", b.dataset.d === st.dateMode));
    paint();
    s.el.querySelectorAll("#qa-seg button").forEach((b) => b.addEventListener("click", () => {
      st.dateMode = b.dataset.d;
      st.date = st.dateMode === "hoje" ? todayISO() : st.dateMode === "ontem" ? addDays(todayISO(), -1) : $("#qa-date").value || todayISO();
      $("#qa-date").classList.toggle("hidden", st.dateMode !== "outra");
      $("#qa-date").value = st.date; paint();
    }));
    $("#qa-date")?.addEventListener("change", (e) => { st.date = e.target.value || todayISO(); });
  };
  const keypad = () => `<div class="amount-box"><span class="cur">R$</span><span class="val empty" id="qa-val">0,00</span></div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" type="button" data-k="${n}">${n}</button>`).join("")}<button class="key alt" type="button" data-k=",">,</button><button class="key" type="button" data-k="0">0</button><button class="key alt" type="button" data-k="del" aria-label="Apagar">${icon("chevronLeft", { size: 22 })}</button></div>`;
  const paintAmount = () => { const v = $("#qa-val"); if (!v) return; v.textContent = fmtTyped(st.amount); v.classList.toggle("empty", !st.amount); };
  const press = (k) => {
    haptic(6);
    if (k === "del") st.amount = st.amount.slice(0, -1);
    else if (k === ",") { if (!st.amount.includes(",")) st.amount = (st.amount || "0") + ","; }
    else {
      const [i, d] = st.amount.split(",");
      if (d !== undefined ? d.length >= 2 : (i || "").length >= 9) return;
      st.amount = (st.amount === "0" ? "" : st.amount) + k;
    }
    paintAmount();
  };
  const bindKeypad = () => { s.el.querySelectorAll(".keypad .key").forEach((b) => b.addEventListener("click", () => press(b.dataset.k))); paintAmount(); };
  const typedAmount = () => { const n = parseMoney(st.amount); if (!(n > 0)) { const v = $("#qa-val"); v?.animate([{ transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "none" }], { duration: 260 }); haptic(50); toastErr("Digite o valor primeiro."); return null; } return n; };
  const saveButtons = (withNew = true) => `<div class="row nowrap mt-4 qa-save-row"><button class="btn btn-primary btn-lg grow" type="button" id="qa-save">${icon("check", { size: 20, stroke: 2.4 })} Salvar</button>${withNew && !edit ? '<button class="btn btn-secondary btn-lg" type="button" id="qa-new">Salvar e novo</button>' : ""}</div>`;
  const finish = (again) => {
    if (again) { st.amount = ""; st.desc = ""; render(); return; }
    s.close();
  };
  const guard = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { console.error(e); toastErr(e.message?.startsWith("Valor inválido") ? e.message : friendlyError(e)); } finally { btn.disabled = false; } };
  const wireSave = (fn) => {
    $("#qa-save")?.addEventListener("click", (e) => guard(e.currentTarget, () => fn(false)));
    $("#qa-new")?.addEventListener("click", (e) => guard(e.currentTarget, () => fn(true)));
  };

  // ---------- gasto / renda ----------
  function renderMoneyEntry(isIncome) {
    body.innerHTML = `<div class="qa-grid two"><div>${keypad()}</div><div class="stack" style="gap:14px">
      ${isIncome ? "" : `<div><div class="label mb-2">Categoria</div><div class="cat-grid">${EXPENSE_CATEGORIES.map((c) => `<button class="cat ${c.label === st.category ? "active" : ""}" type="button" data-cat="${c.label}" style="--c:${c.color}">${icon(c.icon, { size: 22 })}<span>${c.label}</span></button>`).join("")}</div></div>`}
      <div class="field"><label class="label" for="qa-desc">${isIncome ? "De onde veio" : "Descrição"} <span class="opt">(opcional)</span></label><input id="qa-desc" value="${escapeHtml(st.desc)}" placeholder="${isIncome ? "Ex.: Salário, venda, Pix..." : "Ex.: Pão e leite"}" maxlength="80" autocomplete="off" /></div>
      ${isIncome ? `<div class="chips">${INCOME_IDEAS.map((i) => `<button class="chip" type="button" data-idea="${i}">${i}</button>`).join("")}</div>` : ""}
      ${dateBlock()}${saveButtons()}</div></div>`;
    bindKeypad(); bindDate();
    s.el.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => { st.category = b.dataset.cat; s.el.querySelectorAll("[data-cat]").forEach((x) => x.classList.toggle("active", x === b)); haptic(6); }));
    s.el.querySelectorAll("[data-idea]").forEach((b) => b.addEventListener("click", () => { $("#qa-desc").value = b.dataset.idea; st.desc = b.dataset.idea; }));
    $("#qa-desc").addEventListener("input", (e) => { st.desc = e.target.value; });
    wireSave(async (again) => {
      const amount = typedAmount(); if (amount == null) return;
      const description = $("#qa-desc").value.trim();
      if (edit) {
        await patch(uid, isIncome ? "incomes" : "expenses", edit.id, isIncome ? { amount, description, receivedAt: st.date } : { amount, description, category: st.category, spentAt: st.date });
        toastOk("Alterações salvas"); return finish(false);
      }
      if (isIncome) {
        const id = await addIncome(uid, { amount, description: description || "Renda", date: st.date });
        toastOk(`Renda de ${formatBRL(amount)} registrada`, { action: { label: "Desfazer", onClick: () => remove(uid, "incomes", id).catch((e) => toastErr(friendlyError(e))) } });
      } else {
        prefs.set("lastCat", st.category);
        const id = await addExpense(uid, { amount, category: st.category, description, date: st.date });
        toastOk(`Gasto de ${formatBRL(amount)} salvo`, { action: { label: "Desfazer", onClick: () => remove(uid, "expenses", id).catch((e) => toastErr(friendlyError(e))) } });
      }
      haptic(18); finish(again);
    });
  }

  // ---------- despesa fixa ----------
  function renderFixa() {
    body.innerHTML = `<div class="form-grid">
      <div class="field full"><label class="label" for="qa-name">Nome da conta</label><input id="qa-name" placeholder="Ex.: Aluguel, Conta de luz" maxlength="60" autocomplete="off" /></div>
      <div class="field"><label class="label" for="qa-amt">Valor mensal</label><div class="money-input"><input id="qa-amt" data-money /></div></div>
      <div class="field"><label class="label" for="qa-due">Vence todo dia <span class="opt">(1 a 31)</span></label><input id="qa-due" type="number" min="1" max="31" inputmode="numeric" placeholder="Ex.: 10" /></div>
      <div class="field full"><label class="label">Tipo</label><div class="chips">${FIXED_CATEGORIES.map((c) => `<button class="chip ${c.label === st.fixCat ? "active" : ""}" type="button" data-fc="${c.label}">${icon(c.icon, { size: 16 })}${c.short}</button>`).join("")}</div></div>
    </div>${saveButtons(false)}`;
    initMoneyInputs(s.el);
    s.el.querySelectorAll("[data-fc]").forEach((b) => b.addEventListener("click", () => { st.fixCat = b.dataset.fc; s.el.querySelectorAll("[data-fc]").forEach((x) => x.classList.toggle("active", x === b)); }));
    wireSave(async () => {
      const name = $("#qa-name").value.trim(); const amount = requireMoney($("#qa-amt")); const due = Number($("#qa-due").value) || null;
      if (!name) { $("#qa-name").classList.add("invalid"); $("#qa-name").focus(); return; }
      if (amount == null) return;
      if (due && (due < 1 || due > 31)) { $("#qa-due").classList.add("invalid"); return; }
      await create(uid, "fixedExpenses", { description: name, category: st.fixCat, amount, dueDay: due, active: true });
      toastOk(`“${name}” adicionada às despesas fixas`); haptic(18); finish(false);
    });
  }

  // ---------- dívida ----------
  function renderDivida() {
    body.innerHTML = `<div class="form-grid">
      <div class="field full"><label class="label" for="qa-name">Nome da dívida</label><input id="qa-name" placeholder="Ex.: Financiamento da moto" maxlength="60" autocomplete="off" /></div>
      <div class="field full"><label class="label">Tipo</label><div class="seg" id="qa-dtype"><button type="button" data-v="fixa" class="active">Fixa (parcela certa)</button><button type="button" data-v="variavel">Variável</button></div></div>
      <div class="field"><label class="label" for="qa-rem">Quanto ainda falta pagar</label><div class="money-input"><input id="qa-rem" data-money /></div></div>
      <div class="field"><label class="label" for="qa-inst">Valor da parcela <span class="opt">(opcional)</span></label><div class="money-input"><input id="qa-inst" data-money /></div></div>
      <div class="field"><label class="label" for="qa-n">Total de parcelas <span class="opt">(opcional)</span></label><input id="qa-n" type="number" min="1" inputmode="numeric" /></div>
      <div class="field"><label class="label" for="qa-paid">Parcelas já pagas <span class="opt">(opcional)</span></label><input id="qa-paid" type="number" min="0" inputmode="numeric" /></div>
      <div class="field"><label class="label" for="qa-due">Vence todo dia <span class="opt">(opcional)</span></label><input id="qa-due" type="number" min="1" max="31" inputmode="numeric" /></div>
      <div class="field"><label class="label" for="qa-rate">Juros ao mês, % <span class="opt">(opcional)</span></label><div class="pct-input"><input id="qa-rate" data-money placeholder="Ex.: 1,9" /><i>%</i></div></div>
    </div>${saveButtons(false)}`;
    initMoneyInputs(s.el);
    let dtype = "fixa";
    s.el.querySelectorAll("#qa-dtype button").forEach((b) => b.addEventListener("click", () => { dtype = b.dataset.v; s.el.querySelectorAll("#qa-dtype button").forEach((x) => x.classList.toggle("active", x === b)); }));
    wireSave(async () => {
      const name = $("#qa-name").value.trim(); const rem = requireMoney($("#qa-rem"));
      if (!name) { $("#qa-name").classList.add("invalid"); $("#qa-name").focus(); return; }
      if (rem == null) return;
      const inst = moneyValue($("#qa-inst")); const rate = moneyValue($("#qa-rate"));
      const n = Number($("#qa-n").value) || null; const paid = Number($("#qa-paid").value) || 0; const due = Number($("#qa-due").value) || null;
      await create(uid, "debts", {
        name, type: dtype, total_amount: rem, remaining_amount: rem, installment_amount: Number.isFinite(inst) && inst > 0 ? inst : null,
        installments_total: n, installments_paid: paid, due_day: due && due >= 1 && due <= 31 ? due : null, interest_rate: Number.isFinite(rate) ? rate : null, status: "em_aberto",
      });
      toastOk(`Dívida “${name}” cadastrada`); haptic(18); finish(false);
    });
  }

  // ---------- empresa ----------
  async function renderEmpresa() {
    body.innerHTML = '<div class="skel" style="height:220px"></div>';
    try { cache.companies = cache.companies || (await list(uid, "companies")); } catch (e) { body.innerHTML = `<p class="error-text">${friendlyError(e)}</p>`; return; }
    if (st.type !== "empresa") return;
    const companies = cache.companies;
    if (!companies.length) {
      body.innerHTML = `<div class="empty"><div class="ico">${icon("building", { size: 28 })}</div><h3>Você ainda não tem empresa cadastrada</h3><p>Cadastre sua empresa para lançar serviços, custos, salários e retiradas separados das suas contas pessoais.</p><a class="btn btn-primary" href="empresas.html">Cadastrar empresa</a></div>`;
      return;
    }
    const lastCo = prefs.get("lastCompany");
    const cur = companies.find((c) => c.id === lastCo) || companies[0];
    const kinds = [["receita", "Serviço / venda"], ["despesa", "Custo"], ["salario", "Salário"], ["retirada_socio", "Retirada"]];
    const ph = { receita: "Ex.: Troca de tela iPhone 11", despesa: "Ex.: Compra de telas no fornecedor", salario: "Ex.: Salário do João", retirada_socio: "Ex.: Retirada do mês" };
    body.innerHTML = `<div class="form-grid">
      <div class="field full"><label class="label" for="qa-co">Empresa</label><select id="qa-co">${companies.map((c) => `<option value="${c.id}" ${c.id === cur.id ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}</select></div>
      <div class="field full"><div class="seg" id="qa-ctype" style="width:100%;overflow-x:auto">${kinds.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === st.cType ? "active" : ""}" style="flex:1;white-space:nowrap">${l}</button>`).join("")}</div></div>
      <div class="field full"><label class="label" for="qa-desc">Descrição</label><input id="qa-desc" placeholder="${ph[st.cType]}" maxlength="80" autocomplete="off" /></div>
      <div class="field"><label class="label" for="qa-amt">${st.cType === "receita" ? "Valor cobrado" : "Valor"}</label><div class="money-input"><input id="qa-amt" data-money /></div></div>
      ${st.cType === "receita" ? `<div class="field"><label class="label" for="qa-mat">Custo do material <span class="opt">(opcional)</span></label><div class="money-input"><input id="qa-mat" data-money /></div></div>
        <div class="field full"><label class="label" for="qa-client">Cliente <span class="opt">(opcional)</span></label><input id="qa-client" maxlength="60" autocomplete="off" /></div>
        <label class="switch full"><input type="checkbox" id="qa-fiado" /><span class="track"></span><span class="txt">Cliente ainda não pagou (fica em “A receber”)</span></label>` : ""}
      ${st.cType === "despesa" ? `<div class="field full"><label class="label">Categoria do custo</label><div class="chips">${COMPANY_COST_CATEGORIES.map((c) => `<button class="chip ${c === st.cCat ? "active" : ""}" type="button" data-cc="${c}">${c}</button>`).join("")}</div></div>` : ""}
      ${st.cType === "salario" || st.cType === "retirada_socio" ? `<label class="switch full"><input type="checkbox" id="qa-pers" checked /><span class="track"></span><span class="txt">Entra como renda pessoal (soma no meu orçamento)</span></label>` : ""}
      <div class="full">${dateBlock()}</div></div>${saveButtons(false)}`;
    initMoneyInputs(s.el); bindDate();
    s.el.querySelectorAll("#qa-ctype button").forEach((b) => b.addEventListener("click", () => { st.cType = b.dataset.v; renderEmpresa(); }));
    s.el.querySelectorAll("[data-cc]").forEach((b) => b.addEventListener("click", () => { st.cCat = b.dataset.cc; s.el.querySelectorAll("[data-cc]").forEach((x) => x.classList.toggle("active", x === b)); }));
    wireSave(async () => {
      const company = companies.find((c) => c.id === $("#qa-co").value);
      const description = $("#qa-desc").value.trim(); const amount = requireMoney($("#qa-amt"));
      if (!description) { $("#qa-desc").classList.add("invalid"); $("#qa-desc").focus(); return; }
      if (amount == null) return;
      const mat = $("#qa-mat") ? moneyValue($("#qa-mat")) : 0;
      if ($("#qa-mat") && $("#qa-mat").value.trim() && !Number.isFinite(mat)) { $("#qa-mat").classList.add("invalid"); return; }
      await addCompanyEntry(uid, company, {
        type: st.cType, description, amount, date: st.date, category: st.cType === "despesa" ? st.cCat : st.cType === "receita" ? "Serviço" : st.cType === "salario" ? "Salário" : "Retirada",
        materialCost: Number.isFinite(mat) ? mat : 0, client: $("#qa-client")?.value.trim(), paid: $("#qa-fiado")?.checked ? false : true, personal: !!$("#qa-pers")?.checked,
      });
      prefs.set("lastCompany", company.id);
      toastOk(`Lançado em ${company.name}`); haptic(18); finish(false);
    });
  }

  // ---------- cartão ----------
  async function renderCartao() {
    body.innerHTML = '<div class="skel" style="height:220px"></div>';
    try { cache.cards = cache.cards || (await list(uid, "creditCards")); } catch (e) { body.innerHTML = `<p class="error-text">${friendlyError(e)}</p>`; return; }
    if (st.type !== "cartao") return;
    const cards = cache.cards;
    if (!cards.length) {
      body.innerHTML = `<div class="empty"><div class="ico">${icon("card", { size: 28 })}</div><h3>Nenhum cartão cadastrado</h3><p>Cadastre o banco e o limite (nunca o número do cartão) para controlar fatura e parcelas.</p><a class="btn btn-primary" href="cartoes.html">Cadastrar cartão</a></div>`;
      return;
    }
    body.innerHTML = `<div class="form-grid">
      <div class="field full"><label class="label" for="qa-card">Cartão</label><select id="qa-card">${cards.map((c) => `<option value="${c.id}">${escapeHtml(c.nickname)} — ${escapeHtml(c.bank || "")}</option>`).join("")}</select></div>
      <div class="field full"><label class="label" for="qa-desc">O que você comprou</label><input id="qa-desc" placeholder="Ex.: Fone de ouvido" maxlength="80" autocomplete="off" /></div>
      <div class="field"><label class="label" for="qa-amt">Valor total</label><div class="money-input"><input id="qa-amt" data-money /></div></div>
      <div class="field"><label class="label" for="qa-n">Parcelas</label><select id="qa-n">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 18, 24].map((n) => `<option value="${n}">${n === 1 ? "À vista (1x)" : n + "x"}</option>`).join("")}</select></div>
      <div class="full">${dateBlock()}</div></div>${saveButtons(false)}`;
    initMoneyInputs(s.el); bindDate();
    wireSave(async () => {
      const desc = $("#qa-desc").value.trim(); const total = requireMoney($("#qa-amt")); const n = Number($("#qa-n").value) || 1;
      if (!desc) { $("#qa-desc").classList.add("invalid"); $("#qa-desc").focus(); return; }
      if (total == null) return;
      await create(uid, "cardPurchases", { cardId: $("#qa-card").value, description: desc, kind: n > 1 ? "parcelada" : "avista", totalAmount: total, installmentsTotal: n, installmentsPaid: 0, purchasedAt: st.date }, "cardPurchases");
      toastOk(n > 1 ? `Compra de ${formatBRL(total)} em ${n}x lançada` : `Compra de ${formatBRL(total)} lançada`); haptic(18); finish(false);
    });
  }

  // ---------- controle de abas ----------
  function render() {
    s.el.querySelectorAll(".type-tab").forEach((t) => t.classList.toggle("active", t.dataset.t === st.type));
    s.sheet.classList.toggle("two", st.type === "gasto" || st.type === "renda");
    if (st.type === "gasto") renderMoneyEntry(false);
    else if (st.type === "renda") renderMoneyEntry(true);
    else if (st.type === "fixa") renderFixa();
    else if (st.type === "divida") renderDivida();
    else if (st.type === "empresa") renderEmpresa();
    else renderCartao();
    initMoneyInputs(s.el);
  }
  s.el.querySelectorAll(".type-tab").forEach((t) => t.addEventListener("click", () => { st.type = t.dataset.t; render(); s.el.querySelector(".type-tab.active")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }));
  // teclado físico no lançamento rápido de gasto/renda
  s.el.addEventListener("keydown", (e) => {
    if (!["gasto", "renda"].includes(st.type) || /^(input|textarea|select)$/i.test(e.target.tagName)) return;
    if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "," || e.key === ".") press(","); else if (e.key === "Backspace") press("del"); else if (e.key === "Enter") $("#qa-save")?.click();
  });
  render();
  if (st.type === "gasto" || st.type === "renda") s.sheet.setAttribute("tabindex", "-1"), s.sheet.focus({ preventScroll: true });
  return s;
}
