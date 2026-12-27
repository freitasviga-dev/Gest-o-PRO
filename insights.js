// =====================================================================
//  insights.js — o "Conselheiro automático".
//  Lê os números do app e escreve conselhos em português, SEM usar IA
//  paga: são regras simples. Para criar um conselho novo, copie um bloco
//  `push({...})` abaixo e mude a condição e o texto.
// =====================================================================

import { formatBRL, formatPct, plural, monthLabel, relativeDay, formatDateShort } from "./utils.js";
import { isPersonal } from "./finance.js";

const WEIGHT = { danger: 100, warn: 60, info: 30, good: 10 };

export function buildInsights({ summary: s, obligations = [], debts = [], cards = [], cardStats = {}, emergency = null, comparison = null, today, nowHour = 12 }) {
  const out = [];
  const push = (i) => out.push({ weight: WEIGHT[i.level] + (i.bonus || 0), ...i });

  if (!s.hasIncome) {
    push({ id: "sem-renda", level: "info", icon: "target", bonus: 25, title: "Informe sua renda para eu calcular o seu dia", text: "Com a renda do mês e a meta de sobra, eu mostro quanto você pode gastar por dia sem se apertar.", action: { label: "Informar renda", href: "configuracoes.html" } });
  }

  // contas atrasadas / vencendo
  const pending = obligations.filter((o) => !o.paid);
  const overdue = pending.filter((o) => o.overdue);
  if (overdue.length) {
    const total = overdue.reduce((a, o) => a + o.amount, 0);
    push({ id: "atrasadas", level: "danger", icon: "alarm", bonus: 30, title: `${overdue.length} ${plural(overdue.length, "conta atrasada", "contas atrasadas")} · ${formatBRL(total)}`, text: `${overdue.slice(0, 3).map((o) => o.title).join(", ")}${overdue.length > 3 ? " e mais" : ""}. Pagar logo evita multa e juros — se já pagou, toque em “Paguei” para atualizar.`, action: { label: "Ver vencimentos", href: "agenda.html" } });
  }
  const soon = pending.filter((o) => !o.overdue && o.daysUntil != null && o.daysUntil <= 3).sort((a, b) => a.daysUntil - b.daysUntil);
  if (soon.length) {
    const first = soon[0];
    push({ id: "vencendo", level: "warn", icon: "clock", bonus: 10, title: soon.length === 1 ? `${first.title} vence ${relativeDay(first.dueDate, today)}` : `${soon.length} contas vencem em até 3 dias`, text: soon.length === 1 ? `${formatBRL(first.amount)} no dia ${formatDateShort(first.dueDate, today)}. Deixe esse valor separado.` : `${soon.slice(0, 3).map((o) => `${o.title} (${formatBRL(o.amount)})`).join(", ")}.`, action: { label: "Ver vencimentos", href: "agenda.html" } });
  }

  const b = s.budget;
  if (s.hasIncome && b.isNegative) {
    push({ id: "negativo", level: "danger", icon: "warning", bonus: 20, title: "Seus compromissos passam da renda do mês", text: `Renda ${formatBRL(s.income.total)} − compromissos ${formatBRL(s.commitments.total)} − meta de sobra ${formatBRL(s.goal)} = ${formatBRL(b.available)}. Reduza a meta de sobra, renegocie uma dívida ou corte uma despesa fixa.`, action: { label: "Ver despesas fixas", href: "despesas-fixas.html" } });
  } else if (s.hasIncome && b.overspent) {
    push({ id: "estourou", level: "danger", icon: "warning", bonus: 15, title: `Você passou ${formatBRL(-b.remaining)} do planejado`, text: "O que sobrava para gastar no mês acabou. Segure os gastos extras até a próxima renda entrar — a meta de sobra está em risco.", action: { label: "Ver extrato", href: "extrato.html" } });
  } else if (s.hasIncome && s.projection.reliable && s.goal > 0 && s.projection.vsGoal < -1) {
    const cut = -s.projection.vsGoal / s.daysLeft;
    push({ id: "ritmo", level: "warn", icon: "trendDown", bonus: 8, title: "No ritmo atual você não bate a meta de sobra", text: `Previsão de sobra: ${formatBRL(s.projection.projectedEnd)} (meta ${formatBRL(s.goal)}). Gastando ${formatBRL(cut)} a menos por dia você chega lá.`, action: { label: "Simular compra", href: "assistente.html#simulador" } });
  } else if (s.hasIncome && s.projection.reliable && s.goal === 0 && s.projection.projectedEnd < 0) {
    push({ id: "vermelho", level: "danger", icon: "warning", title: "No ritmo atual o mês fecha no vermelho", text: `Previsão: ${formatBRL(s.projection.projectedEnd)}. Reduza os gastos do dia a dia a partir de hoje.` });
  }

  if (s.hasIncome && s.income.total > 0) {
    const ratio = s.commitments.total / s.income.total;
    if (ratio > 0.8) push({ id: "comprometimento-alto", level: "danger", icon: "scale", title: `${formatPct(ratio * 100)} da renda já está comprometida`, text: "Quase nada sobra para viver e poupar. Veja se alguma dívida pode ser renegociada ou alguma despesa fixa reduzida." });
    else if (ratio > 0.6) push({ id: "comprometimento", level: "warn", icon: "scale", title: `${formatPct(ratio * 100)} da renda vai para contas fixas e dívidas`, text: "O ideal é manter abaixo de 50–60%. Quando uma dívida for quitada, use a parcela liberada para a reserva." });
  }

  const top = s.spent.byCategory[0];
  if (top && s.spent.variable >= 200 && top.pct >= 40 && s.spent.byCategory.length > 1) {
    push({ id: "categoria", level: "info", icon: top.icon, title: `${formatPct(top.pct)} dos gastos do dia a dia são em ${top.label}`, text: `${formatBRL(top.amount)} neste mês. Se quiser economizar, esse é o lugar que mais rende.` });
  }

  if (comparison && comparison.pct != null && comparison.prev > 100) {
    if (comparison.pct >= 25) push({ id: "vs-passado-mais", level: "warn", icon: "trendUp", title: `Gastos ${formatPct(comparison.pct)} maiores que no mês passado`, text: `Até o mesmo dia você gastou ${formatBRL(comparison.cur)}; no mês passado eram ${formatBRL(comparison.prev)}.` });
    else if (comparison.pct <= -15) push({ id: "vs-passado-menos", level: "good", icon: "trendDown", title: `Gastos ${formatPct(-comparison.pct)} menores que no mês passado`, text: `${formatBRL(comparison.prev - comparison.cur)} a menos até agora. Continue assim!` });
  }

  const open = debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0);
  const costly = [...open].filter((d) => Number(d.interest_rate) >= 3).sort((a, z) => z.interest_rate - a.interest_rate)[0];
  if (costly) {
    push({ id: "juros", level: "warn", icon: "percent", title: `“${costly.name}” é a dívida mais cara (${formatPct(costly.interest_rate, 1)} ao mês)`, text: `Ela cresce mais rápido que as outras. Qualquer dinheiro extra deve ir primeiro para ela (método avalanche).`, action: { label: "Simular quitação", href: "dividas.html#simulador" } });
  }

  if (emergency) {
    const essential = s.commitments.fixa + s.commitments.divida;
    const cur = Number(emergency.currentAmount) || 0;
    const goal = Number(emergency.goalAmount) || 0;
    if (goal > 0 && cur >= goal) push({ id: "reserva-ok", level: "good", icon: "shield", title: "Reserva de emergência completa 🎉", text: `Você tem ${formatBRL(cur)} guardados — mais que a meta. Ótimo!` });
    else if (essential > 0 && cur / essential < 1) push({ id: "reserva-baixa", level: "warn", icon: "shield", title: "Sua reserva cobre menos de 1 mês de contas", text: `Você tem ${formatBRL(cur)}. Comece guardando um valor pequeno todo mês — o importante é criar o hábito.`, action: { label: "Abrir reserva", href: "reserva.html" } });
  } else if (s.hasIncome) {
    push({ id: "reserva-zero", level: "info", icon: "shield", title: "Você ainda não montou sua reserva de emergência", text: "Ela é o que evita novas dívidas quando algo inesperado acontece. Calculo a meta ideal para você.", action: { label: "Montar reserva", href: "reserva.html" } });
  }

  for (const c of cards) {
    const st = cardStats[c.id];
    if (st && st.limit > 0 && st.pct >= 80) {
      push({ id: "limite-" + c.id, level: st.pct >= 95 ? "danger" : "warn", icon: "card", title: `Cartão ${c.nickname}: ${formatPct(st.pct)} do limite usado`, text: `Restam só ${formatBRL(st.available)}. Evite novas compras parceladas até a fatura virar.`, action: { label: "Ver cartões", href: "cartoes.html" } });
    }
  }

  if (s.spent.today === 0 && nowHour >= 18) {
    push({ id: "nada-hoje", level: "info", icon: "edit", title: "Nada registrado hoje", text: "Gastou algo hoje? Anote agora enquanto lembra — leva 5 segundos.", action: { label: "Lançar gasto", quick: "gasto" } });
  }
  if (s.streak >= 3) push({ id: "sequencia", level: "good", icon: "flame", title: `${s.streak} dias seguidos anotando 🔥`, text: "Quem anota todo dia tem muito mais controle do dinheiro. Não quebre a sequência!" });
  if (s.hasIncome && !b.isNegative && !b.overspent && b.todayLeft > 0 && s.spent.today > 0) {
    push({ id: "dentro", level: "good", icon: "check", title: `Ainda dá para gastar ${formatBRL(b.todayLeft)} hoje`, text: "Você está dentro do orçamento do dia. Bom trabalho!" });
  }

  return out.sort((x, y) => y.weight - x.weight);
}

/** Conselhos para a página de uma empresa. */
export function companyInsights({ summary: c, company, month }) {
  const out = [];
  const push = (i) => out.push({ weight: WEIGHT[i.level] + (i.bonus || 0), ...i });
  if (c.bruto > 0 && c.margem != null) {
    if (c.liquido < 0) push({ id: "prejuizo", level: "danger", icon: "warning", bonus: 20, title: "A empresa está no prejuízo neste mês", text: `Entrou ${formatBRL(c.bruto)} e saiu ${formatBRL(c.custo)} em custos. Veja onde o custo está pesando mais no gráfico abaixo.` });
    else if (c.margem < 20) push({ id: "margem-baixa", level: "warn", icon: "percent", title: `Margem líquida baixa (${formatPct(c.margem, 1)})`, text: "De cada R$ 100 que entram, menos de R$ 20 sobram. Reveja preços dos serviços ou o custo do material." });
    else if (c.margem >= 40) push({ id: "margem-boa", level: "good", icon: "trendUp", title: `Margem líquida ótima (${formatPct(c.margem, 1)})`, text: `Sobram ${formatBRL(c.liquido)} depois dos custos. Considere guardar uma parte como capital de giro.` });
  }
  if (c.aReceber > 0) {
    const share = c.bruto > 0 ? (c.aReceber / (c.bruto + c.aReceber)) * 100 : 100;
    push({ id: "fiado", level: share >= 30 ? "warn" : "info", icon: "clock", title: `${formatBRL(c.aReceber)} a receber de clientes`, text: share >= 30 ? "Boa parte do seu faturamento está parada em fiado. Cobre os clientes — dinheiro parado não paga conta." : "Quando o cliente pagar, toque em “Recebi” para o valor entrar no bruto." });
  }
  if (c.coverageMonths != null) {
    if (c.coverageMonths < 1) push({ id: "giro-baixo", level: "warn", icon: "coins", title: "Capital de giro cobre menos de 1 mês de custos fixos", text: `Seus custos fixos somam ${formatBRL(c.fixedMonthly)} por mês. Tente separar uma reserva para a empresa.` });
    else if (c.coverageMonths >= 3) push({ id: "giro-ok", level: "good", icon: "shield", title: `Capital de giro cobre ${c.coverageMonths.toFixed(1).replace(".", ",")} meses de custos fixos`, text: "Boa folga para imprevistos." });
  }
  if (c.goal > 0 && c.goalPct != null) {
    push({ id: "meta-fat", level: c.goalPct >= 100 ? "good" : "info", icon: "target", title: c.goalPct >= 100 ? "Meta de faturamento batida! 🎉" : `${formatPct(c.goalPct)} da meta de faturamento`, text: c.goalPct >= 100 ? `Você faturou ${formatBRL(c.bruto)} de uma meta de ${formatBRL(c.goal)}.` : `Faltam ${formatBRL(c.goal - c.bruto)} para a meta de ${formatBRL(c.goal)}.` });
  }
  if (c.topServices.length >= 2 && c.bruto > 0) {
    const t = c.topServices[0];
    push({ id: "top-servico", level: "info", icon: "sparkles", title: `“${t.name}” é o que mais dá lucro`, text: `${t.count} ${plural(t.count, "vez", "vezes")} · ${formatBRL(t.lucro)} de lucro depois do material.` });
  }
  return out.sort((x, y) => y.weight - x.weight);
}

/** Lista "Primeiros passos" para quem acabou de criar a conta. */
export function firstSteps({ profile = {}, fixedCount = 0, expenseCount = 0, debtCount = 0, companyCount = 0, notif = false }) {
  const items = [
    { id: "renda", label: "Informar sua renda mensal", done: Number(profile.monthlyIncome) > 0, href: "configuracoes.html" },
    { id: "meta", label: "Definir quanto quer que sobre no mês", done: Number(profile.monthEndGoal) > 0, href: "configuracoes.html" },
    { id: "fixas", label: "Cadastrar suas despesas fixas (aluguel, luz, água...)", done: fixedCount > 0, href: "despesas-fixas.html" },
    { id: "gasto", label: "Lançar seu primeiro gasto", done: expenseCount > 0, quick: "gasto" },
    { id: "dividas", label: "Cadastrar suas dívidas (se tiver)", done: debtCount > 0, href: "dividas.html", optional: true },
    { id: "empresa", label: "Cadastrar sua empresa (se tiver)", done: companyCount > 0, href: "empresas.html", optional: true },
    { id: "notif", label: "Ativar o lembrete diário", done: !!notif, href: "configuracoes.html#notificacoes", optional: true },
  ];
  const required = items.filter((i) => !i.optional);
  return { items, doneCount: items.filter((i) => i.done).length, total: items.length, requiredDone: required.every((i) => i.done) };
}

/** Texto com os números do usuário — enviado junto com a pergunta quando a IA estiver ativa. */
export function summaryText({ summary: s, debts = [], cards = [], cardStats = {}, emergency = null, today }) {
  const L = [];
  L.push(`Hoje é ${today}. Mês: ${monthLabel(s.key)}. Faltam ${s.daysLeft} dias (contando hoje).`);
  L.push(`Renda do mês: ${formatBRL(s.income.total)} (fixa ${formatBRL(s.income.fixed)} + extras ${formatBRL(s.income.extra)}). Meta de sobra: ${formatBRL(s.goal)}.`);
  L.push(`Compromissos do mês: ${formatBRL(s.commitments.total)} (despesas fixas ${formatBRL(s.commitments.fixa)}, dívidas ${formatBRL(s.commitments.divida)}, faturas de cartão ${formatBRL(s.commitments.cartao)}); já pagos ${formatBRL(s.commitments.paid)}, a pagar ${formatBRL(s.commitments.pending)}.`);
  L.push(`Gasto do dia a dia no mês: ${formatBRL(s.spent.variable)}. Sobra para gastar até o fim do mês: ${formatBRL(s.budget.remaining)}. Orçamento por dia: ${formatBRL(s.budget.dayBudget)}. Previsão de sobra no fim do mês: ${formatBRL(s.projection.projectedEnd)}.`);
  if (s.spent.byCategory.length) L.push("Gastos por categoria: " + s.spent.byCategory.slice(0, 6).map((c) => `${c.label} ${formatBRL(c.amount)}`).join("; ") + ".");
  const open = debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0);
  if (open.length) L.push("Dívidas em aberto: " + open.map((d) => `${d.name} (falta ${formatBRL(d.remaining_amount)}, parcela ${formatBRL(d.installment_amount || 0)}, juros ${d.interest_rate ?? "?"}% ao mês)`).join("; ") + ".");
  if (emergency) L.push(`Reserva de emergência: ${formatBRL(emergency.currentAmount || 0)} de meta ${formatBRL(emergency.goalAmount || 0)}.`);
  if (cards.length) L.push("Cartões: " + cards.map((c) => `${c.nickname} limite ${formatBRL(c.creditLimit)}, disponível ${formatBRL(cardStats[c.id]?.available ?? c.creditLimit)}`).join("; ") + ".");
  L.push(`Saúde financeira calculada pelo app: ${s.health.score ?? "sem dados"} (${s.health.label}).`);
  return L.join("\n");
}
