// =====================================================================
//  assistente.js — o Conselheiro.
//  • Nota de saúde financeira (0–100) e o que mais pesa nela
//  • Conselhos automáticos (regras em insights.js — sem IA, sem custo)
//  • Simuladores: "Posso comprar?", "Juntar dinheiro" e "Quitar dívidas"
//  • Chat: responde na hora as perguntas mais comuns usando os SEUS números.
//    Se a IA (Claude) estiver ligada no Firebase, perguntas livres vão para ela.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { ring, sparkline } from "./charts.js";
import { loadContext, loadMonth, listRange, onChanged } from "./data.js";
import {
  cardStats, summarizeMonth, compareWithPrevious, isVariable, simulatePurchase, simulatePayoff, suggestDebtStrategy, suggestEmergencyFund,
} from "./finance.js";
import { buildInsights, summaryText } from "./insights.js";
import { insightCard, emptyState } from "./views.js";
import { initMoneyInputs, SKELETON } from "./ui.js";
import {
  addMonths, cap, daysInMonth, debounce, escapeHtml, firstName, formatBRL, formatDateShort, monthEnd, monthKey, monthLabel, monthStart,
  normalizeText, parseMoney, plural, roundMoney, sum,
} from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CHIPS = [
  "Quanto posso gastar hoje?", "Como está meu mês?", "Qual dívida pago primeiro?", "O que vence esta semana?",
  "Onde estou gastando mais?", "Como montar minha reserva?", "Como estão meus cartões?", "Qual é a minha nota?",
];
const TIPS = {
  fluxo: { text: "Segure os gastos do dia a dia: veja nos Relatórios a categoria que mais pesa.", href: "relatorios.html", label: "Ver relatórios" },
  fixas: { text: "Contas fixas e parcelas ocupam boa parte da renda. Renegocie planos e corte assinaturas que não usa.", href: "despesas-fixas.html", label: "Ver despesas fixas" },
  dividas: { text: "As dívidas pesam na nota. Priorize a de maior juros e evite atrasos.", href: "dividas.html", label: "Ver dívidas" },
  reserva: { text: "Guarde um valor pequeno todo mês até a reserva cobrir pelo menos 3 meses de contas.", href: "reserva.html", label: "Abrir reserva" },
};
const FALLBACK = "Ainda não sei responder essa pergunta por aqui 😅. O chat com IA (que entende qualquer pergunta) é opcional e ainda não está ligado neste app. Enquanto isso, toque em uma das perguntas prontas, ou use o simulador — ele responde “posso comprar?” com os seus números.";

requireAuth(async (user, { today, nowHour }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today), prev = addMonths(cur, -1), next = addMonths(cur, 1);
  let model = null, busy = false, again = false, aiOff = false;
  const thread = [];
  const sim = { tab: "compra", method: "avista", cardId: "", n: 1, strat: "avalanche", goalMonths: 12 };

  view.innerHTML = SKELETON(4, 110);

  // ---------- dados ----------
  async function load() {
    const [ctx, month, prevExpenses] = await Promise.all([
      loadContext(uid, today),
      loadMonth(uid, cur),
      listRange(uid, "expenses", "spentAt", monthStart(prev), monthEnd(prev)),
    ]);
    const { profile, plan } = ctx;
    const obCur = ctx.obligations(cur);
    const obNext = ctx.obligations(next);
    const obPrevLate = ctx.obligations(prev).filter((o) => !o.paid && o.overdue);
    const watch = [...obPrevLate, ...obCur, ...obNext.filter((o) => !o.paid && o.daysUntil != null && o.daysUntil <= 10)];
    const stats = Object.fromEntries(plan.cards.map((c) => [c.id, cardStats(c, plan.purchases, plan.payments, today)]));
    const recentDates = [...month.expenses, ...prevExpenses].filter(isVariable).map((e) => e.spentAt);
    const s = summarizeMonth({ today, profile, expenses: month.expenses, incomes: month.incomes, obligations: obCur, debts: plan.debts, emergency: plan.emergency, recentDates });
    const comparison = compareWithPrevious({ today, expenses: month.expenses, prevExpenses });
    const insights = buildInsights({ summary: s, obligations: watch, debts: plan.debts, cards: plan.cards, cardStats: stats, emergency: plan.emergency, comparison, today, nowHour });
    const text = summaryText({ summary: s, debts: plan.debts, cards: plan.cards, cardStats: stats, emergency: plan.emergency, today });
    return { profile, plan, s, stats, insights, watch, obCur, obNext, comparison, text };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try {
      model = await load();
      if (!$("#sec-health")) buildShell();
      paintHealth(); paintInsights(); runSim();
      const sub = $(".page-head .sub");
      if (sub) sub.textContent = model.s.health.score != null ? `Nota ${model.s.health.score}/100 (${model.s.health.label.toLowerCase()}) · ${model.insights.length} ${plural(model.insights.length, "conselho", "conselhos")} para agora.` : "Dicas automáticas, simuladores e um chat que responde com os seus números.";
    } catch (e) { console.error(e); if (!model) throw e; }
    finally { busy = false; if (again) { again = false; render(); } }
  }

  // ---------- esqueleto da página (desenhado uma vez só, para não perder o que você digitou) ----------
  function buildShell() {
    view.innerHTML = `<div class="dash"><div class="stack">
        <div id="sec-health" class="o" style="--o:0"></div>
        <div id="sec-insights" class="o" style="--o:1"></div>
        <div class="card o" style="--o:3" id="chat-card">
          <div class="card-title"><h2>${icon("sparkles", { size: 20 })} Converse com o Conselheiro</h2><span class="badge" id="ai-badge" title="Respostas calculadas na hora com os seus números">respostas automáticas</span></div>
          <div class="chat" id="chat" aria-live="polite"></div>
          <div class="chip-row mt-3" id="chat-chips" aria-label="Perguntas prontas">${CHIPS.map((q) => `<button class="chip" type="button" data-ask="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join("")}</div>
          <form class="chat-form" id="chat-form" autocomplete="off"><input id="chat-input" type="text" maxlength="400" placeholder="Pergunte algo… ex.: dá pra comprar um celular de R$ 1.200 em 10x?" aria-label="Sua pergunta" enterkeyhint="send" /><button class="btn btn-primary btn-icon" type="submit" aria-label="Enviar">${icon("arrowUp", { size: 20, stroke: 2.4 })}</button></form>
        </div></div>
      <div class="stack">
        <div class="card o" style="--o:2" id="simulador">
          <div class="card-title"><h2>${icon("target", { size: 20 })} Simulador</h2></div>
          <div class="seg seg-full" id="sim-tabs" role="tablist"><button type="button" data-tab="compra" class="active" role="tab">Posso comprar?</button><button type="button" data-tab="meta" role="tab">Juntar dinheiro</button><button type="button" data-tab="divida" role="tab">Quitar dívidas</button></div>
          <div id="sim-body" class="mt-4"></div>
        </div>
        <div class="card o" style="--o:4"><div class="card-title"><h2>${icon("info", { size: 20 })} Como o Conselheiro funciona</h2></div>
          <ul class="bullets small-bullets">
            <li data-tone="gold"><span class="bi">${icon("sparkles", { size: 18 })}</span><span><b>Conselhos automáticos</b> — leio seus números (contas, gastos, dívidas, cartões, reserva) e aviso o que merece atenção. Tudo no seu aparelho, sem custo.</span></li>
            <li data-tone="info"><span class="bi">${icon("bolt", { size: 18 })}</span><span><b>Chat e simuladores</b> — respondem na hora usando a sua situação real do mês.</span></li>
            <li data-tone="pos"><span class="bi">${icon("shield", { size: 18 })}</span><span><b>Privacidade</b> — nada é enviado para fora, a não ser que você ligue o chat com IA (opcional, veja o README).</span></li>
          </ul></div>
      </div></div>`;
    renderThread();
    if (!thread.length) greet();
    renderSim();
    if (location.hash === "#simulador") setTimeout(() => $("#simulador")?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
  }

  // ---------- saúde financeira ----------
  const toneOf = (v) => (v >= 0.7 ? "pos" : v >= 0.4 ? "warn" : "neg");
  function paintHealth() {
    const { s } = model, h = s.health;
    const host = $("#sec-health");
    if (h.score == null) {
      host.innerHTML = `<div class="card"><div class="card-title"><h2>${icon("shield", { size: 20 })} Saúde financeira</h2></div>${emptyState({ icon: "shield", title: "Ainda não dá para calcular", text: "Informe sua renda e cadastre suas contas fixas para eu dar a sua nota de 0 a 100.", action: `<a class="btn btn-primary mt-3" href="configuracoes.html#renda">Informar minha renda</a>` })}</div>`;
      return;
    }
    const colors = h.score >= 80 ? ["#4cc392", "#8fe0bd"] : h.score >= 60 ? ["var(--gold-strong)", "var(--gold)"] : h.score >= 40 ? ["#e9b44f", "#f0d27a"] : ["#ef6b5b", "#f08a7e"];
    const worst = [...h.parts].sort((a, b) => b.weight * (1 - b.score) - a.weight * (1 - a.score))[0];
    const tip = worst && worst.score < 0.85 ? TIPS[worst.id] : null;
    host.innerHTML = `<div class="card tilt"><div class="card-title"><h2>${icon("shield", { size: 20 })} Saúde financeira</h2><span class="badge ${h.score >= 80 ? "pos" : h.score >= 60 ? "gold" : h.score >= 40 ? "warn" : "neg"}">${escapeHtml(h.label)}</span></div>
      <div class="health"><div class="chart-wrap">${ring({ value: h.score, size: 170, thickness: 14, from: colors[0], to: colors[1], top: String(h.score), bottom: "de 100" })}</div>
        <div class="hparts">${h.parts.map((p) => `<div class="hpart"><div class="between"><b>${escapeHtml(p.label)}</b><span class="muted small">${escapeHtml(p.detail)}</span></div><div class="progress ${toneOf(p.score)}"><i data-w="${Math.round(p.score * 100)}"></i></div></div>`).join("")}</div></div>
      ${tip ? `<div class="tipbox"><span class="bi">${icon("sparkles", { size: 18 })}</span><div><b>O que mais pesa na sua nota: ${escapeHtml(worst.label.toLowerCase())}</b><p>${escapeHtml(tip.text)}</p><a class="gold small" href="${tip.href}">${escapeHtml(tip.label)} →</a></div></div>`
        : `<div class="tipbox good"><span class="bi">${icon("check", { size: 18 })}</span><div><b>Tudo em ordem por aqui</b><p>Nenhum ponto pesa na sua nota agora. Continue anotando seus gastos e pagando as contas em dia.</p></div></div>`}</div>`;
    host.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
    host.querySelectorAll(".chart").forEach((c) => c.classList.add("in"));
  }

  // ---------- conselhos ----------
  function paintInsights() {
    const list = model.insights, top = list.slice(0, 5), more = list.slice(5);
    $("#sec-insights").innerHTML = `<div class="card"><div class="card-title"><h2>${icon("sparkles", { size: 20 })} Conselhos para agora</h2>${list.length ? `<span class="badge gold">${list.length}</span>` : ""}</div>
      ${list.length ? `<div class="stack-sm">${top.map(insightCard).join("")}</div>${more.length ? `<details class="fold mt-3"><summary>Ver mais ${more.length} ${plural(more.length, "conselho", "conselhos")}</summary><div class="stack-sm mt-3">${more.map(insightCard).join("")}</div></details>` : ""}`
        : emptyState({ icon: "check", title: "Nenhum alerta no momento", text: "Quando algo merecer atenção — conta vencendo, gasto fora do ritmo, cartão no limite — eu aviso aqui." })}</div>`;
  }

  // ---------- simulador ----------
  const num = (el) => { const v = parseMoney(el?.value); return Number.isFinite(v) ? v : 0; };
  const verdictHtml = (verdict, title, lines, extra = "") => {
    const ic = verdict === "ok" ? "check" : verdict === "warn" ? "warning" : "x";
    return `<div class="verdict ${verdict}"><div class="ico">${icon(ic, { size: 24 })}</div><div><b>${escapeHtml(title)}</b><ul>${lines.map((l) => `<li class="${l.ok === true ? "t-ok" : l.ok === false ? "t-bad" : "t-neu"}">${icon(l.ok === true ? "check" : l.ok === false ? "x" : "info", { size: 16 })}<span>${escapeHtml(l.text)}</span></li>`).join("")}</ul>${extra}</div></div>`;
  };

  function renderSim() {
    const body = $("#sim-body");
    if (!body) return;
    $("#sim-tabs").querySelectorAll("button").forEach((b) => { const on = b.dataset.tab === sim.tab; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); });
    const cards = model?.plan.cards || [];
    if (sim.tab === "compra") {
      body.innerHTML = `<div class="form-grid">
        <div class="field full"><label class="label" for="pc-amount">Quanto custa?</label><div class="money-input"><input id="pc-amount" data-money placeholder="0,00" /></div></div>
        <div class="field full"><label class="label">Como vai pagar?</label><div class="seg seg-full" id="pc-method"><button type="button" data-v="avista" class="${sim.method === "avista" ? "active" : ""}">À vista</button><button type="button" data-v="cartao" class="${sim.method === "cartao" ? "active" : ""}" ${cards.length ? "" : "disabled title=\"Cadastre um cartão primeiro\""}>No cartão</button></div></div>
        <div class="field" id="pc-card-box" ${sim.method === "cartao" ? "" : "hidden"}><label class="label" for="pc-card">Qual cartão?</label><select id="pc-card">${cards.map((c) => `<option value="${c.id}" ${c.id === sim.cardId ? "selected" : ""}>${escapeHtml(c.nickname || c.bank)}</option>`).join("")}</select></div>
        <div class="field" id="pc-n-box" ${sim.method === "cartao" ? "" : "hidden"}><label class="label" for="pc-n">Parcelas</label><input id="pc-n" type="number" inputmode="numeric" min="1" max="24" value="${sim.n}" /></div>
      </div>${cards.length ? "" : `<p class="muted small mt-2">Quer simular no cartão? <a class="gold" href="cartoes.html">Cadastre um cartão</a> (só banco e limite).</p>`}<div id="sim-out"></div>`;
    } else if (sim.tab === "meta") {
      body.innerHTML = `<p class="muted small mb-3">Quer juntar dinheiro para uma viagem, um curso, uma entrada? Eu mostro quanto guardar por mês e se cabe no seu orçamento.</p><div class="form-grid">
        <div class="field"><label class="label" for="gm-amount">Quanto quer juntar?</label><div class="money-input"><input id="gm-amount" data-money placeholder="0,00" /></div></div>
        <div class="field"><label class="label" for="gm-months">Em quantos meses?</label><input id="gm-months" type="number" inputmode="numeric" min="1" max="120" value="${sim.goalMonths}" /></div></div><div id="sim-out"></div>`;
    } else {
      const open = (model?.plan.debts || []).filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0.004);
      if (!open.length) { body.innerHTML = emptyState({ icon: "check", title: "Você não tem dívidas em aberto 🎉", text: "Quando cadastrar uma dívida, eu simulo aqui quanto tempo leva para quitar e quanto um valor extra ajuda." }); return; }
      body.innerHTML = `<p class="muted small mb-3">Se você colocar um valor a mais por mês, quando as dívidas acabam? Considero os juros e a “bola de neve”.</p><div class="form-grid">
        <div class="field"><label class="label" for="dv-extra">Valor extra por mês</label><div class="money-input"><input id="dv-extra" data-money placeholder="0,00" /></div></div>
        <div class="field"><label class="label">Pagar primeiro</label><div class="seg seg-full" id="dv-strat"><button type="button" data-v="avalanche" class="${sim.strat === "avalanche" ? "active" : ""}">Maior juros</button><button type="button" data-v="snowball" class="${sim.strat === "snowball" ? "active" : ""}">Menor saldo</button></div></div></div><div id="sim-out"></div>`;
    }
    initMoneyInputs(body);
    runSim();
  }

  function runSim() {
    const out = $("#sim-out");
    if (!out || !model) return;
    const { s, plan, stats } = model;
    if (sim.tab === "compra") {
      const nEl = $("#pc-n");
      if (nEl) sim.n = Math.min(Math.max(Math.round(Number(nEl.value)) || 1, 1), 24);
      const amount = num($("#pc-amount"));
      if (!(amount > 0)) { out.innerHTML = `<p class="muted small mt-3">Digite o valor e eu digo se cabe no seu mês — considerando contas, dívidas e a meta de sobra.</p>`; return; }
      const card = plan.cards.find((c) => c.id === (sim.cardId || plan.cards[0]?.id)) || null;
      const r = simulatePurchase({ amount, installments: sim.method === "cartao" ? sim.n : 1, method: sim.method, cardStat: card ? stats[card.id] : null, card, summary: s, today, reserve: Number(plan.emergency?.currentAmount) || 0 });
      const note = !s.hasIncome ? `<p class="muted small mt-2">Informe sua renda em <a class="gold" href="configuracoes.html#renda">Configurações</a> para a simulação ficar precisa.</p>` : "";
      out.innerHTML = verdictHtml(r.verdict, r.title, r.lines, note);
    } else if (sim.tab === "meta") {
      const target = num($("#gm-amount")), months = Math.max(1, Math.round(Number($("#gm-months")?.value) || 0));
      if (!(target > 0) || !months) { out.innerHTML = `<p class="muted small mt-3">Digite quanto quer juntar e em quantos meses.</p>`; return; }
      sim.goalMonths = months;
      const per = roundMoney(target / months), free = Math.max(s.budget.available, 0), share = free > 0 ? per / free : null;
      const verdict = share == null ? "no" : share <= 0.25 ? "ok" : share <= 0.5 ? "warn" : "no";
      const lines = [{ ok: null, text: `Guardar ${formatBRL(per)} por mês, durante ${months} ${plural(months, "mês", "meses")} (até ${monthLabel(addMonths(cur, months), { short: true })}).` }];
      if (share == null) lines.push({ ok: false, text: s.hasIncome ? "Hoje não sobra dinheiro livre por mês depois das contas e da meta de sobra." : "Informe sua renda para eu saber quanto sobra por mês." });
      else lines.push({ ok: share <= 0.25 ? true : share <= 0.5 ? null : false, text: `Isso é ${Math.round(share * 100)}% do que sobra livre por mês (${formatBRL(free)}).` });
      lines.push({ ok: null, text: `Seu gasto por dia precisa ficar cerca de ${formatBRL(per / daysInMonth(cur))} menor.` });
      out.innerHTML = verdictHtml(verdict, verdict === "ok" ? "Cabe no seu orçamento" : verdict === "warn" ? "Dá, mas aperta" : "Difícil nesse prazo", lines, verdict === "no" && months < 120 ? `<p class="muted small mt-2">Tente um prazo maior — com ${months * 2} meses a parcela cai para ${formatBRL(target / (months * 2))}.</p>` : "");
    } else {
      const open = plan.debts.filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0.004);
      const extra = Math.max(num($("#dv-extra")), 0);
      const a = simulatePayoff(open, { extra, strategy: sim.strat, startMonth: cur }), base = simulatePayoff(open, { extra: 0, strategy: sim.strat, startMonth: cur });
      if (a.neverPaid) { out.innerHTML = verdictHtml("no", "Do jeito que está, as dívidas não acabam", [{ ok: false, text: "Os juros são maiores que as parcelas. Informe o valor da parcela de cada dívida ou aumente o valor extra." }]); return; }
      const saved = extra > 0 && base.months != null ? { m: base.months - a.months, i: roundMoney(base.totalInterest - a.totalInterest) } : null;
      out.innerHTML = `<div class="sim-grid"><div class="sim-box"><span>Livre das dívidas em</span><b class="gold">${a.months ? cap(monthLabel(a.endMonth)) : "—"}</b><small class="faint">${a.months} ${plural(a.months, "mês", "meses")}</small></div>
        <div class="sim-box"><span>Juros que vai pagar</span><b class="money">${formatBRL(a.totalInterest)}</b><small class="faint">total pago ${formatBRL(a.totalPaid)}</small></div>
        ${saved && (saved.m > 0 || saved.i > 0) ? `<div class="sim-box good"><span>Com o extra você ganha</span><b class="pos">${saved.m} ${plural(saved.m, "mês", "meses")}</b><small class="faint">e economiza ${formatBRL(saved.i)} em juros</small></div>` : ""}</div>
        <div class="chart-wrap in mt-3">${sparkline({ values: a.series, width: 320, height: 80, color: "var(--gold)" })}</div><p class="muted small">Quanto falta pagar ao longo dos meses.</p>`;
    }
  }

  // ---------- chat ----------
  const money = (v) => `<b>${formatBRL(v)}</b>`;
  const link = (href, label) => `<a class="gold" href="${href}">${label} →</a>`;

  /** Procura o primeiro valor em reais no texto ("R$ 1.200", "1200", "2 mil"), ignorando "10x". */
  function pickAmount(text) {
    const t = text.toLowerCase();
    const mil = /(\d+(?:[.,]\d+)?)\s*mil\b/.exec(t);
    if (mil) return parseMoney(mil[1]) * 1000;
    const re = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)(\s*x\b)?/g;
    let x;
    while ((x = re.exec(t))) { if (x[2]) continue; const v = parseMoney(x[1]); if (Number.isFinite(v) && v >= 1) return v; }
    return null;
  }

  function answerLocal(raw) {
    const t = normalizeText(raw);
    const has = (...w) => w.some((x) => t.includes(x));
    const { s, plan, stats } = model;
    const amount = pickAmount(raw);

    if (amount && has("comprar", "compra", "parcel", "vale a pena", "da pra", "dá pra", "posso pagar", "cabe")) {
      const nMatch = /(\d{1,2})\s*x\b/.exec(t) || /em\s+(\d{1,2})\s+(?:vezes|parcelas)/.exec(t);
      const n = nMatch ? Math.min(Math.max(Number(nMatch[1]), 1), 24) : 1;
      const useCard = plan.cards.length > 0 && (n > 1 || has("cartao", "credito"));
      const card = useCard ? plan.cards.find((c) => [c.nickname, c.bank].some((x) => x && t.includes(normalizeText(x)))) || plan.cards[0] : null;
      const r = simulatePurchase({ amount, installments: n, method: useCard ? "cartao" : "avista", cardStat: card ? stats[card.id] : null, card, summary: s, today, reserve: Number(plan.emergency?.currentAmount) || 0 });
      const head = r.verdict === "ok" ? "✅ Pode comprar" : r.verdict === "warn" ? "⚠️ Dá, mas com cuidado" : "⛔ Melhor não agora";
      return { html: `<b>${head}</b> — ${money(amount)}${useCard ? ` em ${n}x no cartão ${escapeHtml(card.nickname || card.bank)}` : " à vista"}.<ul>${r.lines.map((l) => `<li>${escapeHtml(l.text)}</li>`).join("")}</ul>${!s.hasIncome ? `Informe sua renda para a resposta ficar precisa. ${link("configuracoes.html#renda", "Informar renda")}` : `${link("assistente.html#simulador", "Abrir o simulador")}`}` };
    }
    if (has("gastar hoje", "posso gastar", "orcamento", "quanto sobra", "quanto tenho")) {
      if (!s.hasIncome) return { html: `Para dizer quanto você pode gastar por dia eu preciso da sua renda. ${link("configuracoes.html#renda", "Informar renda")}` };
      if (s.budget.isNegative) return { html: `Seus compromissos do mês (${money(s.commitments.total)}) mais a meta de sobra (${money(s.goal)}) passam da renda (${money(s.income.total)}). Por isso o orçamento do dia está <b>zerado</b>. Reduza a meta ou revise as contas fixas. ${link("configuracoes.html#renda", "Ajustar meta")}` };
      const left = s.budget.todayLeft;
      return { html: `${left >= 0 ? `Hoje você ainda pode gastar ${money(left)}` : `Hoje você passou ${money(-left)} do orçamento`}.<ul><li>Orçamento de hoje: ${money(s.budget.dayBudget)} · já gastou ${money(s.spent.today)}</li><li>Livre até o fim do mês: ${money(s.budget.remaining)} (${s.daysLeft} ${plural(s.daysLeft, "dia", "dias")})</li></ul>` };
    }
    if (has("meu mes", "este mes", "esse mes", "resumo", "como estou", "como esta o mes", "como esta minha situacao", "fechar o mes")) {
      if (!s.hasIncome) return { html: `Ainda não tenho sua renda cadastrada, então só consigo mostrar os gastos: ${money(s.spent.variable)} no dia a dia este mês. ${link("configuracoes.html#renda", "Informar renda")}` };
      return { html: `<b>${cap(monthLabel(cur))}</b><ul><li>Renda: ${money(s.income.total)} · meta de sobra ${money(s.goal)}</li><li>Compromissos: ${money(s.commitments.total)} (${money(s.commitments.paid)} pagos, ${money(s.commitments.pending)} a pagar)</li><li>Gastos do dia a dia: ${money(s.spent.variable)}</li><li>Livre até o fim do mês: ${money(s.budget.remaining)}</li>${s.projection.reliable ? `<li>Previsão de sobra no fim do mês: ${money(s.projection.projectedEnd)} ${s.goal > 0 ? (s.projection.vsGoal >= 0 ? "(bate a meta ✅)" : `(faltam ${formatBRL(-s.projection.vsGoal)} para a meta)`) : ""}</li>` : ""}</ul>Nota de saúde financeira: <b>${s.health.score ?? "—"}</b>${s.health.score != null ? ` (${escapeHtml(s.health.label.toLowerCase())})` : ""}.` };
    }
    if (has("divida", "devo", "quitar", "pagar primeiro", "juros")) {
      const st = suggestDebtStrategy(plan.debts);
      if (!st.openCount) return { html: "Você não tem dívidas em aberto. 🎉 Se aparecer alguma, cadastre em Dívidas que eu monto o plano de quitação." };
      const first = st.avalanche[0], small = st.snowball[0];
      const base = simulatePayoff(plan.debts, { extra: 0, startMonth: cur }), plus = simulatePayoff(plan.debts, { extra: 100, startMonth: cur });
      return { html: `Você tem <b>${st.openCount} ${plural(st.openCount, "dívida", "dívidas")}</b> em aberto: faltam ${money(st.totalRemaining)} e as parcelas somam ${money(st.totalMonthly)} por mês.<ul><li>Pague primeiro a de <b>maior juros</b>: <b>${escapeHtml(first.name)}</b>${first.interest_rate ? ` (${String(first.interest_rate).replace(".", ",")}% ao mês)` : ""} — falta ${formatBRL(first.remaining_amount)}.</li>${small && small.id !== first.id ? `<li>Se preferir motivação, comece pela menor: <b>${escapeHtml(small.name)}</b> (falta ${formatBRL(small.remaining_amount)}).</li>` : ""}${base.months ? `<li>No ritmo atual você quita tudo em <b>${cap(monthLabel(base.endMonth))}</b> (${base.months} ${plural(base.months, "mês", "meses")}).</li>` : ""}${base.months && plus.months != null && base.months - plus.months > 0 ? `<li>Com <b>R$ 100 a mais por mês</b>, antecipa ${base.months - plus.months} ${plural(base.months - plus.months, "mês", "meses")} e economiza ${money(roundMoney(base.totalInterest - plus.totalInterest))} em juros.</li>` : ""}</ul>${link("dividas.html#simulador", "Abrir simulador de dívidas")}` };
    }
    if (has("reserva", "emergencia")) {
      const essential = s.commitments.fixa + s.commitments.divida;
      const cur$ = Number(plan.emergency?.currentAmount) || 0;
      if (!(essential > 0)) return { html: `Para calcular a reserva ideal preciso das suas contas essenciais (despesas fixas e dívidas). ${link("despesas-fixas.html", "Cadastrar despesas fixas")}` };
      const sg = suggestEmergencyFund({ monthlyEssential: essential, currentAmount: cur$, months: 6, horizonMonths: 12 });
      return { html: `O ideal é guardar <b>6 meses</b> das suas contas essenciais (${money(essential)} por mês) — ou seja, <b>${formatBRL(sg.goal)}</b>.<ul><li>Você tem ${money(cur$)} (${Math.round(sg.progressPct)}% da meta) — cobre ${sg.coverage.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${sg.coverage === 1 ? "mês" : "meses"}.</li>${sg.missing > 0 ? `<li>Faltam ${money(sg.missing)}. Guardando ${money(sg.monthlyTarget)} por mês você chega lá em 12 meses.</li>` : "<li>Meta atingida! 🎉</li>"}</ul>${link("reserva.html", "Abrir reserva e metas")}` };
    }
    if (has("vence", "vencimento", "vencer", "conta", "pagar esta semana", "semana")) {
      const week = [...model.obCur, ...model.obNext].filter((o) => !o.paid && !o.legacy && o.dueDate && o.daysUntil != null && o.daysUntil >= 0 && o.daysUntil <= 7).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const late = model.watch.filter((o) => !o.paid && o.overdue);
      const parts = [];
      if (late.length) parts.push(`<b>⚠️ ${late.length} ${plural(late.length, "conta atrasada", "contas atrasadas")}</b> (${money(sum(late, (o) => o.amount))}): ${late.slice(0, 4).map((o) => escapeHtml(o.title)).join(", ")}.`);
      if (week.length) parts.push(`<b>Nos próximos 7 dias</b> vencem ${money(sum(week, (o) => o.amount))}:<ul>${week.slice(0, 6).map((o) => `<li>${escapeHtml(o.title)} — ${formatBRL(o.amount)} (${formatDateShort(o.dueDate, today)})</li>`).join("")}</ul>`);
      if (!parts.length) parts.push("Nada vence nos próximos 7 dias e não há contas atrasadas. 😌");
      return { html: `${parts.join("<br>")}${link("agenda.html", "Abrir a agenda")}` };
    }
    if (has("gastando", "gasto", "categoria", "onde")) {
      const cats = s.spent.byCategory.slice(0, 5);
      if (!cats.length) return { html: "Ainda não há gastos do dia a dia lançados neste mês. Anote o primeiro pelo botão “+”. 😉" };
      return { html: `No dia a dia você já gastou ${money(s.spent.variable)} este mês. Onde mais pesou:<ul>${cats.map((c) => `<li>${escapeHtml(c.label)}: ${money(c.amount)} (${Math.round(c.pct)}%)</li>`).join("")}</ul>${link("relatorios.html", "Ver relatórios")}` };
    }
    if (has("cartao", "cartoes", "limite", "fatura")) {
      if (!plan.cards.length) return { html: `Você ainda não cadastrou cartões. Cadastre só o banco e o limite — nunca o número. ${link("cartoes.html", "Cadastrar cartão")}` };
      return { html: `<ul>${plan.cards.map((c) => { const st = stats[c.id]; return `<li><b>${escapeHtml(c.nickname || c.bank)}</b>: limite ${formatBRL(st.limit)} · usado ${formatBRL(st.used)} (${Math.round(st.pct)}%) · disponível ${money(st.available)}${st.openAmount > 0 ? ` · fatura aberta ${formatBRL(st.openAmount)}` : ""}</li>`; }).join("")}</ul>${link("cartoes.html", "Abrir cartões")}` };
    }
    if (has("meta", "sobra", "poupar", "economizar", "guardar")) {
      if (!s.hasIncome) return { html: `Informe sua renda e a meta de sobra para eu acompanhar. ${link("configuracoes.html#renda", "Informar renda")}` };
      if (!s.projection.reliable) return { html: `Sua meta de sobra é ${money(s.goal)}. Preciso de mais alguns dias de gastos lançados para prever o fim do mês.` };
      return { html: s.goal > 0 ? `Meta de sobra: ${money(s.goal)}. Previsão atual: ${money(s.projection.projectedEnd)} — ${s.projection.vsGoal >= 0 ? "você <b>bate a meta</b> ✅" : `faltam ${money(-s.projection.vsGoal)}; gaste cerca de ${money(-s.projection.vsGoal / s.daysLeft)} a menos por dia`}.` : `Você ainda não definiu uma meta de sobra. No ritmo atual o mês fecha com ${money(s.projection.projectedEnd)}. ${link("configuracoes.html#renda", "Definir meta")}` };
    }
    if (has("nota", "saude", "score", "pontuacao")) {
      const h = s.health;
      if (h.score == null) return { html: `Ainda não dá para calcular. Informe sua renda e cadastre suas contas. ${link("configuracoes.html#renda", "Informar renda")}` };
      const worst = [...h.parts].sort((a, b) => b.weight * (1 - b.score) - a.weight * (1 - a.score))[0];
      return { html: `Sua nota é <b>${h.score}/100</b> (${escapeHtml(h.label.toLowerCase())}).<ul>${h.parts.map((p) => `<li>${escapeHtml(p.label)}: ${Math.round(p.score * 100)}% — ${escapeHtml(p.detail)}</li>`).join("")}</ul>${worst && worst.score < 0.85 ? `O que mais pesa: <b>${escapeHtml(worst.label.toLowerCase())}</b>. ${escapeHtml(TIPS[worst.id]?.text || "")}` : "Nenhum ponto pesa muito agora. 👏"}` };
    }
    if (has("empresa", "lucro", "negocio", "loja")) return { html: `Cada empresa tem a sua página com bruto, custo, líquido, fiado e custos fixos. ${link("empresas.html", "Abrir empresas")} · ${link("relatorios.html", "Comparar nos relatórios")}` };
    if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|opa|ajuda|help|o que voce faz)\b/.test(t)) return { html: `Oi${firstName(model.profile.fullName || user.displayName) ? ", " + escapeHtml(firstName(model.profile.fullName || user.displayName)) : ""}! 😊 Eu leio os seus números e respondo coisas como:<ul><li>“Quanto posso gastar hoje?”</li><li>“Dá pra comprar um celular de R$ 1.200 em 10x?”</li><li>“Qual dívida pago primeiro?”</li><li>“O que vence esta semana?”</li></ul>Toque em uma pergunta pronta ou escreva a sua.` };
    return null;
  }

  function greet() {
    const n = firstName(model.profile.fullName || user.displayName);
    say("assistant", `Oi${n ? ", " + escapeHtml(n) : ""}! Eu sou o Conselheiro. 😊 Respondo na hora sobre o seu dinheiro, com base nos seus números. Toque em uma pergunta pronta ou escreva a sua.`);
  }
  function say(role, html) { thread.push({ role, html }); renderThread(); }
  function renderThread() {
    const box = $("#chat");
    if (!box) return;
    box.innerHTML = thread.map((m) => `<div class="bubble ${m.role} ${m.role === "assistant" ? "rich" : ""}">${m.html}</div>`).join("");
    box.scrollTop = box.scrollHeight;
  }
  const setBadge = (on) => { const b = $("#ai-badge"); if (b) { b.textContent = on ? "IA ligada (Claude)" : "respostas automáticas"; b.classList.toggle("gold", on); } };

  async function ask(text) {
    const q = String(text || "").trim();
    if (!q || !model) return;
    say("user", escapeHtml(q));
    const box = $("#chat");
    box.insertAdjacentHTML("beforeend", `<div class="bubble assistant typing" aria-label="Digitando"><i></i><i></i><i></i></div>`);
    box.scrollTop = box.scrollHeight;
    await sleep(420);
    let ans = answerLocal(q);
    if (!ans) {
      if (aiOff) ans = { html: FALLBACK };
      else {
        try {
          const { askAI } = await import("./ai-client.js");
          const reply = await askAI("pessoal", q, model.text);
          ans = { html: escapeHtml(reply).replace(/\n/g, "<br>") };
          setBadge(true);
        } catch (e) {
          const code = String(e?.code || "");
          if (/not-found|internal|unavailable|failed-precondition/.test(code) || /fetch|network/i.test(String(e?.message))) { aiOff = true; ans = { html: FALLBACK }; }
          else if (/resource-exhausted/.test(code) && e?.message && !/firebase|quota/i.test(e.message)) ans = { html: escapeHtml(e.message) };
          else ans = { html: "Não consegui falar com a IA agora. Tente de novo em instantes — ou use as perguntas prontas." };
        }
      }
    }
    $(".bubble.typing")?.remove();
    say("assistant", ans.html);
  }

  // ---------- eventos ----------
  view.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ask]");
    if (chip) { ask(chip.dataset.ask); return; }
    const tab = e.target.closest("#sim-tabs [data-tab]");
    if (tab) { sim.tab = tab.dataset.tab; renderSim(); return; }
    const m = e.target.closest("#pc-method [data-v]");
    if (m && !m.disabled) { sim.method = m.dataset.v; renderSim(); return; }
    const st = e.target.closest("#dv-strat [data-v]");
    if (st) { sim.strat = st.dataset.v; renderSim(); }
  });
  view.addEventListener("input", debounce((e) => {
    if (e.target.matches("#pc-amount, #pc-n, #gm-amount, #gm-months, #dv-extra")) runSim();
  }, 160));
  view.addEventListener("change", (e) => { if (e.target.id === "pc-card") { sim.cardId = e.target.value; runSim(); } });
  view.addEventListener("submit", (e) => {
    if (e.target.id !== "chat-form") return;
    e.preventDefault();
    const inp = $("#chat-input");
    const v = inp.value;
    inp.value = "";
    ask(v);
  });

  await render();
  onChanged(debounce(() => render(), 300));
});
