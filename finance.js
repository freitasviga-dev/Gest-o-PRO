// Funções puras de cálculo financeiro — sem dependência de Firebase ou IA.
// Compartilhadas por todas as páginas.

export function daysLeftInMonth(today = new Date()) {
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return Math.max(lastDay - today.getDate() + 1, 1);
}

export function calcDailyBudget({
  monthlyIncome,
  extraIncomeThisMonth,
  fixedCommitmentsThisMonth,
  spentSoFarThisMonth,
  monthEndGoal,
  today = new Date(),
}) {
  const totalIncome = monthlyIncome + extraIncomeThisMonth;
  const availableForSpending = totalIncome - fixedCommitmentsThisMonth - monthEndGoal;
  const remainingBudget = Math.max(availableForSpending - spentSoFarThisMonth, 0);
  const daysLeft = daysLeftInMonth(today);
  const dailyBudget = remainingBudget / daysLeft;

  return {
    totalIncome,
    availableForSpending,
    remainingBudget,
    daysLeft,
    dailyBudget: Math.max(dailyBudget, 0),
    isNegative: availableForSpending < 0,
  };
}

export function suggestDebtStrategy(debts) {
  const open = debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0);
  const avalanche = [...open].sort((a, b) => (b.interest_rate ?? 0) - (a.interest_rate ?? 0));
  const snowball = [...open].sort((a, b) => Number(a.remaining_amount) - Number(b.remaining_amount));
  const totalRemaining = open.reduce((s, d) => s + Number(d.remaining_amount), 0);
  const totalMonthly = open.reduce((s, d) => s + Number(d.installment_amount ?? 0), 0);
  return { avalanche, snowball, totalRemaining, totalMonthly, openCount: open.length };
}

export function suggestEmergencyFund({ monthlyFixedExpenses, currentAmount, monthsToGoal = 12 }) {
  const goal = monthlyFixedExpenses * 6;
  const missing = Math.max(goal - currentAmount, 0);
  const monthlyTarget = missing / monthsToGoal;
  const progressPct = goal > 0 ? Math.min((currentAmount / goal) * 100, 100) : 0;
  return { goal, missing, monthlyTarget, progressPct };
}

export function formatBRL(value) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function firstDayOfMonthISO() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
}

export function slugify(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
