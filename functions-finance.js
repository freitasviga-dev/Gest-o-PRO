// Mesmas funções puras de cálculo financeiro do front-end (finance.js),
// em CommonJS, para serem usadas dentro das Cloud Functions.

function daysLeftInMonth(today = new Date()) {
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return Math.max(lastDay - today.getDate() + 1, 1);
}

function calcDailyBudget({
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

function suggestDebtStrategy(debts) {
  const open = debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0);
  const totalRemaining = open.reduce((s, d) => s + Number(d.remaining_amount), 0);
  const totalMonthly = open.reduce((s, d) => s + Number(d.installment_amount || 0), 0);
  return { totalRemaining, totalMonthly, openCount: open.length };
}

function suggestEmergencyFund({ monthlyFixedExpenses, currentAmount, monthsToGoal = 12 }) {
  const goal = monthlyFixedExpenses * 6;
  const missing = Math.max(goal - currentAmount, 0);
  const monthlyTarget = missing / monthsToGoal;
  return { goal, missing, monthlyTarget };
}

function formatBRL(value) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

module.exports = { calcDailyBudget, suggestDebtStrategy, suggestEmergencyFund, formatBRL };
