// =====================================================================
//  dividas.js — quanto você deve, parcela do mês, histórico de pagamentos
//  e um simulador de quitação (avalanche × bola de neve).
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { sparkline } from "./charts.js";
import { loadContext, listWhere, create, patch, onChanged } from "./data.js";
import { payObligation } from "./data.js";
import { payId, simulatePayoff, suggestDebtStrategy } from "./finance.js";
import { emptyState, statCard, obligationRow } from "./views.js";
import { payDialog, unpayFlow, bindRowActions, deleteWithUndo } from "./actions.js";
import { formSheet, confirmDelete, DAY_FIELD } from "./forms.js";
import { toastOk, toastErr, friendlyError, celebrate, initMoneyInputs, moneyValue, SKELETON } from "./ui.js";
import { cap, debounce, escapeHtml, formatBRL, formatDateShort, monthKey, monthLabel, plural, roundMoney, sum, parseMoney, formatNumber } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  let state = null, busy = false, again = false;
  const sim = { extra: "", strategy: "avalanche" };

  $("#head-actions").innerHTML = `<a class="btn btn-secondary hide-sm" href="#simulador">${icon("trendDown", { size: 18 })} Simulador</a><button class="btn btn-primary" type="button" id="btn-new">${icon("plus", { size: 18, stroke: 2.4 })} Nova dívida</button>`;
  $("#btn-new").addEventListener("click", () => openForm());
  view.innerHTML = SKELETON(3, 150);

  async function load() {
    const [ctx, pays] = await Promise.all([loadContext(uid, today, { before: 0, after: 1 }), listWhere(uid, "payments", "kind", "==", "divida")]);
    const obs = ctx.obligations(cur, { companies: false }).filter((o) => o.kind === "divida");
    return { ctx, debts: ctx.plan.debts, obs, pays };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  const isOpen = (d) => d.status !== "quitada" && Number(d.remaining_amount) > 0.004;

  function debtCard(d) {
    const ob = state.obs.find((o) => o.refId === d.id);
    const total = Number(d.total_amount) || Number(d.remaining_amount) || 0;
    const rem = Number(d.remaining_amount) || 0;
    const paidPct = total > 0 ? Math.max(0, Math.min(100, ((total - rem) / total) * 100)) : 0;
    const inst = Number(d.installment_amount) || 0;
    const pays = state.pays.filter((p) => p.refId === d.id).sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)));
    const status = !ob ? "" : ob.legacy ? `<span class="badge">Parcela anterior ao app</span>` : ob.paid ? `<span class="badge pos">${icon("check", { size: 12 })} Parcela de ${monthLabel(cur, { short: true, withYear: false })} paga</span>` : ob.overdue ? `<span class="badge neg">Atrasada há ${-ob.daysUntil} ${-ob.daysUntil === 1 ? "dia" : "dias"}</span>` : ob.daysUntil != null && ob.daysUntil <= 3 ? `<span class="badge warn">Vence ${ob.daysUntil === 0 ? "hoje" : ob.daysUntil === 1 ? "amanhã" : `em ${ob.daysUntil} dias`}</span>` : ob.dueDate ? `<span class="badge gold">Vence dia ${Number(ob.dueDate.slice(8, 10))}</span>` : "";
    const canPay = ob && (!ob.paid || ob.legacy);
    return `<div class="card debt tilt" data-id="${d.id}">
      <div class="debt-head z1"><div class="ico">${icon("scale", { size: 22 })}</div>
        <div class="grow" style="min-width:0"><h3 class="ellipsis">${escapeHtml(d.name)}</h3><div class="tags"><span class="badge">${d.type === "variavel" ? "Variável" : "Fixa"}</span>${Number(d.interest_rate) > 0 ? `<span class="badge warn">${formatNumber(d.interest_rate)}% ao mês</span>` : ""}${status}</div></div>
        <button class="icon-btn sm" data-act="edit" aria-label="Editar dívida" type="button">${icon("edit", { size: 16 })}</button></div>
      <div class="z2"><div class="debt-amount money">${formatBRL(rem)} <small>${total > rem ? `de ${formatBRL(total)}` : "para pagar"}</small></div>
        <div class="progress pos mt-3"><i data-w="${paidPct.toFixed(1)}"></i></div><div class="between small faint mt-2"><span>${Math.round(paidPct)}% pago</span><span>falta ${formatBRL(rem)}</span></div></div>
      <div class="debt-meta z1"><div><span>Parcela</span><b class="money">${inst > 0 ? formatBRL(inst) : "—"}</b></div><div><span>Parcelas</span><b>${d.installments_total ? `${d.installments_paid || 0} de ${d.installments_total}` : d.installments_paid ? `${d.installments_paid} pagas` : "—"}</b></div></div>
      <div class="debt-actions z1">${canPay ? `<button class="btn btn-ok" data-act="pay" type="button">${icon("check", { size: 18 })} ${ob.legacy ? "Registrar parcela" : "Paguei a parcela"}</button>` : ""}<button class="btn btn-secondary" data-act="extra" type="button">${icon("coins", { size: 18 })} Pagar valor extra</button></div>
      ${pays.length ? `<details class="fold"><summary>Histórico de pagamentos (${pays.length})</summary><div class="list" style="margin-top:6px">${pays.slice(0, 12).map((p) => `<div class="item" data-pay="${p.id}"><div class="main-txt"><b>${formatDateShort(p.paidAt, today)}${p.extra ? " · extra" : ""}</b><span>${p.extra ? "valor extra" : `parcela de ${monthLabel(p.month, { short: true })}`}</span></div><div class="end"><div class="amt money">${formatBRL(p.amount)}</div><button class="btn btn-ghost btn-sm" data-act="unpay" type="button">Desfazer</button></div></div>`).join("")}</div></details>` : ""}
    </div>`;
  }

  function paint() {
    const { debts, obs } = state;
    const open = debts.filter(isOpen);
    const quit = debts.filter((d) => !isOpen(d));
    const remTotal = roundMoney(sum(open, (d) => d.remaining_amount));
    const origTotal = roundMoney(sum(open, (d) => Math.max(Number(d.total_amount) || 0, Number(d.remaining_amount) || 0)));
    const instTotal = roundMoney(sum(open, (d) => d.installment_amount));
    const pct = origTotal > 0 ? Math.round(((origTotal - remTotal) / origTotal) * 100) : 0;
    const late = obs.filter((o) => o.overdue).length;
    const sub = $(".page-head .sub");
    if (sub) sub.textContent = open.length ? `${open.length} ${plural(open.length, "dívida aberta", "dívidas abertas")} · parcelas somam ${formatBRL(instTotal)} por mês.` : debts.length ? "Nenhuma dívida aberta. Parabéns!" : "Tudo o que você deve, com parcela do mês, histórico e um plano para quitar.";

    if (!debts.length) {
      view.innerHTML = `<div class="card">${emptyState({ icon: "scale", title: "Nenhuma dívida cadastrada", text: "Cadastre financiamentos, empréstimos, rotativo do cartão ou dívidas com amigos. Eu mostro a parcela do mês, aviso antes de vencer e simulo como quitar mais rápido.", action: '<button class="btn btn-primary" type="button" data-new>Cadastrar a primeira dívida</button>' })}</div>`;
      return;
    }

    const stats = `<div class="stats-wrap"><div class="stats-grid">
      ${statCard({ icon: "scale", tone: "neg", label: "Total que você deve", value: formatBRL(remTotal), hint: `${open.length} ${plural(open.length, "dívida", "dívidas")} em aberto` })}
      ${statCard({ icon: "calendar", tone: "info", label: "Parcelas por mês", value: formatBRL(instTotal), hint: late ? `<span class="neg">${late} em atraso</span>` : "tudo em dia" })}
      ${statCard({ icon: "check", tone: "pos", label: "Já quitado", value: `${pct}%`, hint: `${formatBRL(roundMoney(origTotal - remTotal))} abatidos` })}
      ${statCard({ icon: "flame", label: "Dívidas quitadas", value: String(quit.length), hint: quit.length ? "continue assim!" : "a primeira vem aí" })}
    </div></div>`;

    const strat = suggestDebtStrategy(debts);
    const tip = strat.openCount > 1 ? `<div class="banner ok" style="margin-top:18px">${icon("sparkles", { size: 20 })}<div><b>Plano de ataque:</b> pague o mínimo de todas e coloque qualquer sobra em <b>${escapeHtml(strat.avalanche[0].name)}</b>${Number(strat.avalanche[0].interest_rate) > 0 ? ` (${formatNumber(strat.avalanche[0].interest_rate)}% ao mês — é a que mais cresce)` : ""}. Isso é o que mais economiza juros.</div></div>` : "";

    const grid = open.length ? `<div class="debt-grid" style="margin-top:18px">${[...open].sort((a, b) => (state.obs.find((o) => o.refId === b.id)?.overdue || 0) - (state.obs.find((o) => o.refId === a.id)?.overdue || 0) || (Number(a.due_day) || 99) - (Number(b.due_day) || 99)).map(debtCard).join("")}</div>`
      : `<div class="card" style="margin-top:18px">${emptyState({ icon: "check", title: "Você não tem dívidas abertas", text: "Todas foram quitadas. Que conquista! Agora é fortalecer a reserva de emergência.", action: '<a class="btn btn-primary" href="reserva.html">Ir para a reserva</a>' })}</div>`;

    const quitCard = quit.length ? `<div class="card" style="margin-top:18px"><details class="fold" style="border:0;padding:0"><summary>${icon("check", { size: 18 })}&nbsp; Dívidas quitadas (${quit.length})</summary><div class="list" style="margin-top:8px">${quit.map((d) => `<div class="item" data-id="${d.id}"><div class="ico" style="color:var(--pos);background:rgba(92,203,154,.1)">${icon("check", { size: 20 })}</div><div class="main-txt"><b>${escapeHtml(d.name)}</b><span>${d.total_amount ? `valor original ${formatBRL(d.total_amount)}` : "quitada"}</span></div><div class="end"><button class="icon-btn sm" data-act="edit" aria-label="Editar" type="button">${icon("edit", { size: 16 })}</button></div></div>`).join("")}</div></details></div>` : "";

    view.innerHTML = `${stats}${tip}${grid}${quitCard}${open.length ? simulatorCard(open) : ""}`;
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
    wireSimulator(open);
  }

  // ----- simulador -----
  function simulatorCard(open) {
    return `<div class="card" id="simulador" style="margin-top:18px"><div class="card-title"><h2>${icon("trendDown", { size: 20 })} Simulador: quanto tempo para quitar tudo?</h2></div>
      <p class="muted small mb-3">Se você puder colocar um valor a mais por mês, quando as dívidas acabam? Eu simulo juros e a “bola de neve” (quando uma acaba, a parcela dela ajuda a próxima).</p>
      <div class="form-grid"><div class="field"><label class="label" for="sim-extra">Valor extra por mês</label><div class="money-input"><input id="sim-extra" data-money value="${sim.extra}" placeholder="0,00" /></div></div>
        <div class="field"><label class="label">Qual pagar primeiro?</label><div class="seg" id="sim-strat" style="width:100%"><button type="button" data-v="avalanche" class="${sim.strategy === "avalanche" ? "active" : ""}" style="flex:1">Maior juros</button><button type="button" data-v="snowball" class="${sim.strategy === "snowball" ? "active" : ""}" style="flex:1">Menor saldo</button></div></div></div>
      <div id="sim-out"></div></div>`;
  }
  function wireSimulator(open) {
    const extraEl = $("#sim-extra");
    if (!extraEl) return;
    initMoneyInputs(view);
    const run = () => {
      const extra = parseMoney(extraEl.value);
      const ex = Number.isFinite(extra) && extra > 0 ? extra : 0;
      sim.extra = extraEl.value;
      const a = simulatePayoff(open, { extra: ex, strategy: sim.strategy, startMonth: cur });
      const base = simulatePayoff(open, { extra: 0, strategy: sim.strategy, startMonth: cur });
      const other = simulatePayoff(open, { extra: ex, strategy: sim.strategy === "avalanche" ? "snowball" : "avalanche", startMonth: cur });
      const out = $("#sim-out");
      if (a.neverPaid) { out.innerHTML = `<div class="verdict no">${`<div class="ico">${icon("warning", { size: 24 })}</div>`}<div><b>Do jeito que está, as dívidas não acabam</b><p class="muted small" style="margin-top:6px">Os juros são maiores do que as parcelas. Cadastre o valor da parcela de cada dívida ou aumente o valor extra.</p></div></div>`; return; }
      const years = a.months >= 12 ? ` (${Math.floor(a.months / 12)} ${plural(Math.floor(a.months / 12), "ano", "anos")}${a.months % 12 ? ` e ${a.months % 12} ${a.months % 12 === 1 ? "mês" : "meses"}` : ""})` : "";
      const saved = ex > 0 && base.months != null ? { months: base.months - a.months, interest: roundMoney(base.totalInterest - a.totalInterest) } : null;
      const better = other.months != null && (other.totalInterest < a.totalInterest - 0.5);
      out.innerHTML = `<div class="sim-grid">
          <div class="sim-box"><span>Livre das dívidas em</span><b class="gold">${a.months === 0 ? "—" : cap(monthLabel(a.endMonth))}</b><small class="faint">${a.months} ${plural(a.months, "mês", "meses")}${years}</small></div>
          <div class="sim-box"><span>Juros que vai pagar</span><b class="money">${formatBRL(a.totalInterest)}</b><small class="faint">total pago ${formatBRL(a.totalPaid)}</small></div>
          ${saved && (saved.months > 0 || saved.interest > 0) ? `<div class="sim-box" style="border-color:rgba(92,203,154,.4);background:rgba(92,203,154,.07)"><span>Com o extra você ganha</span><b class="pos">${saved.months} ${plural(saved.months, "mês", "meses")}</b><small class="faint">e economiza ${formatBRL(saved.interest)} em juros</small></div>` : ""}</div>
        <div class="grid grid-2 mt-4" style="gap:18px"><div><div class="label mb-2">Ordem em que cada dívida acaba</div><ol class="order-list">${a.order.map((o) => `<li><span>${escapeHtml(o.name)}</span><span>${cap(monthLabel(addMonthsKey(cur, o.month), { short: true }))}</span></li>`).join("")}</ol></div>
          <div><div class="label mb-2">Quanto falta pagar ao longo do tempo</div><div class="chart-wrap in">${sparkline({ values: a.series, width: 320, height: 90, color: "var(--gold)" })}</div></div></div>
        ${better ? `<p class="muted small mt-3">${icon("sparkles", { size: 14 })} Dica: pagando primeiro por <b>${sim.strategy === "avalanche" ? "menor saldo" : "maior juros"}</b> você pagaria ${formatBRL(roundMoney(a.totalInterest - other.totalInterest))} a menos em juros.</p>` : ""}`;
    };
    extraEl.addEventListener("input", debounce(run, 200));
    $("#sim-strat").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; sim.strategy = b.dataset.v; $("#sim-strat").querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b)); run(); });
    run();
  }
  const addMonthsKey = (key, n) => { const [y, m] = key.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

  // ----- cadastro / edição -----
  function openForm(item = null) {
    formSheet({
      title: item ? "Editar dívida" : "Nova dívida",
      values: item ? { name: item.name, type: item.type || "fixa", remaining: item.remaining_amount, total: item.total_amount, inst: item.installment_amount, n: item.installments_total, paid: item.installments_paid, due: item.due_day, rate: item.interest_rate }
        : { type: "fixa", paid: 0 },
      fields: [
        { key: "name", label: "Nome da dívida", type: "text", required: true, placeholder: "Ex.: Financiamento da moto", full: true, maxlength: 60 },
        { key: "type", label: "Tipo", type: "seg", options: [["fixa", "Fixa (parcela certa)"], ["variavel", "Variável (valor muda)"]] },
        { key: "remaining", label: "Quanto ainda falta pagar", type: "money", required: true, allowZero: !!item },
        { key: "total", label: "Valor original", type: "money", optional: true, hint: "Só para mostrar quanto você já pagou." },
        { key: "inst", label: "Valor da parcela", type: "money", optional: true },
        { key: "n", label: "Total de parcelas", type: "int", min: 1, max: 600, optional: true },
        { key: "paid", label: "Parcelas já pagas", type: "int", min: 0, max: 600, optional: true },
        { ...DAY_FIELD("due", "Vence todo dia", true) },
        { key: "rate", label: "Juros ao mês", type: "rate", optional: true, hint: "Ajuda o simulador a calcular." },
      ],
      submitLabel: item ? "Salvar alterações" : "Cadastrar dívida",
      onSubmit: async (v) => {
        const total = Math.max(v.total || 0, v.remaining);
        const data = {
          name: v.name, type: v.type, total_amount: total, remaining_amount: v.remaining, installment_amount: v.inst > 0 ? v.inst : null,
          installments_total: v.n || null, installments_paid: v.paid || 0, due_day: v.due || null, interest_rate: v.rate ?? null,
          status: v.remaining <= 0.004 ? "quitada" : "em_aberto",
        };
        if (item) { await patch(uid, "debts", item.id, data); toastOk(data.status === "quitada" ? "Dívida marcada como quitada 🎉" : "Alterações salvas"); if (data.status === "quitada") celebrate(); }
        else { await create(uid, "debts", data); toastOk(`Dívida “${v.name}” cadastrada`); }
      },
      onDelete: item ? async () => {
        if (!(await confirmDelete(`“${item.name}”`, "O histórico de pagamentos continua no seu extrato."))) return false;
        await deleteWithUndo(uid, "debts", item, { label: "Dívida apagada", onDone: render });
      } : null,
    });
  }

  function extraDialog(d) {
    formSheet({
      title: "Pagar valor extra", intro: `${escapeHtml(d.name)} · falta ${formatBRL(d.remaining_amount)}. O valor abate direto do saldo e entra nos seus gastos de hoje.`,
      values: { date: today },
      fields: [{ key: "amount", label: "Valor pago", type: "money", required: true }, { key: "date", label: "Data do pagamento", type: "date", required: true, max: today }],
      submitLabel: "Registrar pagamento",
      onSubmit: async (v) => {
        if (v.amount > Number(d.remaining_amount) + 0.004) { const e = new Error("x"); e.userMessage = `Esse valor passa do que falta (${formatBRL(d.remaining_amount)}).`; throw e; }
        const month = v.date.slice(0, 7);
        const ob = { id: `${payId("divida", d.id, month)}~x${Date.now().toString(36)}`, kind: "divida", refId: d.id, month, title: `Pagamento extra · ${d.name}`, category: "Dívidas", source: d, extra: true };
        const { paidOff } = await payObligation(uid, ob, { amount: v.amount, date: v.date });
        if (paidOff) { celebrate(); toastOk(`Dívida “${d.name}” quitada! 🎉`, { duration: 6000 }); } else toastOk(`${formatBRL(v.amount)} abatidos de ${d.name}`);
      },
    });
  }

  // ----- cliques -----
  view.addEventListener("click", (e) => { if (e.target.closest("[data-new]")) openForm(); });
  const debtOf = (el) => state?.debts.find((d) => d.id === el.closest("[data-id]")?.dataset.id);
  view.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "unpay") {
      const pid = b.closest("[data-pay]")?.dataset.pay; const p = state.pays.find((x) => x.id === pid); const d = state.debts.find((x) => x.id === p?.refId);
      if (p) unpayFlow(uid, { id: p.id, title: d ? d.name : "dívida" }, { onDone: render });
      return;
    }
    const d = debtOf(b);
    if (!d) return;
    if (act === "edit") openForm(d);
    else if (act === "extra") extraDialog(d);
    else if (act === "pay") { const ob = state.obs.find((o) => o.refId === d.id); if (ob) payDialog(uid, ob, { today, onDone: render }); }
  });

  await render();
  onChanged(debounce(() => render(), 250));
});
