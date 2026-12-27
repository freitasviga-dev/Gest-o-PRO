// =====================================================================
//  cartoes.js — seus cartões de crédito: limite, fatura aberta, próxima
//  fatura e compras parceladas. Guarda SÓ banco, limite e dias — nunca
//  número do cartão, validade, CVV ou senha.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { loadContext, create, patch, remove, onChanged } from "./data.js";
import { cardStats, invoiceDueDate, purchaseInstallments, payId } from "./finance.js";
import { emptyState, statCard } from "./views.js";
import { payDialog, deleteWithUndo } from "./actions.js";
import { formSheet, confirmDelete, DAY_FIELD, BANKS, CARD_BRANDS } from "./forms.js";
import { openSheet, toastOk, toastErr, friendlyError, SKELETON } from "./ui.js";
import { addMonths, cap, clampDay, debounce, escapeHtml, formatBRL, formatDateShort, monthKey, monthLabel, plural, roundMoney, sum } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
const COLORS = [["1", "Grafite dourado"], ["2", "Roxo"], ["3", "Azul"], ["4", "Verde"], ["5", "Vinho"], ["6", "Cobre"]];
const SWATCH = { 1: "#cda45e", 2: "#7b52c7", 3: "#2f7fc0", 4: "#2a9a73", 5: "#b83a50", 6: "#c8913a" };

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  let state = null, busy = false, again = false;

  $("#head-actions").innerHTML = `<button class="btn btn-secondary" type="button" id="btn-buy">${icon("cart", { size: 18 })}<span class="hide-sm"> Lançar compra</span></button><button class="btn btn-primary" type="button" id="btn-new">${icon("plus", { size: 18, stroke: 2.4 })} Novo cartão</button>`;
  $("#btn-new").addEventListener("click", () => openCardForm());
  $("#btn-buy").addEventListener("click", () => buyDialog());
  view.innerHTML = SKELETON(3, 220);

  async function load() {
    const ctx = await loadContext(uid, today, { before: 1, after: 1 });
    const { cards, purchases, payments } = ctx.plan;
    const stats = Object.fromEntries(cards.map((c) => [c.id, cardStats(c, purchases, payments, today)]));
    const allObs = [-1, 0, 1].flatMap((n) => ctx.obligations(addMonths(cur, n), { companies: false })).filter((o) => o.kind === "cartao");
    return { ctx, cards, purchases, payments, stats, allObs };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  const nextToPay = (card) => state.allObs.filter((o) => o.refId === card.id && (!o.paid || o.legacy)).sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""))[0] || null;

  function cardTile(card, i) {
    const s = state.stats[card.id];
    const used = s.pct;
    const tone = used >= 90 ? "neg" : used >= 70 ? "warn" : "pos";
    const ob = nextToPay(card);
    const color = String(card.color || (i % 6) + 1);
    const closeDay = clampDay(s.openClose, Number(card.closingDay) || 31);
    let warn = "";
    if (ob && !ob.legacy) {
      const cls = ob.overdue ? "late" : ob.daysUntil != null && ob.daysUntil <= 5 ? "" : "ok";
      const when = ob.overdue ? `venceu há ${-ob.daysUntil} ${-ob.daysUntil === 1 ? "dia" : "dias"}` : ob.daysUntil === 0 ? "vence hoje" : `vence em ${ob.daysUntil} ${ob.daysUntil === 1 ? "dia" : "dias"} · ${formatDateShort(ob.dueDate, today)}`;
      warn = `<div class="warnbox ${cls}"><div><span>${ob.overdue ? "Fatura atrasada" : "Próxima fatura a pagar"}</span><b>${formatBRL(ob.amount)}</b><small>${when}</small></div><button class="btn btn-ok btn-sm" data-act="pay" type="button">${icon("check", { size: 16 })} Paguei a fatura</button></div>`;
    }
    return `<div class="card cardx tilt" data-id="${card.id}">
      <div class="cc cc-${color} z3"><div class="cc-top"><span class="cc-chip"></span><span class="cc-brand">${escapeHtml(card.brand || "")}</span></div>
        <div class="cc-num">•••• •••• •••• ${escapeHtml(card.lastFour || "••••")}</div>
        <div class="cc-bottom"><div><div class="cc-bank">${escapeHtml(card.bank || "Cartão")}</div><div class="cc-name">${escapeHtml(card.nickname)}</div></div><div class="cc-limit">Limite<b>${formatBRL(s.limit)}</b></div></div></div>
      <div class="z1"><div class="between small mb-2"><span class="muted">Limite usado</span><b class="money">${formatBRL(s.used)} <span class="faint" style="font-weight:500">de ${formatBRL(s.limit)}</span></b></div>
        <div class="progress ${tone}"><i data-w="${Math.min(used, 100).toFixed(1)}"></i></div>
        <div class="between small faint mt-2"><span>${Math.round(used)}% usado</span><span>disponível <b class="${s.available <= 0 ? "neg" : "pos"} money">${formatBRL(s.available)}</b></span></div></div>
      <div class="inv-box z1">${warn}
        <div><span>Fatura aberta</span><b class="money">${formatBRL(s.openAmount)}</b><small>fecha dia ${Number(closeDay.slice(8, 10))} · vence ${formatDateShort(s.openDue, today)}</small></div>
        <div><span>Próxima fatura</span><b class="money">${formatBRL(s.nextAmount)}</b><small>${cap(monthLabel(s.nextClose, { short: true, withYear: false }))}</small></div></div>
      <p class="small faint z1" style="margin:-4px 0 0">${icon("sparkles", { size: 14 })} Melhor dia de compra: <b>dia ${s.bestDay}</b> — a fatura só vence mais tarde.</p>
      <div class="debt-actions z1"><button class="btn btn-secondary" data-act="buy" type="button">${icon("cart", { size: 18 })} Lançar compra</button><button class="btn btn-secondary" data-act="invoices" type="button">${icon("receipt", { size: 18 })} Faturas</button><button class="icon-btn" data-act="edit" aria-label="Editar cartão" type="button">${icon("edit", { size: 18 })}</button></div></div>`;
  }

  function paint() {
    const { cards, stats } = state;
    if (!cards.length) {
      view.innerHTML = `<div class="card">${emptyState({ icon: "card", title: "Cadastre seu primeiro cartão", text: "Informe só o banco, o limite e os dias de fechamento e vencimento. Eu calculo a fatura aberta, a próxima e quanto do limite você já usou.", action: '<button class="btn btn-primary" type="button" data-new>Cadastrar cartão</button>' })}
        <div class="sec-note" style="max-width:520px;margin:16px auto 0">${icon("lock", { size: 18 })}<span><b>Seus dados protegidos:</b> nunca guardamos número do cartão, validade, CVV ou senha. Só o que está no seu extrato de fatura.</span></div></div>`;
      return;
    }
    const limit = roundMoney(sum(cards, (c) => stats[c.id].limit));
    const used = roundMoney(sum(cards, (c) => stats[c.id].used));
    const due = state.allObs.filter((o) => !o.paid && o.month === cur);
    const dueTotal = roundMoney(sum(due, (o) => o.amount));
    const sub = $(".page-head .sub");
    if (sub) sub.textContent = `${cards.length} ${plural(cards.length, "cartão", "cartões")} · ${formatBRL(used)} usados de ${formatBRL(limit)} de limite.`;
    const statsHtml = `<div class="stats-wrap"><div class="stats-grid">
      ${statCard({ icon: "card", label: "Limite total", value: formatBRL(limit), hint: `${cards.length} ${plural(cards.length, "cartão", "cartões")}` })}
      ${statCard({ icon: "cart", tone: "neg", label: "Limite usado", value: formatBRL(used), hint: `${limit > 0 ? Math.round((used / limit) * 100) : 0}% do total` })}
      ${statCard({ icon: "shield", tone: "pos", label: "Disponível", value: formatBRL(Math.max(limit - used, 0)), hint: "para novas compras" })}
      ${statCard({ icon: "calendar", tone: "info", label: `Faturas de ${monthLabel(cur, { withYear: false }).toLowerCase()}`, value: formatBRL(dueTotal), hint: due.length ? `${due.length} a pagar` : "nada a pagar" })}
    </div></div>`;
    view.innerHTML = `${statsHtml}<div class="card-grid" style="margin-top:20px">${cards.map(cardTile).join("")}</div>
      <div class="sec-note" style="margin-top:20px">${icon("lock", { size: 18 })}<span>Por segurança, o app guarda apenas apelido, banco, limite e dias da fatura. Nunca digite número do cartão, CVV ou senha aqui.</span></div>`;
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
  }

  // ----- cadastro / edição do cartão -----
  function openCardForm(item = null) {
    formSheet({
      title: item ? "Editar cartão" : "Novo cartão",
      values: item ? { nickname: item.nickname, bank: item.bank, brand: item.brand || "Visa", lastFour: item.lastFour || "", limit: item.creditLimit, closing: item.closingDay, due: item.dueDay, color: String(item.color || "1") } : { brand: "Visa", color: String((state?.cards.length || 0) % 6 + 1) },
      fields: [
        { key: "nickname", label: "Apelido do cartão", type: "text", required: true, placeholder: "Ex.: Nubank da Maria", maxlength: 40 },
        { key: "bank", label: "Banco", type: "text", required: true, placeholder: "Ex.: Nubank", list: BANKS, maxlength: 40 },
        { key: "limit", label: "Limite total", type: "money", required: true },
        { key: "lastFour", label: "Últimos 4 dígitos", type: "text", optional: true, placeholder: "1234", maxlength: 4, pattern: /^\d{4}$/, patternMsg: "Digite só os 4 últimos números do cartão (ou deixe em branco).", hint: "Só para você reconhecer o cartão." },
        { ...DAY_FIELD("closing", "Fecha todo dia"), hint: "Dia em que a fatura fecha." },
        { ...DAY_FIELD("due", "Vence todo dia"), hint: "Dia de pagar a fatura." },
        { key: "brand", label: "Bandeira", type: "chips", options: CARD_BRANDS },
        { key: "color", label: "Cor do cartão", type: "chips", options: COLORS.map(([v, l]) => ({ value: v, label: l })) },
        { key: "sec", type: "note", html: `<div class="sec-note">${icon("lock", { size: 18 })}<span>Não guardamos número completo, validade, CVV nem senha — e não peça isso em nenhum campo.</span></div>` },
      ],
      submitLabel: item ? "Salvar alterações" : "Cadastrar cartão",
      onSubmit: async (v) => {
        const data = { nickname: v.nickname, bank: v.bank, brand: v.brand, lastFour: v.lastFour || null, creditLimit: v.limit, closingDay: v.closing, dueDay: v.due, color: v.color };
        if (item) { await patch(uid, "creditCards", item.id, data, "creditCards"); toastOk("Cartão atualizado"); }
        else { await create(uid, "creditCards", data, "creditCards"); toastOk(`Cartão “${v.nickname}” cadastrado`); }
      },
      onDelete: item ? async () => {
        const n = state.purchases.filter((p) => p.cardId === item.id).length;
        if (!(await confirmDelete(`o cartão “${item.nickname}”`, n ? `As ${n} ${plural(n, "compra", "compras")} dele também serão apagadas. Faturas já pagas continuam no extrato.` : "Essa ação não pode ser desfeita."))) return false;
        for (const p of state.purchases.filter((x) => x.cardId === item.id)) await remove(uid, "cardPurchases", p.id, "cardPurchases");
        await remove(uid, "creditCards", item.id, "creditCards");
        toastOk("Cartão apagado");
      } : null,
    });
  }

  // ----- lançar compra -----
  function buyDialog(cardId = null) {
    if (!state?.cards.length) { toastErr("Cadastre um cartão primeiro."); return openCardForm(); }
    formSheet({
      title: "Lançar compra no cartão", values: { card: cardId || state.cards[0].id, n: "1", date: today },
      fields: [
        { key: "card", label: "Cartão", type: "select", options: state.cards.map((c) => [c.id, `${c.nickname} — ${c.bank || ""}`]) },
        { key: "desc", label: "O que você comprou", type: "text", required: true, placeholder: "Ex.: Fone de ouvido", full: true },
        { key: "total", label: "Valor total", type: "money", required: true },
        { key: "n", label: "Parcelas", type: "select", options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 18, 24].map((n) => [String(n), n === 1 ? "À vista (1x)" : `${n}x`]) },
        { key: "date", label: "Data da compra", type: "date", required: true, max: today },
      ],
      submitLabel: "Lançar compra",
      onSubmit: async (v) => {
        const n = Number(v.n) || 1;
        await create(uid, "cardPurchases", { cardId: v.card, description: v.desc, kind: n > 1 ? "parcelada" : "avista", totalAmount: v.total, installmentsTotal: n, installmentsPaid: 0, purchasedAt: v.date }, "cardPurchases");
        toastOk(n > 1 ? `Compra de ${formatBRL(v.total)} em ${n}x lançada` : `Compra de ${formatBRL(v.total)} lançada`);
      },
    });
  }

  // ----- faturas do cartão -----
  function invoicesSheet(card) {
    const s = state.stats[card.id];
    const list = [...s.invoices.values()].sort((a, b) => a.closeMonth.localeCompare(b.closeMonth));
    const sh = openSheet({
      title: `Faturas · ${card.nickname}`, wide: true,
      html: list.length ? `<div class="stack" style="gap:10px">${list.map((inv) => {
        const paid = !!state.payments[payId("cartao", card.id, inv.closeMonth)];
        const due = invoiceDueDate(card, inv.closeMonth);
        const label = paid ? ["pos", "Paga"] : inv.closeMonth === s.openClose ? ["gold", "Aberta"] : inv.closeMonth < s.openClose ? [due < today ? "neg" : "warn", due < today ? "Vencida" : "Fechada"] : ["", "Futura"];
        return `<details class="card tight" ${inv.closeMonth === s.openClose ? "open" : ""}><summary style="cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:10px"><span><b>${cap(monthLabel(inv.closeMonth, { short: true }))}</b> <span class="badge ${label[0]}">${label[1]}</span><br><small class="faint">vence ${formatDateShort(due, today)}</small></span><b class="money">${formatBRL(inv.amount)}</b></summary>
          <div class="list" style="margin-top:10px">${inv.items.map((it) => `<div class="item" data-purchase="${it.purchase.id}"><div class="main-txt"><b>${escapeHtml(it.purchase.description || "Compra")}</b><span>${it.of > 1 ? `parcela ${it.index}/${it.of} · ` : ""}compra em ${formatDateShort(String(it.purchase.purchasedAt).slice(0, 10), today)}</span></div><div class="end"><div class="amt money">${formatBRL(it.amount)}</div><button class="icon-btn sm danger" data-act="delp" aria-label="Apagar compra" type="button">${icon("trash", { size: 16 })}</button></div></div>`).join("")}</div></details>`;
      }).join("")}</div>` : emptyState({ icon: "receipt", title: "Nenhuma compra ainda", text: "Lance uma compra para ver as faturas.", action: "" }),
    });
    sh.el.addEventListener("click", async (e) => {
      const b = e.target.closest('[data-act="delp"]');
      if (!b) return;
      const p = state.purchases.find((x) => x.id === b.closest("[data-purchase]").dataset.purchase);
      if (!p) return;
      const n = Number(p.installmentsTotal) || 1;
      if (!(await confirmDelete(`a compra “${p.description}”`, n > 1 ? `Isso apaga as ${n} parcelas dessa compra.` : "Essa ação não pode ser desfeita."))) return;
      sh.close();
      await deleteWithUndo(uid, "cardPurchases", p, { label: "Compra apagada", onDone: render });
    });
  }

  // ----- cliques -----
  view.addEventListener("click", (e) => {
    if (e.target.closest("[data-new]")) return openCardForm();
    const b = e.target.closest("[data-act]");
    const tile = e.target.closest("[data-id]");
    if (!b || !tile) return;
    const card = state.cards.find((c) => c.id === tile.dataset.id);
    if (!card) return;
    if (b.dataset.act === "edit") openCardForm(card);
    else if (b.dataset.act === "buy") buyDialog(card.id);
    else if (b.dataset.act === "invoices") invoicesSheet(card);
    else if (b.dataset.act === "pay") { const ob = nextToPay(card); if (ob) payDialog(uid, ob, { today, onDone: render }); }
  });

  await render();
  onChanged(debounce(() => render(), 250));
});
