// =====================================================================
//  finance.js — TODAS as contas do app (orçamento do dia, vencimentos,
//  fatura do cartão, saúde financeira, resultado das empresas...).
//  São funções puras: recebem dados e devolvem números. Não falam com o
//  Firebase nem com a tela — por isso dá pra testar e ajustar com segurança.
// =====================================================================

import {
  addMonths, clamp, clampDay, daysInMonth, daysLeftInMonth, dayOfMonth, diffDays, monthKey,
  normalizeText, roundMoney, sum, addDays, formatBRL, monthLabel,
} from "./utils.js";

// ---------------------------------------------------------------------
// Categorias (o texto salvo no banco é o RÓTULO, ex.: "Mercado")
// ---------------------------------------------------------------------

export const EXPENSE_CATEGORIES = [
  { id: "mercado", label: "Mercado", icon: "cart", color: "#e0b45f" },
  { id: "alimentacao", label: "Alimentação", icon: "utensils", color: "#e4895a" },
  { id: "transporte", label: "Transporte", icon: "car", color: "#6aa6de" },
  { id: "moradia", label: "Moradia", icon: "house", color: "#b78ddb" },
  { id: "saude", label: "Saúde", icon: "heart", color: "#e5707f" },
  { id: "lazer", label: "Lazer", icon: "party", color: "#5fc9b0" },
  { id: "educacao", label: "Educação", icon: "book", color: "#8da2ec" },
  { id: "compras", label: "Compras", icon: "bag", color: "#dc8ab8" },
  { id: "contas", label: "Contas", icon: "bolt", color: "#e8cf55" },
  { id: "assinaturas", label: "Assinaturas", icon: "repeat", color: "#7fd1e4" },
  { id: "familia", label: "Família", icon: "users", color: "#c9a57d" },
  { id: "outros", label: "Outros", icon: "tag", color: "#a39b8c" },
];

export const FIXED_CATEGORIES = [
  { id: "aluguel", label: "Aluguel / Financiamento", short: "Aluguel", icon: "house", color: "#b78ddb" },
  { id: "luz", label: "Luz", short: "Luz", icon: "bolt", color: "#e8cf55" },
  { id: "agua", label: "Água", short: "Água", icon: "drop", color: "#6aa6de" },
  { id: "internet", label: "Internet / TV", short: "Internet", icon: "wifi", color: "#5fc9b0" },
  { id: "telefone", label: "Telefone", short: "Telefone", icon: "phone", color: "#7fd1e4" },
  { id: "escola", label: "Escola / Curso", short: "Escola", icon: "book", color: "#8da2ec" },
  { id: "saude", label: "Plano de saúde", short: "Saúde", icon: "heart", color: "#e5707f" },
  { id: "transporte", label: "Transporte / Seguro", short: "Transporte", icon: "car", color: "#e4895a" },
  { id: "assinaturas", label: "Assinaturas", short: "Assinaturas", icon: "repeat", color: "#dc8ab8" },
  { id: "outros", label: "Outros", short: "Outros", icon: "tag", color: "#a39b8c" },
];

export const COMPANY_COST_CATEGORIES = [
  "Material / Peças", "Fornecedor", "Aluguel", "Água / Luz / Internet", "Funcionário",
  "Imposto / Taxa", "Marketing", "Manutenção", "Transporte", "Outro",
];
export const COMPANY_SERVICE_CATEGORIES = ["Serviço", "Venda de produto", "Assistência", "Outro"];

export const SOURCE_LABEL = { fixa: "Despesa fixa", divida: "Dívida", cartao: "Cartão de crédito", ccusto: "Custo da empresa" };
const SOURCE_META = {
  fixa: { label: "Despesas fixas", icon: "repeat", color: "#b78ddb" },
  divida: { label: "Dívidas", icon: "scale", color: "#e5707f" },
  cartao: { label: "Cartão de crédito", icon: "card", color: "#6aa6de" },
};

/** Acha a categoria pelo rótulo ou pelo id (sem se importar com acento/maiúscula). */
export function categoryMeta(list, value) {
  const n = normalizeText(value);
  const hit = list.find((c) => normalizeText(c.label) === n || c.id === n || (c.short && normalizeText(c.short) === n));
  return hit || { id: "x", label: value || "Sem categoria", icon: "tag", color: "#a39b8c" };
}
export const expenseCategory = (v) => categoryMeta(EXPENSE_CATEGORIES, v);
export const fixedCategory = (v) => categoryMeta(FIXED_CATEGORIES, v);

// Paleta usada nos gráficos quando há muitas fatias.
export const CHART_COLORS = ["#e8c585", "#6aa6de", "#e5707f", "#5fc9b0", "#b78ddb", "#e4895a", "#8da2ec", "#dc8ab8", "#e8cf55", "#7fd1e4", "#c9a57d", "#a39b8c"];

// ---------------------------------------------------------------------
// Pagamentos / vencimentos
// ---------------------------------------------------------------------

/** Id fixo do "paguei" de um item em um mês (assim nunca duplica). */
export const payId = (kind, refId, month) => `${kind}__${refId}__${month}`;

const existsInMonth = (createdAt, month) => !createdAt || monthKey(String(createdAt).slice(0, 10)) <= month;
const purchaseDate = (p) => String(p.purchasedAt || p.createdAt || "").slice(0, 10);

/** Fecha em qual mês (da fatura) cai a compra feita em `iso`. */
export function invoiceCloseMonthFor(card, iso) {
  const closing = Number(card.closingDay) || 31;
  const pm = monthKey(iso);
  const closeDay = Math.min(closing, daysInMonth(pm));
  return Number(iso.slice(8, 10)) <= closeDay ? pm : addMonths(pm, 1);
}
/** Data de vencimento da fatura que fecha em `closeMonth`. */
export function invoiceDueDate(card, closeMonth) {
  const closing = Number(card.closingDay) || 31;
  const due = Number(card.dueDay) || 10;
  const dueMonth = due > closing ? closeMonth : addMonths(closeMonth, 1);
  return clampDay(dueMonth, due);
}
/** Parcelas de uma compra no cartão, cada uma na sua fatura. */
export function purchaseInstallments(card, p) {
  const n = Math.max(1, p.kind === "parcelada" ? Math.round(Number(p.installmentsTotal) || 1) : 1);
  const total = Number(p.totalAmount) || 0;
  const base = roundMoney(total / n);
  const first = invoiceCloseMonthFor(card, purchaseDate(p) || monthKey(new Date()) + "-01");
  const out = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const amount = i === n - 1 ? roundMoney(total - acc) : base;
    acc += amount;
    out.push({ index: i + 1, of: n, closeMonth: addMonths(first, i), amount, purchase: p });
  }
  return out;
}
/** Todas as faturas do cartão: Map(closeMonth → {amount, items}). */
export function cardInvoices(card, purchases) {
  const map = new Map();
  for (const p of purchases.filter((x) => x.cardId === card.id)) {
    for (const inst of purchaseInstallments(card, p)) {
      const cur = map.get(inst.closeMonth) || { closeMonth: inst.closeMonth, amount: 0, items: [] };
      cur.amount = roundMoney(cur.amount + inst.amount);
      cur.items.push(inst);
      map.set(inst.closeMonth, cur);
    }
  }
  return map;
}
/** Situação do cartão hoje: limite usado, fatura aberta, próxima... */
export function cardStats(card, purchases, payments, today) {
  const invoices = cardInvoices(card, purchases);
  const limit = Number(card.creditLimit) || 0;
  let used = 0;
  for (const [closeMonth, inv] of invoices) {
    if (!payments[payId("cartao", card.id, closeMonth)]) used += inv.amount;
  }
  used = roundMoney(used);
  const thisMonth = monthKey(today);
  const closeDay = Math.min(Number(card.closingDay) || 31, daysInMonth(thisMonth));
  const openClose = Number(today.slice(8, 10)) <= closeDay ? thisMonth : addMonths(thisMonth, 1);
  const closedClose = addMonths(openClose, -1);
  const get = (m) => invoices.get(m)?.amount || 0;
  const closedPaid = !!payments[payId("cartao", card.id, closedClose)];
  const openPaid = !!payments[payId("cartao", card.id, openClose)];
  return {
    limit, used, available: Math.max(limit - used, 0), pct: limit > 0 ? clamp((used / limit) * 100, 0, 999) : 0,
    openClose, openAmount: openPaid ? 0 : get(openClose), openDue: invoiceDueDate(card, openClose),
    closedClose, closedAmount: closedPaid ? 0 : get(closedClose), closedDue: invoiceDueDate(card, closedClose), closedPaid,
    nextAmount: get(addMonths(openClose, 1)), nextClose: addMonths(openClose, 1),
    bestDay: Math.min((Number(card.closingDay) || 31) + 1, 28),
    invoices,
  };
}

/**
 * Lista TUDO o que vence em `month`: despesas fixas, parcelas de dívidas, faturas
 * de cartão e (opcional) custos fixos das empresas. Cada item sabe se já foi pago.
 */
export function buildObligations({ month, today, fixedExpenses = [], debts = [], cards = [], purchases = [], payments = {}, companyCosts = [], trackingSince = "" }) {
  const out = [];
  const iso10 = (v) => (v ? String(v).slice(0, 10) : "");
  // "legacy": vencimento anterior ao momento em que o app passou a acompanhar (ou à criação do item).
  // Essas contas não viram "atrasadas" — assumimos que já foram resolvidas antes.
  const finish = (o, createdAt) => {
    const since = [trackingSince, iso10(createdAt)].filter(Boolean).sort().pop() || "";
    o.legacy = !o.paid && !!o.dueDate && !!since && o.dueDate < since;
    if (o.legacy) o.paid = true;
    o.overdue = !o.paid && !!o.dueDate && o.dueDate < today;
    o.daysUntil = o.dueDate ? diffDays(o.dueDate, today) : null;
    out.push(o);
  };

  for (const f of fixedExpenses) {
    if (f.active === false || !existsInMonth(f.createdAt, month)) continue;
    const id = payId("fixa", f.id, month);
    const pay = payments[id];
    finish({
      id, kind: "fixa", refId: f.id, month, title: f.description || "Despesa fixa", category: f.category || "Outros",
      planned: Number(f.amount) || 0, amount: pay ? Number(pay.amount) : Number(f.amount) || 0,
      dueDate: f.dueDay ? clampDay(month, f.dueDay) : null, paid: !!pay, paidAt: pay?.paidAt || null, payment: pay || null, source: f,
    }, f.createdAt);
  }

  for (const d of debts) {
    const id = payId("divida", d.id, month);
    const pay = payments[id];
    const remaining = Number(d.remaining_amount) || 0;
    const inst = Number(d.installment_amount) || 0;
    const open = d.status !== "quitada" && remaining > 0.004;
    if (!pay && !(open && inst > 0)) continue;
    if (!existsInMonth(d.createdAt, month)) continue;
    finish({
      id, kind: "divida", refId: d.id, month, title: d.name || "Dívida", category: "Dívidas",
      planned: inst, amount: pay ? Number(pay.amount) : Math.min(inst, remaining),
      dueDate: d.due_day ? clampDay(month, d.due_day) : null, paid: !!pay, paidAt: pay?.paidAt || null, payment: pay || null, source: d,
      detail: d.installments_total ? `parcela ${Math.min((d.installments_paid || 0) + (pay ? 0 : 1), d.installments_total)}/${d.installments_total}` : null,
    }, d.createdAt);
  }

  for (const c of cards) {
    if (!c.dueDay) continue;
    const closing = Number(c.closingDay) || 31;
    const closeMonth = Number(c.dueDay) > closing ? month : addMonths(month, -1);
    const inv = cardInvoices(c, purchases).get(closeMonth);
    const id = payId("cartao", c.id, closeMonth);
    const pay = payments[id];
    if (!pay && !(inv && inv.amount > 0)) continue;
    finish({
      id, kind: "cartao", refId: c.id, month, closeMonth, title: `Fatura ${c.nickname || c.bank || "cartão"}`, category: "Cartão de crédito",
      planned: inv?.amount || 0, amount: pay ? Number(pay.amount) : inv?.amount || 0,
      dueDate: invoiceDueDate(c, closeMonth), paid: !!pay, paidAt: pay?.paidAt || null, payment: pay || null, source: c,
    }, "");
  }

  for (const { company, cost } of companyCosts) {
    if (cost.active === false || !existsInMonth(cost.createdAt, month)) continue;
    const id = payId("ccusto", `${company.id}~${cost.id}`, month);
    const pay = payments[id];
    finish({
      id, kind: "ccusto", refId: `${company.id}~${cost.id}`, month, title: cost.description || "Custo fixo", category: cost.category || "Outro",
      company: { id: company.id, name: company.name, slug: company.slug }, planned: Number(cost.amount) || 0,
      amount: pay ? Number(pay.amount) : Number(cost.amount) || 0, dueDate: cost.dueDay ? clampDay(month, cost.dueDay) : null,
      paid: !!pay, paidAt: pay?.paidAt || null, payment: pay || null, source: cost,
    }, cost.createdAt);
  }

  out.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || a.title.localeCompare(b.title, "pt-BR"));
  return out;
}

export const isPersonal = (o) => o.kind !== "ccusto";

// ---------------------------------------------------------------------
// Resumo do mês (orçamento do dia, projeção, saúde financeira)
// ---------------------------------------------------------------------

/** Gastos "do dia a dia" = os lançados à mão. Os que nasceram de um "Paguei" já estão nos compromissos. */
export const isVariable = (e) => !e.source;

export function categoryBreakdown(expenses, { includeSources = false, list = EXPENSE_CATEGORIES } = {}) {
  const map = new Map();
  for (const e of expenses) {
    let meta;
    if (e.source) {
      if (!includeSources) continue;
      meta = e.source === "fixa" ? fixedCategory(e.category) : SOURCE_META[e.source] || { label: "Outros", icon: "tag", color: "#a39b8c" };
    } else meta = categoryMeta(list, e.category);
    const key = meta.label;
    const cur = map.get(key) || { label: meta.label, icon: meta.icon, color: meta.color, amount: 0, count: 0 };
    cur.amount += Number(e.amount) || 0; cur.count += 1;
    map.set(key, cur);
  }
  const total = sum([...map.values()], (x) => x.amount);
  return [...map.values()].map((x) => ({ ...x, amount: roundMoney(x.amount), pct: total > 0 ? (x.amount / total) * 100 : 0 })).sort((a, b) => b.amount - a.amount);
}

/** Dias seguidos (até hoje, ou até ontem se hoje ainda está vazio) com pelo menos 1 gasto lançado. */
export function calcStreak(dates, today) {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(cursor)) { n++; cursor = addDays(cursor, -1); }
  return n;
}

export function summarizeMonth({ today, profile = {}, expenses = [], incomes = [], obligations = [], debts = [], emergency = null, prev = null, recentDates = [] }) {
  const key = monthKey(today);
  const dim = daysInMonth(key);
  const dom = dayOfMonth(today);
  const daysLeft = daysLeftInMonth(today);
  const personal = obligations.filter(isPersonal);

  const fixedIncome = Number(profile.monthlyIncome) || 0;
  const extraIncome = roundMoney(sum(incomes, (i) => i.amount));
  const totalIncome = roundMoney(fixedIncome + extraIncome);
  const goal = Number(profile.monthEndGoal) || 0;

  const byKind = (k) => personal.filter((o) => o.kind === k);
  const tot = (list) => roundMoney(sum(list, (o) => o.amount));
  const commitments = {
    fixa: tot(byKind("fixa")), divida: tot(byKind("divida")), cartao: tot(byKind("cartao")),
    total: tot(personal), paid: tot(personal.filter((o) => o.paid)), pending: tot(personal.filter((o) => !o.paid)),
    overdue: personal.filter((o) => o.overdue), pendingCount: personal.filter((o) => !o.paid).length,
  };

  const variable = expenses.filter(isVariable);
  const spentVariable = roundMoney(sum(variable, (e) => e.amount));
  const todaySpent = roundMoney(sum(variable.filter((e) => e.spentAt === today), (e) => e.amount));
  const available = roundMoney(totalIncome - commitments.total - goal);
  const remaining = roundMoney(available - spentVariable);
  const dayBudget = Math.max(remaining + todaySpent, 0) / daysLeft;
  const todayLeft = roundMoney(dayBudget - todaySpent);

  const avgDaily = dom > 0 ? spentVariable / dom : 0;
  const projectedSpend = roundMoney(spentVariable + avgDaily * (dim - dom));
  const projectedEnd = roundMoney(totalIncome - commitments.total - projectedSpend);
  const vsGoal = roundMoney(projectedEnd - goal);

  // ----- saúde financeira (0–100) -----
  const parts = [];
  if (totalIncome > 0) {
    const allowedSoFar = Math.max(available, 0) * (dom / dim);
    let flow;
    if (available <= 0) flow = 0;
    else if (spentVariable <= 0) flow = 1;
    else flow = 1 - clamp((spentVariable / allowedSoFar - 0.8) / 0.7, 0, 1);
    parts.push({ id: "fluxo", label: "Ritmo de gastos", weight: 35, score: flow, detail: available <= 0 ? "compromissos maiores que a renda" : `${Math.round((spentVariable / Math.max(allowedSoFar, 1)) * 100)}% do ritmo planejado` });
    const c = commitments.total / totalIncome;
    parts.push({ id: "fixas", label: "Compromissos fixos", weight: 25, score: 1 - clamp((c - 0.5) / 0.4, 0, 1), detail: `${Math.round(c * 100)}% da renda` });
  }
  const openDebts = debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0.004);
  if (openDebts.length === 0) parts.push({ id: "dividas", label: "Dívidas", weight: 20, score: 1, detail: "sem dívidas abertas" });
  else if (totalIncome > 0) {
    const load = sum(openDebts, (d) => d.installment_amount) / totalIncome;
    const penalty = 0.15 * personal.filter((o) => o.kind === "divida" && o.overdue).length;
    parts.push({ id: "dividas", label: "Dívidas", weight: 20, score: Math.max(1 - clamp((load - 0.1) / 0.3, 0, 1) - penalty, 0), detail: `${Math.round(load * 100)}% da renda em parcelas` });
  }
  const essential = commitments.fixa + commitments.divida;
  const efCur = Number(emergency?.currentAmount) || 0;
  const efGoal = Number(emergency?.goalAmount) || 0;
  if (essential > 0) {
    const months = efCur / essential;
    parts.push({ id: "reserva", label: "Reserva de emergência", weight: 20, score: clamp(months / 6, 0, 1), detail: `cobre ${months.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mês(es)` });
  } else if (efGoal > 0) parts.push({ id: "reserva", label: "Reserva de emergência", weight: 20, score: clamp(efCur / efGoal, 0, 1), detail: `${Math.round(clamp(efCur / efGoal, 0, 1) * 100)}% da meta` });
  const wsum = sum(parts, (p) => p.weight);
  // com um único item ("sem dívidas") ainda não há o que avaliar: conta nova não pode começar com nota 100
  const score = wsum > 0 && parts.length >= 2 ? Math.round((sum(parts, (p) => p.weight * p.score) / wsum) * 100) : null;
  const label = score == null ? "—" : score >= 80 ? "Excelente" : score >= 60 ? "Boa" : score >= 40 ? "Atenção" : "Crítica";

  return {
    key, today, dayOfMonth: dom, daysInMonth: dim, daysLeft,
    income: { fixed: fixedIncome, extra: extraIncome, total: totalIncome }, goal, commitments,
    spent: { variable: spentVariable, today: todaySpent, count: variable.length, byCategory: categoryBreakdown(variable), all: roundMoney(sum(expenses, (e) => e.amount)) },
    budget: { available, remaining, dayBudget: roundMoney(dayBudget), todayLeft, isNegative: available < 0, overspent: remaining < 0 },
    projection: { avgDaily: roundMoney(avgDaily), projectedSpend, projectedEnd, vsGoal, reliable: dom >= 4 },
    health: { score, label, parts },
    streak: calcStreak(recentDates, today),
    prev, hasIncome: totalIncome > 0,
  };
}

/** Compara o gasto do dia a dia até o mesmo dia do mês passado. */
export function compareWithPrevious({ today, expenses, prevExpenses }) {
  const dom = dayOfMonth(today);
  const cur = sum(expenses.filter(isVariable), (e) => e.amount);
  const prev = sum(prevExpenses.filter(isVariable).filter((e) => Number(String(e.spentAt).slice(8, 10)) <= dom), (e) => e.amount);
  return { cur: roundMoney(cur), prev: roundMoney(prev), pct: prev > 0 ? ((cur - prev) / prev) * 100 : null };
}

// ---------------------------------------------------------------------
// Dívidas
// ---------------------------------------------------------------------

export function suggestDebtStrategy(debts) {
  const open = debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0.004);
  const avalanche = [...open].sort((a, b) => (Number(b.interest_rate) || 0) - (Number(a.interest_rate) || 0) || Number(a.remaining_amount) - Number(b.remaining_amount));
  const snowball = [...open].sort((a, b) => Number(a.remaining_amount) - Number(b.remaining_amount));
  return {
    open, avalanche, snowball, openCount: open.length,
    totalRemaining: roundMoney(sum(open, (d) => d.remaining_amount)),
    totalMonthly: roundMoney(sum(open, (d) => d.installment_amount)),
  };
}

/**
 * Simula mês a mês até quitar tudo. `extra` = quanto a mais por mês você consegue colocar.
 * Quando uma dívida acaba, a parcela dela vai para a próxima (efeito bola de neve).
 */
export function simulatePayoff(debts, { extra = 0, strategy = "avalanche", startMonth = monthKey(new Date()) } = {}) {
  let list = debts
    .filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0.004)
    .map((d) => ({ id: d.id, name: d.name, balance: Number(d.remaining_amount), rate: (Number(d.interest_rate) || 0) / 100, min: Number(d.installment_amount) || 0 }));
  if (!list.length) return { months: 0, totalInterest: 0, totalPaid: 0, order: [], series: [0], neverPaid: false, endMonth: startMonth };
  const budget = sum(list, (d) => d.min) + Math.max(Number(extra) || 0, 0);
  if (budget <= 0) return { months: null, totalInterest: 0, totalPaid: 0, order: [], series: [], neverPaid: true, endMonth: null };
  const order = [];
  const series = [roundMoney(sum(list, (d) => d.balance))];
  let month = 0, interest = 0, paid = 0;
  while (list.some((d) => d.balance > 0.004) && month < 600) {
    month++;
    for (const d of list) { if (d.balance > 0) { const i = d.balance * d.rate; d.balance += i; interest += i; } }
    let pool = budget;
    const live = () => list.filter((d) => d.balance > 0.004);
    for (const d of live()) { const p = Math.min(d.min, d.balance, pool); d.balance -= p; pool -= p; paid += p; }
    const prio = strategy === "snowball" ? (a, b) => a.balance - b.balance : (a, b) => b.rate - a.rate || a.balance - b.balance;
    for (const d of live().sort(prio)) { if (pool <= 0) break; const p = Math.min(d.balance, pool); d.balance -= p; pool -= p; paid += p; }
    for (const d of list) if (d.balance <= 0.004 && !order.find((o) => o.id === d.id)) { d.balance = 0; order.push({ id: d.id, name: d.name, month }); }
    series.push(roundMoney(sum(list, (d) => d.balance)));
  }
  const stuck = list.some((d) => d.balance > 0.004);
  return { months: stuck ? null : month, totalInterest: roundMoney(interest), totalPaid: roundMoney(paid), order, series, neverPaid: stuck, endMonth: stuck ? null : addMonths(startMonth, month) };
}

// ---------------------------------------------------------------------
// Reserva de emergência
// ---------------------------------------------------------------------

export function suggestEmergencyFund({ monthlyEssential, currentAmount = 0, months = 6, horizonMonths = 12 }) {
  const goal = roundMoney(monthlyEssential * months);
  const missing = Math.max(roundMoney(goal - currentAmount), 0);
  return {
    goal, missing, monthlyTarget: roundMoney(missing / Math.max(horizonMonths, 1)),
    progressPct: goal > 0 ? clamp((currentAmount / goal) * 100, 0, 100) : 0,
    coverage: monthlyEssential > 0 ? currentAmount / monthlyEssential : 0,
  };
}
export function monthsToReach({ current, goal, monthly }) {
  const missing = goal - current;
  if (missing <= 0) return 0;
  if (!(monthly > 0)) return null;
  return Math.ceil(missing / monthly);
}

// ---------------------------------------------------------------------
// "Posso comprar?" — simulador local (substitui a IA, sem custo nenhum)
// ---------------------------------------------------------------------

export function simulatePurchase({ amount, installments = 1, method = "avista", cardStat = null, card = null, summary, today, reserve = 0 }) {
  const lines = [];
  const n = Math.max(1, Math.round(installments) || 1);
  const per = roundMoney(amount / n);
  const b = summary.budget;
  const daysLeft = summary.daysLeft;
  let verdict = "ok";
  const bump = (v) => { if (v === "no" || (v === "warn" && verdict === "ok")) verdict = v; };
  let newDay = b.dayBudget;

  if (!(amount > 0)) return { verdict: "info", title: "Digite o valor da compra", lines: [], newDayBudget: b.dayBudget };

  if (method === "avista") {
    const newRemaining = roundMoney(b.remaining - amount);
    newDay = Math.max(newRemaining, 0) / daysLeft;
    if (newRemaining < 0) {
      bump("no");
      lines.push({ ok: false, text: `Passa ${formatBRL(-newRemaining)} do que sobra no mês para gastar (${formatBRL(Math.max(b.remaining, 0))}).` });
      if (reserve >= -newRemaining) lines.push({ ok: null, text: "Dá para cobrir com a reserva, mas isso tira segurança — melhor evitar." });
    } else if (b.remaining > 0 && amount > b.remaining * 0.5) {
      bump("warn");
      lines.push({ ok: null, text: `Consome ${Math.round((amount / b.remaining) * 100)}% do que ainda pode gastar no mês.` });
    } else lines.push({ ok: true, text: "Cabe no seu orçamento do mês." });
    if (newRemaining >= 0) lines.push({ ok: null, text: `Seu orçamento por dia cai de ${formatBRL(b.dayBudget)} para ${formatBRL(newDay)}.` });
  } else {
    if (cardStat && amount > cardStat.available + 0.004) {
      bump("no");
      lines.push({ ok: false, text: `Limite disponível é só ${formatBRL(cardStat.available)} — a compra não passa.` });
    } else if (cardStat) lines.push({ ok: true, text: `Cabe no limite (sobram ${formatBRL(cardStat.available - amount)}).` });
    const firstClose = card ? invoiceCloseMonthFor(card, today) : addMonths(monthKey(today), 1);
    const firstDue = card ? monthKey(invoiceDueDate(card, firstClose)) : addMonths(firstClose, 1);
    const lastDue = addMonths(firstDue, n - 1);
    lines.push({ ok: null, text: n > 1 ? `${n}x de ${formatBRL(per)}, de ${monthLabel(firstDue, { short: true })} a ${monthLabel(lastDue, { short: true })}.` : `Cai na fatura que vence em ${monthLabel(firstDue, { short: true })}.` });
    if (firstDue === monthKey(today)) {
      const newRemaining = roundMoney(b.remaining - per);
      newDay = Math.max(newRemaining, 0) / daysLeft;
      if (newRemaining < 0) { bump("no"); lines.push({ ok: false, text: `A 1ª parcela já pesa neste mês e passa ${formatBRL(-newRemaining)} do orçamento.` }); }
    } else lines.push({ ok: true, text: "Não pesa no orçamento deste mês — só nos próximos." });
    const monthlyFree = Math.max(b.available, 0);
    if (monthlyFree > 0) {
      const share = per / monthlyFree;
      if (share > 0.3) { bump("warn"); lines.push({ ok: false, text: `Cada parcela ocupa ${Math.round(share * 100)}% do que você tem livre por mês.` }); }
      else lines.push({ ok: true, text: `Cada parcela ocupa ${Math.round(share * 100)}% do que sobra por mês — tranquilo.` });
    } else { bump("no"); lines.push({ ok: false, text: "Seu mês já está sem folga — parcelar vai agravar." }); }
  }
  const title = verdict === "ok" ? "Pode comprar" : verdict === "warn" ? "Dá, mas com cuidado" : "Melhor não agora";
  return { verdict, title, lines, newDayBudget: roundMoney(newDay), perInstallment: per };
}

// ---------------------------------------------------------------------
// Empresas (bruto, custo, líquido...)
// ---------------------------------------------------------------------

const effectiveDate = (e) => (e.paid === false ? null : String(e.paidAt || e.entryDate || "").slice(0, 10));

/**
 * Resultado da empresa no período. `month` = "2026-12" (ou null para tudo).
 *  Bruto   = serviços/vendas JÁ RECEBIDOS
 *  Custo   = material embutido nos serviços + despesas lançadas
 *  Líquido = Bruto − Custo
 *  Saldo   = Líquido − salários − retiradas
 */
export function summarizeCompany({ entries = [], month = null, partners = [], fixedCosts = [], company = {} }) {
  const inPeriod = (iso) => !!iso && (!month || iso.slice(0, 7) === month);
  const receitas = entries.filter((e) => e.type === "receita");
  const recebidas = receitas.filter((e) => inPeriod(effectiveDate(e)));
  const aReceberList = receitas.filter((e) => e.paid === false);
  const despesas = entries.filter((e) => e.type === "despesa" && inPeriod(String(e.entryDate).slice(0, 10)));
  const salariosL = entries.filter((e) => e.type === "salario" && inPeriod(String(e.entryDate).slice(0, 10)));
  const retiradasL = entries.filter((e) => e.type === "retirada_socio" && inPeriod(String(e.entryDate).slice(0, 10)));

  const bruto = roundMoney(sum(recebidas, (e) => e.amount));
  const materialEmbutido = roundMoney(sum(recebidas, (e) => e.materialCost));
  const custoDespesas = roundMoney(sum(despesas, (e) => e.amount));
  const custo = roundMoney(materialEmbutido + custoDespesas);
  const liquido = roundMoney(bruto - custo);
  const salarios = roundMoney(sum(salariosL, (e) => e.amount));
  const retiradas = roundMoney(sum(retiradasL, (e) => e.amount));
  const saldoFinal = roundMoney(liquido - salarios - retiradas);
  const distribuivel = roundMoney(liquido - salarios);
  const servicos = recebidas.length;

  const cats = new Map();
  if (materialEmbutido > 0) cats.set("Material dos serviços", materialEmbutido);
  for (const e of despesas) cats.set(e.category || "Outro", roundMoney((cats.get(e.category || "Outro") || 0) + Number(e.amount)));
  const costByCategory = [...cats.entries()].map(([label, amount], i) => ({ label, amount, color: CHART_COLORS[i % CHART_COLORS.length], pct: custo > 0 ? (amount / custo) * 100 : 0 })).sort((a, b) => b.amount - a.amount).map((x, i) => ({ ...x, color: CHART_COLORS[i % CHART_COLORS.length] }));

  const groups = new Map();
  for (const e of recebidas) {
    const k = normalizeText(e.description) || "(sem descrição)";
    const g = groups.get(k) || { name: e.description || "(sem descrição)", count: 0, bruto: 0, material: 0 };
    g.count++; g.bruto += Number(e.amount) || 0; g.material += Number(e.materialCost) || 0;
    groups.set(k, g);
  }
  const topServices = [...groups.values()].map((g) => ({ ...g, bruto: roundMoney(g.bruto), material: roundMoney(g.material), lucro: roundMoney(g.bruto - g.material) })).sort((a, b) => b.lucro - a.lucro);

  const daily = {};
  for (const e of recebidas) { const d = effectiveDate(e); daily[d] = roundMoney((daily[d] || 0) + Number(e.amount)); }

  const fixedMonthly = roundMoney(sum(fixedCosts.filter((f) => f.active !== false), (f) => f.amount));
  const split = partners.map((p) => ({ name: p.name, pct: Number(p.percentage) || 0, amount: roundMoney(Math.max(distribuivel, 0) * ((Number(p.percentage) || 0) / 100)) }));
  const goal = Number(company.revenueGoal) || 0;

  return {
    bruto, materialEmbutido, custoDespesas, custo, liquido, salarios, retiradas, saldoFinal, distribuivel,
    margem: bruto > 0 ? (liquido / bruto) * 100 : null, servicos,
    ticket: servicos ? roundMoney(bruto / servicos) : 0, lucroPorServico: servicos ? roundMoney((bruto - materialEmbutido) / servicos) : 0,
    aReceber: roundMoney(sum(aReceberList, (e) => e.amount)), aReceberList,
    costByCategory, topServices, daily, fixedMonthly, split,
    goal, goalPct: goal > 0 ? (bruto / goal) * 100 : null,
    coverageMonths: fixedMonthly > 0 && Number(company.workingCapital) > 0 ? Number(company.workingCapital) / fixedMonthly : null,
    lists: { recebidas, despesas, salarios: salariosL, retiradas: retiradasL },
  };
}
