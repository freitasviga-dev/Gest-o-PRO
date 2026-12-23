// =====================================================================
//  despesas-fixas.js — aluguel, luz, água, internet… o que se repete todo mês.
//  Mostra o mês escolhido, quanto já foi pago e deixa marcar "Paguei".
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { donut } from "./charts.js";
import { list, loadPayments, getProfile, ensureTracking, create, patch, onChanged } from "./data.js";
import { FIXED_CATEGORIES, fixedCategory, buildObligations } from "./finance.js";
import { obligationRow, emptyState, statCard, legend, mountMonthNav } from "./views.js";
import { payDialog, unpayFlow, bindRowActions, deleteWithUndo } from "./actions.js";
import { formSheet, confirmDelete, DAY_FIELD } from "./forms.js";
import { toastOk } from "./ui.js";
import { addMonths, debounce, escapeHtml, formatBRL, formatCompact, monthKey, monthLabel, plural, roundMoney, sum } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);

const TEMPLATES = [
  ["Aluguel", "Aluguel / Financiamento", 5, "house"], ["Luz", "Luz", 10, "bolt"], ["Água", "Água", 12, "drop"], ["Internet", "Internet / TV", 15, "wifi"],
  ["Telefone", "Telefone", 20, "phone"], ["Condomínio", "Aluguel / Financiamento", 10, "building"], ["Streaming", "Assinaturas", 25, "repeat"],
  ["Escola", "Escola / Curso", 5, "book"], ["Plano de saúde", "Plano de saúde", 10, "heart"], ["Seguro do carro", "Transporte / Seguro", 10, "car"],
];

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  let month = cur, state = null, busy = false, again = false;

  const nav = mountMonthNav($("#head-actions"), { value: month, max: addMonths(cur, 12), onChange: (m) => { month = m; render(); } });
  $("#head-actions").insertAdjacentHTML("beforeend", `<button class="btn btn-primary" type="button" id="btn-new">${icon("plus", { size: 18, stroke: 2.4 })} Nova despesa fixa</button>`);
  $("#btn-new").addEventListener("click", () => openForm());

  async function load() {
    const [profile, fixed, payments] = await Promise.all([getProfile(uid), list(uid, "fixedExpenses"), loadPayments(uid, [month])]);
    const trackingSince = await ensureTracking(uid, profile, today);
    return { profile, fixed, obligations: buildObligations({ month, today, trackingSince, fixedExpenses: fixed, payments }) };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(state); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  function paint({ profile, fixed, obligations }) {
    const total = roundMoney(sum(obligations, (o) => o.amount));
    const paid = roundMoney(sum(obligations.filter((o) => o.paid), (o) => o.amount));
    const pending = roundMoney(total - paid);
    const income = Number(profile.monthlyIncome) || 0;
    const pct = income > 0 ? Math.round((total / income) * 100) : null;
    const late = obligations.filter((o) => o.overdue);
    const todo = obligations.filter((o) => !o.paid && !o.overdue);
    const done = obligations.filter((o) => o.paid);
    const paused = fixed.filter((f) => f.active === false);
    const sub = $(".page-head .sub");
    if (sub) sub.textContent = obligations.length ? `${obligations.length} ${plural(obligations.length, "conta", "contas")} em ${monthLabel(month, { withYear: false }).toLowerCase()} · ${late.length ? `${late.length} atrasada${late.length > 1 ? "s" : ""}` : pending > 0 ? `faltam ${formatBRL(pending)}` : "tudo pago"}.` : "Aluguel, luz, água, internet… tudo o que se repete todo mês, num lugar só.";

    // ----- indicadores -----
    const stats = `<div class="stats-wrap o" style="--o:0"><div class="stats-grid c3">
      ${statCard({ icon: "repeat", label: "Total do mês", value: formatBRL(total), hint: pct != null ? `${pct}% da sua renda` : '<a class="gold" href="configuracoes.html#renda">Informar renda</a>' })}
      ${statCard({ icon: "check", tone: "pos", label: "Já pago", value: formatBRL(paid), hint: `${done.length} de ${obligations.length}` })}
      ${statCard({ icon: "clock", tone: late.length ? "neg" : "info", label: "A pagar", value: formatBRL(pending), hint: late.length ? `<span class="neg">${late.length} em atraso</span>` : todo.length ? `${todo.length} ${plural(todo.length, "conta", "contas")} a vencer` : "nada pendente" })}
    </div></div>`;

    // ----- lista do mês -----
    const group = (title, items, tone = "") => items.length ? `<div class="group-title"><span ${tone ? `class="${tone}"` : ""}>${title}</span><span>${formatBRL(sum(items, (o) => o.amount))}</span></div><div class="list">${items.map((o) => obligationRow(o, { today, manage: true })).join("")}</div>` : "";
    const listCard = `<div class="card o" style="--o:1"><div class="card-title"><h2>${icon("calendar", { size: 20 })} Contas de ${monthLabel(month, { withYear: false }).toLowerCase()}</h2></div>
      ${obligations.length ? `${group("Atrasadas", late, "neg")}${group("A pagar", todo)}${group("Pagas", done)}`
        : fixed.filter((f) => f.active !== false).length ? emptyState({ icon: "calendar", title: "Nenhuma conta neste mês", text: "As despesas fixas cadastradas só valem a partir do mês em que foram criadas." })
          : `${emptyState({ icon: "repeat", title: "Cadastre suas contas fixas", text: "Toque em um modelo abaixo, ajuste o valor e pronto — eu aviso antes de cada vencimento." })}`}
      ${!fixed.length ? `<div class="pill-row mt-3" style="justify-content:center">${TEMPLATES.map(([n, , , ic], i) => `<button class="tpl" type="button" data-tpl="${i}">${icon(ic, { size: 16 })}${n}</button>`).join("")}</div>` : ""}</div>`;

    // ----- por categoria -----
    const byCat = new Map();
    for (const o of obligations) { const c = fixedCategory(o.category); const cur2 = byCat.get(c.label) || { label: c.short, color: c.color, amount: 0 }; cur2.amount += o.amount; byCat.set(c.label, cur2); }
    const cats = [...byCat.values()].sort((a, b) => b.amount - a.amount).map((c) => ({ ...c, amount: roundMoney(c.amount), pct: total > 0 ? (c.amount / total) * 100 : 0 }));
    const catCard = `<div class="card o" style="--o:2"><div class="card-title"><h2>${icon("pie", { size: 20 })} Por tipo de conta</h2></div>
      ${cats.length ? `<div style="max-width:200px;margin:0 auto"><div class="chart-wrap">${donut({ data: cats.map((c) => ({ label: c.label, value: c.amount, color: c.color })), size: 200, thickness: 26, centerTop: formatCompact(total), centerBottom: "por mês" })}</div></div>${legend(cats)}`
        : emptyState({ icon: "pie", title: "Sem dados ainda", text: "Quando você cadastrar as contas, o gráfico aparece aqui." })}</div>`;

    // ----- dica: peso na renda -----
    const tip = pct == null ? "" : `<div class="card o" style="--o:3"><div class="card-title"><h2>${icon("sparkles", { size: 20 })} Peso na sua renda</h2></div>
      <div class="progress ${pct > 60 ? "neg" : pct > 50 ? "warn" : "pos"}"><i data-w="${Math.min(pct, 100)}"></i></div>
      <p class="muted small mt-3">${pct <= 50 ? `Suas contas fixas ocupam <b>${pct}%</b> da renda — dentro do saudável (até 50%).` : pct <= 60 ? `Suas contas fixas ocupam <b>${pct}%</b> da renda. Está no limite; qualquer imprevisto aperta.` : `Suas contas fixas ocupam <b>${pct}%</b> da renda — alto. Vale renegociar planos e cortar assinaturas.`}</p></div>`;

    // ----- pausadas -----
    const pausedCard = paused.length ? `<div class="card o" style="--o:4"><div class="card-title"><h2>${icon("clock", { size: 20 })} Pausadas</h2><span class="badge">${paused.length}</span></div><div class="list">
      ${paused.map((f) => { const c = fixedCategory(f.category); return `<div class="item" data-id="${f.id}"><div class="ico" style="color:${c.color}">${icon(c.icon, { size: 20 })}</div><div class="main-txt"><b>${escapeHtml(f.description)}</b><span>${formatBRL(f.amount)}${f.dueDay ? ` · dia ${f.dueDay}` : ""}</span></div><div class="end"><button class="btn btn-secondary btn-sm" data-act="reactivate" type="button">Reativar</button><button class="icon-btn sm" data-act="edit" aria-label="Editar" type="button">${icon("edit", { size: 16 })}</button></div></div>`; }).join("")}</div></div>` : "";

    view.innerHTML = `<div class="dash"><div class="stack">${stats}${listCard}</div><div class="stack">${catCard}${tip}${pausedCard}</div></div>`;
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
    view.querySelectorAll(".chart").forEach((c) => c.classList.add("in"));
  }

  // ----- janela de cadastro/edição -----
  function openForm(item = null, preset = null) {
    formSheet({
      title: item ? "Editar despesa fixa" : "Nova despesa fixa",
      values: item ? { name: item.description, amount: item.amount, dueDay: item.dueDay ?? null, category: item.category || "Outros", active: item.active !== false }
        : { category: "Outros", active: true, ...(preset ? { name: preset[0], category: preset[1], dueDay: preset[2] } : {}) },
      fields: [
        { key: "name", label: "Nome da conta", type: "text", required: true, placeholder: "Ex.: Aluguel, Conta de luz", full: true, maxlength: 60 },
        { key: "amount", label: "Valor mensal", type: "money", required: true, hint: "Muda todo mês (luz, água)? Coloque uma média — ao pagar você corrige." },
        { ...DAY_FIELD("dueDay", "Vence todo dia", true), hint: "Sem dia certo? Deixe em branco." },
        { key: "category", label: "Tipo de conta", type: "chips", options: FIXED_CATEGORIES.map((c) => [c.label, c.short, c.icon]) },
        ...(item ? [{ key: "active", label: "Conta ativa (aparece todo mês)", type: "switch", hint: "Desative para pausar sem apagar o histórico." }] : []),
      ],
      submitLabel: item ? "Salvar alterações" : "Adicionar conta",
      onSubmit: async (v) => {
        const data = { description: v.name, amount: v.amount, dueDay: v.dueDay || null, category: v.category, active: item ? v.active : true };
        if (item) { await patch(uid, "fixedExpenses", item.id, data); toastOk("Alterações salvas"); }
        else { await create(uid, "fixedExpenses", data); toastOk(`“${v.name}” adicionada às despesas fixas`); }
      },
      onDelete: item ? async () => {
        if (!(await confirmDelete(`“${item.description}”`, "Os pagamentos já feitos continuam no seu extrato. Para só pausar, use o botão “Conta ativa”."))) return false;
        await deleteWithUndo(uid, "fixedExpenses", item, { label: "Despesa fixa apagada" });
      } : null,
    });
  }

  // ----- cliques -----
  view.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tpl]");
    if (t) openForm(null, TEMPLATES[Number(t.dataset.tpl)]);
    const q = e.target.closest("[data-quick]");
    if (q) return;
  });
  const findOb = (id) => state?.obligations.find((o) => o.id === id);
  bindRowActions(view, {
    pay: (id) => { const o = findOb(id); if (o) payDialog(uid, o, { today, onDone: render }); },
    unpay: (id) => { const o = findOb(id); if (o) unpayFlow(uid, o, { onDone: render }); },
    edit: (id) => { const o = findOb(id); const item = o ? o.source : state?.fixed.find((f) => f.id === id); if (item) openForm(item); },
    reactivate: async (id) => { await patch(uid, "fixedExpenses", id, { active: true }); toastOk("Conta reativada"); },
  });

  await render();
  onChanged(debounce(() => render(), 250));
});
