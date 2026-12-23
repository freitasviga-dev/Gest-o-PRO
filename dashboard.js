// =====================================================================
//  dashboard.js — o Painel: quanto posso gastar hoje, contas a vencer,
//  saúde financeira, categorias e últimos lançamentos.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { donut, ring, dayBars } from "./charts.js";
import { loadContext, loadMonth, listRange, onChanged } from "./data.js";
import { cardStats, summarizeMonth, compareWithPrevious, isVariable } from "./finance.js";
import { buildInsights, firstSteps } from "./insights.js";
import { statCard, insightCard, legend, entryRow, obligationRow, emptyState } from "./views.js";
import { payDialog, deleteExpenseSmart, deleteWithUndo, bindRowActions } from "./actions.js";
import { openQuickAdd } from "./quickadd.js";
import { countUp, animateIn, staggerIn } from "./ui.js";
import {
  addMonths, cap, dayOfMonth, daysInMonth, debounce, escapeHtml, firstName, formatBRL, formatCompact, greetingFor, monthEnd, monthKey,
  monthLabel, monthStart, plural, WEEKDAYS_LONG, weekdayOf,
} from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);

requireAuth(async (user, { today, nowHour }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today), prev = addMonths(cur, -1), next = addMonths(cur, 1);
  let current = null, busy = false, again = false, firstPaint = true;

  async function load() {
    const [ctx, month, prevExpenses] = await Promise.all([
      loadContext(uid, today),
      loadMonth(uid, cur),
      listRange(uid, "expenses", "spentAt", monthStart(prev), monthEnd(prev)),
    ]);
    return { ...ctx, ...month, prevExpenses };
  }

  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { paint(await load()); } catch (e) { console.error(e); if (firstPaint) throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  function paint(d) {
    const { profile, plan, expenses, incomes, prevExpenses } = d;
    const obCur = d.obligations(cur);
    const obPrev = d.obligations(prev).filter((o) => !o.paid && o.overdue);
    const obNext = d.obligations(next).filter((o) => !o.paid && o.daysUntil != null && o.daysUntil <= 10);
    const watch = [...obPrev, ...obCur, ...obNext];
    const stats = Object.fromEntries(plan.cards.map((c) => [c.id, cardStats(c, plan.purchases, plan.payments, today)]));
    const recentDates = [...expenses, ...prevExpenses].filter(isVariable).map((e) => e.spentAt);
    const s = summarizeMonth({ today, profile, expenses, incomes, obligations: obCur, debts: plan.debts, emergency: plan.emergency, recentDates });
    const comparison = compareWithPrevious({ today, expenses, prevExpenses });
    const insights = buildInsights({ summary: s, obligations: watch, debts: plan.debts, cards: plan.cards, cardStats: stats, emergency: plan.emergency, comparison, today, nowHour });
    const steps = firstSteps({
      profile, fixedCount: plan.fixedExpenses.length, expenseCount: expenses.length + prevExpenses.length, debtCount: plan.debts.length,
      companyCount: plan.companies.length, notif: !!profile.notifDailyEnabled && (profile.fcmTokens || []).length > 0,
    });

    const pendingList = watch.filter((o) => !o.paid).sort((a, b) => (b.overdue - a.overdue) || (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    const recent = [
      ...expenses.map((e) => ({ item: e, income: false, sort: `${e.spentAt}|${e.createdAt || ""}` })),
      ...incomes.map((i) => ({ item: i, income: true, sort: `${i.receivedAt}|${i.createdAt || ""}` })),
    ].sort((a, b) => b.sort.localeCompare(a.sort)).slice(0, 8);
    current = { watch, recent, expenses, incomes };

    // ---- cabeçalho ----
    const name = firstName(profile.fullName || user.displayName);
    const monthName = monthLabel(cur, { withYear: false }).toLowerCase();
    $("#d-date").textContent = `${cap(WEEKDAYS_LONG[weekdayOf(today)])}, ${dayOfMonth(today)} de ${monthName}`;
    $("#d-hello").textContent = `${greetingFor(nowHour)}${name ? ", " + name : ""}`;
    $("#d-sub").textContent = s.hasIncome
      ? `Faltam ${s.daysLeft} ${plural(s.daysLeft, "dia", "dias")} para fechar ${monthName}${s.commitments.pendingCount ? ` · ${s.commitments.pendingCount} ${plural(s.commitments.pendingCount, "conta", "contas")} a pagar (${formatBRL(s.commitments.pending)})` : " · todas as contas do mês pagas"}.`
      : "Vamos deixar tudo pronto para você saber quanto pode gastar por dia.";
    $("#head-actions").innerHTML = `${s.streak > 1 ? `<span class="streak" title="Dias seguidos anotando seus gastos">🔥 ${s.streak} dias seguidos</span>` : ""}<button class="btn btn-primary hide-sm" type="button" data-quick="gasto">${icon("plus", { size: 18, stroke: 2.4 })} Lançar</button>`;

    // ---- hero: hoje ----
    const perDay = Array.from({ length: daysInMonth(cur) }, (_, i) => {
      const day = `${cur}-${String(i + 1).padStart(2, "0")}`;
      return expenses.filter((e) => isVariable(e) && e.spentAt === day).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    });
    const usedPct = s.budget.dayBudget > 0 ? Math.min((s.spent.today / s.budget.dayBudget) * 100, 100) : s.spent.today > 0 ? 100 : 0;
    const tone = s.budget.todayLeft < 0 ? "neg" : usedPct > 80 ? "warn" : "";
    let hero;
    if (!s.hasIncome) {
      hero = `<div class="card hero tilt o" style="--o:0"><div class="deco"><div class="coin-bg"></div></div><div class="hero-empty z1"><div class="ico">${icon("target", { size: 34 })}</div>
        <div><h2 style="font-size:1.6rem">Vamos descobrir quanto você pode gastar por dia</h2><p class="muted mt-2" style="max-width:34rem">Informe sua renda do mês e quanto quer que sobre no final. Eu desconto suas contas fixas, dívidas e faturas e calculo o seu orçamento diário.</p>
        <div class="row mt-3"><a class="btn btn-primary" href="configuracoes.html#renda">${icon("wallet", { size: 18 })} Informar minha renda</a><button class="btn btn-secondary" type="button" data-quick="gasto">Lançar um gasto</button></div></div></div></div>`;
    } else if (s.budget.isNegative) {
      hero = `<div class="card hero tilt o" style="--o:0"><div class="deco"><div class="coin-bg"></div></div>
        <div class="hero-label z1">${icon("warning", { size: 18 })} Seu mês está no vermelho</div>
        <div class="hero-value z3 neg money" data-count="${s.budget.available}">${formatBRL(s.budget.available)}</div>
        <p class="muted z1" style="max-width:38rem">Seus compromissos (${formatBRL(s.commitments.total)}) somados à meta de sobra (${formatBRL(s.goal)}) passam da sua renda (${formatBRL(s.income.total)}). Reduza a meta ou revise as despesas.</p>
        <div class="row mt-3 z2"><a class="btn btn-primary" href="configuracoes.html#renda">Ajustar renda e meta</a><a class="btn btn-secondary" href="agenda.html">Ver compromissos</a></div></div>`;
    } else {
      const left = s.budget.todayLeft;
      const label = left < 0 ? "Hoje você passou do orçamento em" : "Hoje você ainda pode gastar";
      hero = `<div class="card hero tilt o" style="--o:0"><div class="deco"><div class="coin-bg"></div></div>
        <div class="hero-label z1">${icon("target", { size: 18 })} ${label}</div>
        <div class="hero-value z3 money ${left < 0 ? "neg" : ""}" data-count="${Math.abs(left)}">${formatBRL(Math.abs(left))}</div>
        <div class="muted small z1">${s.budget.remaining < 0 ? "Você já usou todo o dinheiro livre do mês." : `Orçamento de hoje: <b class="money">${formatBRL(s.budget.dayBudget)}</b> · já gastou <b class="money">${formatBRL(s.spent.today)}</b>`}</div>
        <div class="progress ${tone} z1 mt-3"><i data-w="${usedPct.toFixed(1)}"></i></div>
        <div class="hero-meta z2">
          <div><b class="money ${s.budget.remaining < 0 ? "neg" : ""}">${formatBRL(s.budget.remaining)}</b><span>livre até o fim do mês</span></div>
          <div><b class="money ${s.projection.reliable ? (s.projection.vsGoal < 0 ? "neg" : "pos") : ""}">${s.projection.reliable ? formatBRL(s.projection.projectedEnd) : "—"}</b><span>${s.projection.reliable ? "previsão de sobra" : "previsão em alguns dias"}</span></div>
          <div><b>${s.daysLeft} ${plural(s.daysLeft, "dia", "dias")}</b><span>para fechar o mês</span></div>
        </div>
        <div class="hero-bars z1" title="Gasto por dia neste mês">${dayBars({ values: perDay, today: dayOfMonth(today) - 1 })}</div></div>`;
    }

    // atalhos rápidos
    const quick = `<div class="o" style="--o:1"><div class="chip-row" aria-label="Lançamento rápido">${[
      ["gasto", "arrowUp", "Gasto"], ["renda", "arrowDown", "Renda"], ["fixa", "repeat", "Despesa fixa"], ["divida", "scale", "Dívida"], ["empresa", "building", "Empresa"], ["cartao", "card", "Compra no cartão"],
    ].map(([k, ic, l]) => `<button class="chip" type="button" data-quick="${k}">${icon(ic, { size: 16 })}${l}</button>`).join("")}</div></div>`;

    // ---- indicadores ----
    const trend = comparison.pct == null ? "" : `<span class="trend ${comparison.pct > 5 ? "up" : comparison.pct < -5 ? "down" : ""}">${comparison.pct > 0 ? "↑" : comparison.pct < 0 ? "↓" : "="} ${Math.abs(Math.round(comparison.pct))}%</span> vs. mês passado`;
    const goalPart = s.goal > 0
      ? (s.projection.reliable ? (s.projection.vsGoal >= 0 ? `<span class="pos">Vai bater a meta</span>` : `<span class="neg">Faltam ${formatBRL(-s.projection.vsGoal)} p/ a meta</span>`) : "Meta definida")
      : `<a class="gold" href="configuracoes.html#renda">Definir meta</a>`;
    const stat = `<div class="o stats-wrap" style="--o:3"><div class="stats-grid">
      ${statCard({ icon: "wallet", tone: "pos", label: "Renda do mês", value: `<span data-count="${s.income.total}">${formatBRL(s.income.total)}</span>`, hint: s.income.extra > 0 ? `inclui ${formatBRL(s.income.extra)} extras` : s.hasIncome ? "renda fixa" : '<a class="gold" href="configuracoes.html#renda">Informar renda</a>' })}
      ${statCard({ icon: "calendar", tone: "info", label: "Compromissos do mês", value: `<span data-count="${s.commitments.total}">${formatBRL(s.commitments.total)}</span>`, hint: `${formatBRL(s.commitments.paid)} pagos · ${formatBRL(s.commitments.pending)} a pagar` })}
      ${statCard({ icon: "cart", tone: "neg", label: "Gastos do dia a dia", value: `<span data-count="${s.spent.variable}">${formatBRL(s.spent.variable)}</span>`, hint: trend || `${s.spent.count} ${plural(s.spent.count, "lançamento", "lançamentos")}` })}
      ${statCard({ icon: "target", label: "Meta de sobra", value: `<span data-count="${s.goal}">${formatBRL(s.goal)}</span>`, hint: goalPart })}
    </div></div>`;

    // ---- vencimentos ----
    const hasPlan = plan.fixedExpenses.length + plan.debts.length + plan.cards.length + plan.companyCosts.length > 0;
    const shown = pendingList.slice(0, 6);
    const due = `<div class="card o" style="--o:4"><div class="card-title"><h2>${icon("calendar", { size: 20 })} Próximos vencimentos</h2><a class="card-link" href="agenda.html">Agenda ${icon("chevronRight", { size: 14 })}</a></div>
      ${shown.length ? `<div class="list" id="due-list">${shown.map((o) => obligationRow(o, { today })).join("")}</div>${pendingList.length > shown.length ? `<a class="card-link mt-3" href="agenda.html">+ ${pendingList.length - shown.length} ${plural(pendingList.length - shown.length, "conta", "contas")} na agenda ${icon("chevronRight", { size: 14 })}</a>` : ""}`
        : hasPlan ? emptyState({ icon: "check", title: "Tudo em dia por enquanto", text: "Nenhuma conta pendente nos próximos dias. Que beleza!" })
          : emptyState({ icon: "repeat", title: "Cadastre suas contas fixas", text: "Aluguel, luz, água, internet… eu te aviso antes de cada vencimento.", action: '<button class="btn btn-primary" type="button" data-quick="fixa">Adicionar despesa fixa</button>' })}</div>`;

    // ---- conselhos ----
    const top = insights.slice(0, 3);
    const adv = `<div class="card o" style="--o:5"><div class="card-title"><h2>${icon("sparkles", { size: 20 })} Conselheiro</h2><a class="card-link" href="assistente.html">Ver tudo ${icon("chevronRight", { size: 14 })}</a></div>
      <div class="insights" id="insights">${top.length ? top.map(insightCard).join("") : emptyState({ icon: "sparkles", title: "Sem alertas por enquanto", text: "Lance seus gastos e eu começo a dar dicas personalizadas." })}</div></div>`;

    // ---- saúde financeira ----
    const sc = s.health.score;
    const hc = sc == null ? null : sc >= 80 ? ["#8ae6c1", "#3fb68b"] : sc >= 60 ? ["var(--gold-strong)", "var(--gold)"] : sc >= 40 ? ["#f5cf7a", "#e9b44f"] : ["#ff9a8c", "#ef6b5b"];
    const partTone = (v) => (v >= 0.8 ? "pos" : v >= 0.5 ? "" : v >= 0.3 ? "warn" : "neg");
    const health = `<div class="card o" style="--o:6"><div class="card-title"><h2>${icon("heart", { size: 20 })} Saúde financeira</h2></div>
      ${sc == null ? emptyState({ icon: "heart", title: "Ainda sem dados", text: "Informe sua renda e cadastre suas contas para eu calcular a sua nota." })
        : `<div class="center" style="max-width:190px;margin:0 auto"><div class="chart-wrap">${ring({ value: sc, size: 190, thickness: 15, from: hc[0], to: hc[1], top: String(sc), bottom: s.health.label })}</div></div>
          <div class="parts">${s.health.parts.map((p) => `<div class="part"><div class="between"><span>${escapeHtml(p.label)}</span><span>${escapeHtml(p.detail)}</span></div><div class="progress ${partTone(p.score)}"><i data-w="${Math.round(p.score * 100)}"></i></div></div>`).join("")}</div>`}</div>`;

    // ---- categorias ----
    const cats = s.spent.byCategory;
    const catCard = `<div class="card o" style="--o:7"><div class="card-title"><h2>${icon("pie", { size: 20 })} Para onde foi seu dinheiro</h2><a class="card-link" href="relatorios.html">Relatórios ${icon("chevronRight", { size: 14 })}</a></div>
      ${cats.length ? `<div style="max-width:210px;margin:0 auto"><div class="chart-wrap">${donut({ data: cats.map((c) => ({ label: c.label, value: c.amount, color: c.color })), size: 210, thickness: 28, centerTop: formatCompact(s.spent.variable), centerBottom: "no mês" })}</div></div>${legend(cats, { max: 6 })}`
        : emptyState({ icon: "pie", title: "Nada lançado neste mês", text: "Quando você anotar gastos, eles aparecem aqui por categoria.", action: '<button class="btn btn-primary" type="button" data-quick="gasto">Lançar o primeiro gasto</button>' })}</div>`;

    // ---- últimos lançamentos ----
    const rec = `<div class="card o" style="--o:8"><div class="card-title"><h2>${icon("list", { size: 20 })} Últimos lançamentos</h2><a class="card-link" href="extrato.html">Extrato completo ${icon("chevronRight", { size: 14 })}</a></div>
      ${recent.length ? `<div class="list" id="recent-list">${recent.map(({ item, income }) => entryRow(item, { today, income, edit: !item.source && item.source !== "empresa", del: true })).join("")}</div>`
        : emptyState({ icon: "list", title: "Nenhum lançamento ainda", text: "Toque no botão + para anotar seu primeiro gasto ou renda.", action: '<button class="btn btn-primary" type="button" data-quick="gasto">Lançar agora</button>' })}</div>`;

    // ---- primeiros passos ----
    const stepsCard = steps.requiredDone ? "" : `<div class="card o" style="--o:2"><div class="card-title"><h2>${icon("flame", { size: 20 })} Primeiros passos</h2><span class="badge gold">${steps.doneCount}/${steps.total}</span></div>
      <div class="progress"><i data-w="${Math.round((steps.doneCount / steps.total) * 100)}"></i></div>
      <div class="steps mt-3">${steps.items.map((i) => `${i.quick ? `<button type="button" data-quick="${i.quick}"` : `<a href="${i.href}"`} class="step ${i.done ? "done" : ""}" style="text-align:left;background:none;border:0;width:100%"><span class="bullet">${icon("check", { size: 14, stroke: 3 })}</span><span>${escapeHtml(i.label)}${i.optional ? ' <small class="faint">(opcional)</small>' : ""}</span>${i.quick ? "</button>" : "</a>"}`).join("")}</div></div>`;

    view.innerHTML = `<div class="dash"><div class="stack">${hero}${quick}${stepsCard}${stat}${adv}${rec}</div><div class="stack">${due}${health}${catCard}</div></div>`;
    // (a ordem no celular é controlada pelo --o de cada bloco)

    // ---- animações ----
    if (firstPaint) {
      staggerIn(view.querySelector(".dash > .stack"));
      view.querySelectorAll("[data-count]").forEach((el) => { const v = Number(el.dataset.count); el.dataset.v = "0"; countUp(el, v, { duration: 1000 }); });
      animateIn(view);
    } else {
      view.querySelectorAll(".chart").forEach((c) => c.classList.add("in"));
      view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = Math.max(0, Math.min(100, Number(e.dataset.w) || 0)) + "%"; });
    }
    firstPaint = false;
  }

  // ---- cliques nas listas ----
  const recentEntry = (id) => current?.recent.find((r) => r.item.id === id);
  bindRowActions(view, {
    pay: (id) => { const ob = current?.watch.find((o) => o.id === id); if (ob) payDialog(uid, ob, { today, onDone: render }); },
    del: (id) => {
      const entry = recentEntry(id);
      if (!entry) return;
      if (entry.income) deleteWithUndo(uid, "incomes", entry.item, { label: "Renda apagada", onDone: render });
      else deleteExpenseSmart(uid, entry.item, { onDone: render });
    },
    edit: (id) => {
      const entry = recentEntry(id);
      if (!entry) return;
      const it = entry.item;
      openQuickAdd(entry.income ? "renda" : "gasto", { edit: { kind: entry.income ? "income" : "expense", id: it.id, amount: it.amount, category: it.category, description: it.description, date: entry.income ? it.receivedAt : it.spentAt } });
    },
  });

  await render();
  onChanged(debounce(() => render(), 250));
});
