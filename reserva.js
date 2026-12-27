// =====================================================================
//  reserva.js — reserva de emergência (guardar, retirar, meta sugerida)
//  e metas pessoais (viagem, moto, curso…).
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { ring, sparkline } from "./charts.js";
import { loadContext, list, create, patch, remove, restore, moveFund, undoFundMove, saveFund, onChanged } from "./data.js";
import { suggestEmergencyFund, monthsToReach } from "./finance.js";
import { emptyState } from "./views.js";
import { formSheet, confirmDelete } from "./forms.js";
import { toastOk, toastErr, celebrate, SKELETON } from "./ui.js";
import { addMonths, cap, debounce, diffDays, escapeHtml, formatBRL, formatDateShort, monthKey, monthLabel, plural, roundMoney, sum, formatNumber } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  let state = null, busy = false, again = false;

  $("#head-actions").innerHTML = `<button class="btn btn-secondary" type="button" id="btn-goal">${icon("target", { size: 18 })}<span class="hide-sm"> Nova meta</span></button><button class="btn btn-primary" type="button" id="btn-save">${icon("piggy", { size: 18 })} Guardar dinheiro</button>`;
  $("#btn-save").addEventListener("click", () => moveDialog("deposito"));
  $("#btn-goal").addEventListener("click", () => goalForm());
  view.innerHTML = SKELETON(3, 160);

  async function load() {
    const [ctx, moves, goals] = await Promise.all([loadContext(uid, today, { before: 0, after: 0 }), list(uid, "emergencyFundMoves"), list(uid, "goals")]);
    const ob = ctx.obligations(cur, { companies: false }).filter((o) => o.kind === "fixa" || o.kind === "divida");
    const essential = roundMoney(sum(ob, (o) => o.planned || o.amount));
    moves.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
    return { ctx, fund: ctx.plan.emergency || {}, essential, moves, goals };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  function paint() {
    const { fund, essential, moves, goals } = state;
    const current = Number(fund.currentAmount) || 0;
    const goal = Number(fund.goalAmount) || 0;
    const monthly = Number(fund.monthlyTarget) || 0;
    const sug = suggestEmergencyFund({ monthlyEssential: essential, currentAmount: current });
    const pct = goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
    const coverage = essential > 0 ? current / essential : null;
    const eta = goal > 0 ? monthsToReach({ current, goal, monthly }) : null;
    const sub = $(".page-head .sub");
    if (sub) sub.textContent = goal > 0 ? `Você guardou ${formatBRL(current)} de ${formatBRL(goal)} (${Math.round(pct)}%).` : "Dinheiro separado para imprevistos: doença, desemprego, conserto urgente.";

    // ----- herói da reserva -----
    const etaText = goal <= 0 ? "Defina uma meta para eu calcular o prazo." : current >= goal ? "Meta batida! Agora é manter e não mexer 🎉" : eta == null ? "Defina quanto consegue guardar por mês para eu calcular o prazo." : `Guardando ${formatBRL(monthly)} por mês você chega lá em <b>${eta} ${plural(eta, "mês", "meses")}</b> (${cap(monthLabel(addMonths(cur, eta)))}).`;
    const hero = `<div class="card hero tilt o" style="--o:0"><div class="deco"><div class="coin-bg"></div></div><div class="fund-hero">
      <div class="z2">${goal > 0 ? `<div class="chart-wrap in">${ring({ value: pct, size: 170, thickness: 14, top: `${Math.round(pct)}%`, bottom: "da meta" })}</div>` : `<div class="ico" style="width:110px;height:110px;border-radius:32px;display:grid;place-items:center;color:var(--gold-strong);background:rgba(var(--gold-rgb),.1);border:1px dashed var(--line-strong)">${icon("shield", { size: 46 })}</div>`}</div>
      <div class="z1"><div class="hero-label">${icon("shield", { size: 18 })} Reserva de emergência</div><div class="big money">${formatBRL(current)}</div>
        <p class="muted small mt-2">${goal > 0 ? `Meta: <b class="money">${formatBRL(goal)}</b> · faltam <b class="money">${formatBRL(Math.max(goal - current, 0))}</b>` : "Você ainda não definiu uma meta."}</p>
        ${coverage != null ? `<p class="muted small mt-2">Cobre <b>${coverage.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${coverage === 1 ? "mês" : "meses"}</b> das suas contas essenciais (${formatBRL(essential)}/mês).</p>` : ""}
        <p class="small mt-2" style="color:var(--text)">${etaText}</p>
        <div class="debt-actions mt-3"><button class="btn btn-primary" data-act="deposit" type="button">${icon("plus", { size: 18, stroke: 2.4 })} Guardar</button><button class="btn btn-secondary" data-act="withdraw" type="button" ${current <= 0 ? "disabled" : ""}>${icon("minus", { size: 18 })} Retirar</button><button class="btn btn-secondary" data-act="goal" type="button">${icon("target", { size: 18 })} ${goal > 0 ? "Ajustar meta" : "Definir meta"}</button></div></div></div></div>`;

    // ----- sugestão -----
    const suggestion = essential > 0 && (!goal || Math.abs(goal - sug.goal) > 1) ? `<div class="card o" style="--o:1"><div class="card-title"><h2>${icon("sparkles", { size: 20 })} Meta sugerida</h2></div>
      <p class="muted small">Especialistas recomendam guardar de <b>3 a 6 meses</b> das suas contas essenciais (despesas fixas + parcelas de dívidas). As suas somam <b class="money">${formatBRL(essential)}</b> por mês.</p>
      <div class="sim-grid" style="margin-top:12px"><div class="sim-box"><span>6 meses</span><b class="money">${formatBRL(sug.goal)}</b></div><div class="sim-box"><span>3 meses</span><b class="money">${formatBRL(roundMoney(essential * 3))}</b></div><div class="sim-box"><span>Guardar por mês (12 meses)</span><b class="money">${formatBRL(sug.monthlyTarget)}</b></div></div>
      <button class="btn btn-secondary mt-3" data-act="use-suggestion" type="button">Usar meta de 6 meses</button></div>` : "";

    // ----- histórico -----
    let acc = 0; const series = [...moves].reverse().map((m) => (acc += m.type === "deposito" ? Number(m.amount) : -Number(m.amount)));
    const history = `<div class="card o" style="--o:2"><div class="card-title"><h2>${icon("list", { size: 20 })} Movimentos da reserva</h2></div>
      ${series.length >= 2 ? `<div class="chart-wrap in mb-3">${sparkline({ values: series.map((v) => Math.max(v, 0)), width: 360, height: 80 })}</div>` : ""}
      ${moves.length ? `<div class="list">${moves.slice(0, 15).map((m) => `<div class="item" data-id="${m.id}"><div class="ico" style="${m.type === "deposito" ? "color:var(--pos);background:rgba(92,203,154,.1)" : "color:#ff9183;background:rgba(239,107,91,.1)"}">${icon(m.type === "deposito" ? "arrowDown" : "arrowUp", { size: 20 })}</div><div class="main-txt"><b>${m.type === "deposito" ? "Guardado" : "Retirada"}${m.note ? ` · ${escapeHtml(m.note)}` : ""}</b><span>${formatDateShort(m.date, today)}</span></div><div class="end"><div class="amt ${m.type === "deposito" ? "pos" : ""} money">${m.type === "deposito" ? "+" : "−"} ${formatBRL(m.amount)}</div><button class="icon-btn sm danger" data-act="undo-move" aria-label="Apagar movimento" type="button">${icon("trash", { size: 16 })}</button></div></div>`).join("")}</div>`
        : emptyState({ icon: "piggy", title: "Nada guardado ainda", text: "Cada vez que você guardar um dinheiro, ele aparece aqui. Comece com qualquer valor.", action: '<button class="btn btn-primary" data-act="deposit" type="button">Guardar agora</button>' })}</div>`;

    // ----- metas -----
    const goalCard = (g) => {
      const t = Number(g.targetAmount) || 0, s = Number(g.savedAmount) || 0;
      const p = t > 0 ? Math.min((s / t) * 100, 100) : 0;
      const done = t > 0 && s >= t;
      let hint = "";
      if (done) hint = '<span class="badge pos">Meta batida! 🎉</span>';
      else if (g.deadline) {
        const days = diffDays(g.deadline, today);
        const months = Math.max(1, Math.ceil(days / 30));
        hint = days < 0 ? `<span class="badge neg">Prazo passou</span>` : `<span class="small muted"><b>${Math.floor(p)}%</b> · ${formatDateShort(g.deadline, today)} · guardar <b class="money">${formatBRL(roundMoney((t - s) / months))}</b> por mês</span>`;
      } else hint = `<span class="small muted"><b>${Math.floor(p)}%</b> · falta <b class="money">${formatBRL(roundMoney(Math.max(t - s, 0)))}</b></span>`;
      return `<div class="goal-card ${done ? "done" : ""}" data-id="${g.id}"><div class="between"><b class="ellipsis">${escapeHtml(g.name)}</b><button class="icon-btn sm" data-act="edit-goal" aria-label="Editar meta" type="button">${icon("edit", { size: 16 })}</button></div>
        <div class="between small"><span class="muted">Guardado</span><b class="money">${formatBRL(s)} <span class="faint" style="font-weight:500">de ${formatBRL(t)}</span></b></div>
        <div class="progress ${done ? "pos" : ""}"><i data-w="${p.toFixed(1)}"></i></div>
        <div class="between" style="flex-wrap:wrap;gap:8px">${hint || "<span></span>"}<button class="btn btn-secondary btn-sm" data-act="goal-move" type="button">${icon("plus", { size: 14, stroke: 2.4 })} Guardar / retirar</button></div></div>`;
    };
    const goalsCard = `<div class="card o" style="--o:3"><div class="card-title"><h2>${icon("target", { size: 20 })} Minhas metas</h2><button class="card-link" data-act="new-goal" type="button" style="background:none;border:0">+ Nova meta</button></div>
      ${goals.length ? goals.sort((a, b) => String(a.deadline || "9999").localeCompare(String(b.deadline || "9999"))).map(goalCard).join("")
        : emptyState({ icon: "target", title: "Quais são seus sonhos?", text: "Viagem, moto, curso, entrada da casa… crie uma meta, defina o prazo e eu digo quanto guardar por mês.", action: '<button class="btn btn-primary" data-act="new-goal" type="button">Criar uma meta</button>' })}</div>`;

    view.innerHTML = `<div class="dash"><div class="stack">${hero}${suggestion}${history}</div><div class="stack">${goalsCard}</div></div>`;
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
  }

  // ----- janelas -----
  function moveDialog(type) {
    const current = Number(state?.fund.currentAmount) || 0;
    formSheet({
      title: type === "deposito" ? "Guardar na reserva" : "Retirar da reserva",
      intro: type === "deposito" ? "O dinheiro guardado continua seu: não entra nos seus gastos do mês." : `Disponível na reserva: <b>${formatBRL(current)}</b>. Retire só em emergência de verdade.`,
      values: { date: today },
      fields: [
        { key: "amount", label: "Valor", type: "money", required: true },
        { key: "date", label: "Data", type: "date", required: true, max: today },
        { key: "note", label: type === "deposito" ? "De onde veio" : "Para quê", type: "text", optional: true, placeholder: type === "deposito" ? "Ex.: sobra do mês" : "Ex.: conserto do carro", maxlength: 60, full: true },
      ],
      submitLabel: type === "deposito" ? "Guardar" : "Retirar",
      onSubmit: async (v) => {
        if (type === "retirada" && v.amount > current + 0.004) { const e = new Error("x"); e.userMessage = `Você só tem ${formatBRL(current)} guardados.`; throw e; }
        const id = await moveFund(uid, { type, amount: v.amount, note: v.note, date: v.date });
        toastOk(type === "deposito" ? `${formatBRL(v.amount)} guardados` : `${formatBRL(v.amount)} retirados`, { action: { label: "Desfazer", onClick: async () => { try { await undoFundMove(uid, { id, type, amount: v.amount }); } catch (e) { toastErr("Não consegui desfazer."); } } } });
        if (type === "deposito" && state.fund.goalAmount && current + v.amount >= Number(state.fund.goalAmount) && current < Number(state.fund.goalAmount)) celebrate();
      },
    });
  }
  function fundGoalForm() {
    const { fund, essential } = state;
    const cur0 = Number(fund.currentAmount) || 0;
    formSheet({
      title: "Meta da reserva", intro: essential > 0 ? `Suas contas essenciais somam <b>${formatBRL(essential)}</b> por mês.` : "",
      values: { goal: fund.goalAmount, monthly: fund.monthlyTarget, months: "" },
      fields: [
        ...(essential > 0 ? [{ key: "months", label: "Atalho: quantos meses de contas?", type: "chips", options: [["3", "3 meses"], ["6", "6 meses (ideal)"], ["12", "12 meses"]], default: "", onChange: (m, api) => { api.set("goal", roundMoney(essential * Number(m))); } }] : []),
        { key: "goal", label: "Valor da meta", type: "money", required: true },
        { key: "monthly", label: "Quanto consigo guardar por mês", type: "money", optional: true, hint: "Com isso eu calculo o prazo." },
      ],
      submitLabel: "Salvar meta",
      onSubmit: async (v) => { await saveFund(uid, { goalAmount: v.goal, monthlyTarget: v.monthly ?? 0, currentAmount: cur0 }); toastOk("Meta da reserva salva"); },
    });
  }
  function goalForm(item = null) {
    formSheet({
      title: item ? "Editar meta" : "Nova meta",
      values: item ? { name: item.name, target: item.targetAmount, saved: item.savedAmount, deadline: item.deadline } : {},
      fields: [
        { key: "name", label: "Nome da meta", type: "text", required: true, placeholder: "Ex.: Viagem, moto, curso", full: true, maxlength: 50 },
        { key: "target", label: "Quanto preciso", type: "money", required: true },
        { key: "saved", label: "Já guardei", type: "money", optional: true },
        { key: "deadline", label: "Prazo", type: "date", optional: true, hint: "Com o prazo eu calculo quanto guardar por mês." },
      ],
      submitLabel: item ? "Salvar meta" : "Criar meta",
      onSubmit: async (v) => {
        const data = { name: v.name, targetAmount: v.target, savedAmount: v.saved || 0, deadline: v.deadline || null };
        if (item) await patch(uid, "goals", item.id, data); else await create(uid, "goals", data);
        toastOk(item ? "Meta atualizada" : `Meta “${v.name}” criada`);
        if (data.savedAmount >= data.targetAmount) celebrate();
      },
      onDelete: item ? async () => {
        if (!(await confirmDelete(`a meta “${item.name}”`))) return false;
        const { id, ...rest } = item; await remove(uid, "goals", id);
        toastOk("Meta apagada", { action: { label: "Desfazer", onClick: () => restore(uid, "goals", id, rest).catch(() => {}) } });
      } : null,
    });
  }
  function goalMove(g) {
    formSheet({
      title: g.name, intro: `Guardado: <b>${formatBRL(g.savedAmount || 0)}</b> de ${formatBRL(g.targetAmount)}`,
      values: { kind: "add" },
      fields: [{ key: "kind", label: "", type: "seg", options: [["add", "Guardar"], ["take", "Retirar"]] }, { key: "amount", label: "Valor", type: "money", required: true }],
      submitLabel: "Confirmar",
      onSubmit: async (v) => {
        const s0 = Number(g.savedAmount) || 0;
        const next = roundMoney(v.kind === "add" ? s0 + v.amount : Math.max(s0 - v.amount, 0));
        await patch(uid, "goals", g.id, { savedAmount: next });
        if (v.kind === "add" && next >= Number(g.targetAmount) && s0 < Number(g.targetAmount)) { celebrate(); toastOk(`Meta “${g.name}” batida! 🎉`, { duration: 6000 }); } else toastOk("Meta atualizada");
      },
    });
  }

  // ----- cliques -----
  view.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    const id = b.closest("[data-id]")?.dataset.id;
    if (act === "deposit") moveDialog("deposito");
    else if (act === "withdraw") moveDialog("retirada");
    else if (act === "goal") fundGoalForm();
    else if (act === "use-suggestion") { const s = suggestEmergencyFund({ monthlyEssential: state.essential, currentAmount: Number(state.fund.currentAmount) || 0 }); await saveFund(uid, { goalAmount: s.goal, monthlyTarget: state.fund.monthlyTarget || s.monthlyTarget, currentAmount: Number(state.fund.currentAmount) || 0 }); toastOk("Meta de 6 meses definida"); }
    else if (act === "new-goal") goalForm();
    else if (act === "edit-goal") goalForm(state.goals.find((g) => g.id === id));
    else if (act === "goal-move") goalMove(state.goals.find((g) => g.id === id));
    else if (act === "undo-move") {
      const m = state.moves.find((x) => x.id === id); if (!m) return;
      if (!(await confirmDelete("este movimento", "O saldo da reserva volta ao que era antes."))) return;
      try { await undoFundMove(uid, m); toastOk("Movimento apagado"); } catch (err) { toastErr("Não consegui apagar."); }
    }
  });

  await render();
  onChanged(debounce(() => render(), 250));
});
