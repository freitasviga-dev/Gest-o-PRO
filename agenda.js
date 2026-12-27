// =====================================================================
//  agenda.js — o calendário de contas do mês.
//  Mostra tudo que vence (despesas fixas, parcelas de dívidas, faturas de
//  cartão e custos fixos das empresas), dia a dia, e deixa marcar "Paguei".
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { loadContext, ensureMonthPayments, onChanged } from "./data.js";
import { obligationRow, emptyState, statCard, mountMonthNav } from "./views.js";
import { payDialog, unpayFlow, bindRowActions } from "./actions.js";
import { SKELETON } from "./ui.js";
import {
  addMonths, cap, dayOfMonth, daysInMonth, debounce, escapeHtml, formatBRL, formatCompact, monthKey, monthLabel, plural, relativeDay,
  roundMoney, sum, WEEKDAYS_LONG, WEEKDAYS_SHORT, weekdayOf,
} from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);

const KINDS = [
  { id: "all", label: "Tudo" },
  { id: "fixa", label: "Despesas fixas", color: "var(--gold)" },
  { id: "divida", label: "Dívidas", color: "var(--neg)" },
  { id: "cartao", label: "Cartões", color: "var(--info)" },
  { id: "ccusto", label: "Empresas", color: "var(--info)" },
];

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today), prev = addMonths(cur, -1), next = addMonths(cur, 1);
  let month = cur, sel = today, kind = "all";
  let ctx = null, busy = false, again = false;
  const byId = new Map();

  const nav = mountMonthNav($("#head-actions"), {
    value: month, min: addMonths(cur, -12), max: addMonths(cur, 12),
    onChange: async (m) => { month = m; sel = m === cur ? today : null; await ensureMonthPayments(uid, ctx, month); paint(); },
  });
  $("#head-actions").insertAdjacentHTML("beforeend", `<button class="btn btn-secondary" type="button" id="btn-today" hidden>${icon("calendar", { size: 18 })} Hoje</button><button class="btn btn-secondary no-print hide-sm" type="button" id="btn-print" aria-label="Imprimir">${icon("print", { size: 18 })}</button>`);
  $("#btn-today").addEventListener("click", async () => { month = cur; sel = today; nav.set(cur); await ensureMonthPayments(uid, ctx, month); paint(); });
  $("#btn-print").addEventListener("click", () => window.print());

  view.innerHTML = SKELETON(4, 90);

  async function reload() {
    if (busy) { again = true; return; }
    busy = true;
    try { ctx = await loadContext(uid, today, { before: 1, after: 1 }); await ensureMonthPayments(uid, ctx, month); paint(); }
    catch (e) { console.error(e); if (!ctx) throw e; }
    finally { busy = false; if (again) { again = false; reload(); } }
  }

  // ---------- peças ----------
  const dayIso = (d) => `${month}-${String(d).padStart(2, "0")}`;
  const dotClass = (o) => (o.legacy ? "old" : o.paid ? "ok" : o.overdue ? "late" : o.kind === "ccusto" ? "biz" : "");
  const dayLabel = (iso) => (iso === today ? "Hoje" : cap(WEEKDAYS_LONG[weekdayOf(iso)]));

  function calendar(byDay) {
    const dim = daysInMonth(month), lead = weekdayOf(`${month}-01`);
    const prevDim = daysInMonth(addMonths(month, -1));
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(`<div class="cal-d off" aria-hidden="true">${prevDim - lead + 1 + i}</div>`);
    for (let d = 1; d <= dim; d++) {
      const iso = dayIso(d), list = byDay.get(iso) || [];
      const open = list.filter((o) => !o.paid);
      const dots = list.slice(0, 4).map((o) => `<i class="${dotClass(o)}"></i>`).join("") + (list.length > 4 ? "<small>+</small>" : "");
      const amt = open.length ? `<span class="cal-amt money">${formatCompact(sum(open, (o) => o.amount))}</span>` : "";
      const spoken = list.length ? `, ${list.length} ${plural(list.length, "conta", "contas")}${open.length ? `, ${open.length} a pagar` : ", todas pagas"}` : "";
      cells.push(`<button type="button" class="cal-d ${iso === today ? "today" : ""} ${iso === sel ? "sel" : ""}" data-day="${iso}" aria-pressed="${iso === sel}" aria-label="Dia ${d}${spoken}"><span>${d}</span><div class="cal-dots">${dots}</div>${amt}</button>`);
    }
    const tail = (7 - ((lead + dim) % 7)) % 7;
    for (let i = 1; i <= tail; i++) cells.push(`<div class="cal-d off" aria-hidden="true">${i}</div>`);
    return `<div class="cal" role="group" aria-label="Calendário de ${monthLabel(month)}">${WEEKDAYS_SHORT.map((w) => `<div class="cal-h">${w}</div>`).join("")}${cells.join("")}</div>
      <div class="cal-legend"><span><i class="late"></i>Atrasada</span><span><i></i>A pagar</span><span><i class="ok"></i>Paga</span><span><i class="biz"></i>Empresa</span></div>`;
  }

  function dayCard(byDay) {
    if (!sel) return `<div class="card o" style="--o:2" id="day-card"><div class="card-title"><h2>${icon("calendar", { size: 20 })} Dia a dia</h2></div>${emptyState({ icon: "calendar", title: "Escolha um dia", text: "Toque em um dia do calendário para ver o que vence nele." })}</div>`;
    const list = byDay.get(sel) || [];
    const open = list.filter((o) => !o.paid);
    const when = sel === today ? "hoje" : relativeDay(sel, today);
    return `<div class="card o" style="--o:2" id="day-card">
      <div class="card-title"><h2>${icon("calendar", { size: 20 })} ${dayLabel(sel)}, ${dayOfMonth(sel)} de ${monthLabel(month, { withYear: false }).toLowerCase()}</h2>${list.length ? `<span class="badge ${open.length ? "gold" : "pos"}">${open.length ? `${formatBRL(sum(open, (o) => o.amount))} a pagar` : "tudo pago"}</span>` : ""}</div>
      ${list.length ? `<div class="list">${list.map((o) => obligationRow(o, { today, showDate: false })).join("")}</div>`
        : `<div class="empty small-empty"><p class="muted">Nenhuma conta vence ${sel === today ? "hoje" : "neste dia"}${when && sel !== today ? ` (${when})` : ""}.</p><button class="btn btn-secondary btn-sm mt-2" type="button" data-quick="fixa">${icon("plus", { size: 16 })} Cadastrar conta fixa</button></div>`}</div>`;
  }

  function paint() {
    byId.clear();
    const all = ctx.obligations(month);
    all.forEach((o) => byId.set(o.id, o));
    const real = all.filter((o) => !o.legacy);
    const legacy = all.filter((o) => o.legacy);
    const filtered = real.filter((o) => kind === "all" || o.kind === kind);
    const open = real.filter((o) => !o.paid), late = real.filter((o) => o.overdue);
    const total = roundMoney(sum(real, (o) => o.amount)), paid = roundMoney(sum(real.filter((o) => o.paid), (o) => o.amount)), pending = roundMoney(total - paid);

    if (sel && !sel.startsWith(month)) sel = null;
    if (!sel) { const firstOpen = real.find((o) => o.dueDate && !o.paid) || real.find((o) => o.dueDate); sel = firstOpen?.dueDate || `${month}-01`; }

    const byDay = new Map();
    for (const o of all) if (o.dueDate) { if (!byDay.has(o.dueDate)) byDay.set(o.dueDate, []); byDay.get(o.dueDate).push(o); }

    $("#btn-today").hidden = month === cur;
    const sub = $(".page-head .sub");
    if (sub) sub.textContent = real.length
      ? `${real.length} ${plural(real.length, "conta", "contas")} em ${monthLabel(month, { withYear: false }).toLowerCase()} · ${late.length ? `${late.length} atrasada${late.length > 1 ? "s" : ""}` : pending > 0 ? `faltam ${formatBRL(pending)}` : "tudo pago"}.`
      : "Veja de uma vez tudo que vence no mês e marque o que já foi pago.";

    // ----- indicadores -----
    const stats = `<div class="stats-wrap o" style="--o:0"><div class="stats-grid c3">
      ${statCard({ icon: "clock", tone: late.length ? "neg" : "info", label: "A pagar", value: formatBRL(pending), hint: late.length ? `<span class="neg">${late.length} em atraso · ${formatBRL(sum(late, (o) => o.amount))}</span>` : open.length ? `${open.length} ${plural(open.length, "conta", "contas")} em aberto` : "nada pendente" })}
      ${statCard({ icon: "check", tone: "pos", label: "Já pago", value: formatBRL(paid), hint: `${real.length - open.length} de ${real.length}` })}
      ${statCard({ icon: "calendar", label: "Total do mês", value: formatBRL(total), hint: monthLabel(month) })}
    </div></div>`;

    // ----- calendário -----
    const calCard = `<div class="card o" style="--o:1"><div class="card-title"><h2>${icon("calendar", { size: 20 })} ${cap(monthLabel(month))}</h2></div>${calendar(byDay)}</div>`;

    // ----- atrasadas de meses anteriores (só no mês atual) -----
    const oldLate = month === cur ? ctx.obligations(prev).filter((o) => !o.paid && o.overdue) : [];
    oldLate.forEach((o) => byId.set(o.id, o));
    const lateCard = oldLate.length ? `<div class="card o warn-card" style="--o:3"><div class="card-title"><h2>${icon("alarm", { size: 20 })} Atrasadas de ${monthLabel(prev, { withYear: false }).toLowerCase()}</h2><span class="badge neg">${formatBRL(sum(oldLate, (o) => o.amount))}</span></div>
      <div class="list">${oldLate.map((o) => obligationRow(o, { today })).join("")}</div></div>` : "";

    // ----- lista do mês, com filtro -----
    const counts = Object.fromEntries(KINDS.map((k) => [k.id, k.id === "all" ? real.length : real.filter((o) => o.kind === k.id).length]));
    const chips = KINDS.filter((k) => k.id === "all" || counts[k.id] > 0).map((k) => `<button class="chip ${kind === k.id ? "active" : ""}" type="button" data-kind="${k.id}">${k.label}<em>${counts[k.id]}</em></button>`).join("");
    const group = (title, items, tone = "") => items.length ? `<div class="group-title"><span ${tone ? `class="${tone}"` : ""}>${title}</span><span>${formatBRL(sum(items, (o) => o.amount))}</span></div><div class="list">${items.map((o) => obligationRow(o, { today })).join("")}</div>` : "";
    const lateF = filtered.filter((o) => o.overdue), todoF = filtered.filter((o) => !o.paid && !o.overdue), doneF = filtered.filter((o) => o.paid);
    const legacyBlock = legacy.length ? `<details class="fold mt-3"><summary>Anteriores ao uso do app (${legacy.length})</summary><p class="muted small mb-2">Contas de antes de você começar a usar o Gestão PRO. Se pagou alguma depois, toque em “Registrar”.</p><div class="list">${legacy.map((o) => obligationRow(o, { today })).join("")}</div></details>` : "";
    const listCard = `<div class="card o" style="--o:4"><div class="card-title"><h2>${icon("list", { size: 20 })} Todas as contas do mês</h2></div>
      ${real.length || legacy.length ? `${real.length > 1 ? `<div class="chips scroll tab-bar" role="tablist">${chips}</div>` : ""}
        ${filtered.length ? `${group("Atrasadas", lateF, "neg")}${group("A pagar", todoF)}${group("Pagas", doneF)}` : real.length ? emptyState({ icon: "check", title: "Nada neste filtro", text: "Escolha outro tipo de conta acima." }) : emptyState({ icon: "calendar", title: "Nenhuma conta com controle neste mês", text: "As contas deste mês são anteriores ao uso do app." })}
        ${legacyBlock}`
        : emptyState({ icon: "calendar", title: "Nada vence neste mês", text: "Cadastre suas despesas fixas, dívidas e cartões e eu mostro tudo aqui, com aviso antes de vencer.", action: `<div class="row mt-3" style="justify-content:center"><a class="btn btn-primary" href="despesas-fixas.html">${icon("repeat", { size: 18 })} Despesas fixas</a><a class="btn btn-secondary" href="dividas.html">Dívidas</a></div>` })}</div>`;

    // ----- próximos 7 dias (sempre a partir de hoje) -----
    const upcoming = [...ctx.obligations(cur), ...ctx.obligations(next)].filter((o) => !o.paid && !o.legacy && o.dueDate && o.daysUntil != null && o.daysUntil >= 0 && o.daysUntil <= 7).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    upcoming.forEach((o) => byId.set(o.id, o));
    const upCard = `<div class="card o" style="--o:5"><div class="card-title"><h2>${icon("clock", { size: 20 })} Próximos 7 dias</h2>${upcoming.length ? `<span class="badge gold">${formatBRL(sum(upcoming, (o) => o.amount))}</span>` : ""}</div>
      ${upcoming.length ? `<div class="list">${upcoming.slice(0, 6).map((o) => obligationRow(o, { today })).join("")}</div>${upcoming.length > 6 ? `<p class="muted small mt-2">e mais ${upcoming.length - 6} ${plural(upcoming.length - 6, "conta", "contas")}.</p>` : ""}`
        : `<p class="muted small">Nada vence nos próximos 7 dias. Aproveite a tranquilidade 😌</p>`}</div>`;

    // ----- por tipo -----
    const kinds = KINDS.filter((k) => k.id !== "all").map((k) => {
      const items = real.filter((o) => o.kind === k.id);
      const t = roundMoney(sum(items, (o) => o.amount)), p = roundMoney(sum(items.filter((o) => o.paid), (o) => o.amount));
      return { ...k, items, total: t, paid: p, pct: t > 0 ? Math.min((p / t) * 100, 100) : 0 };
    }).filter((k) => k.items.length);
    const kindCard = kinds.length ? `<div class="card o" style="--o:6"><div class="card-title"><h2>${icon("pie", { size: 20 })} Por tipo de conta</h2></div>
      <div class="kind-list">${kinds.map((k) => `<div class="kind-row"><div class="between"><span>${escapeHtml(k.label)}</span><b class="money">${formatBRL(k.total)}</b></div><div class="progress ${k.pct >= 100 ? "pos" : ""}"><i data-w="${k.pct.toFixed(0)}"></i></div><small class="muted">${formatBRL(k.paid)} pagos · ${formatBRL(k.total - k.paid)} a pagar</small></div>`).join("")}</div></div>` : "";

    view.innerHTML = `<div class="dash"><div class="stack">${stats}${calCard}${lateCard}${listCard}</div><div class="stack">${dayCard(byDay)}${upCard}${kindCard}</div></div>`;
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
    view._byDay = byDay;
  }

  /** Troca o dia escolhido sem redesenhar a página inteira. */
  function selectDay(iso) {
    sel = iso;
    view.querySelectorAll(".cal-d[data-day]").forEach((c) => { const on = c.dataset.day === sel; c.classList.toggle("sel", on); c.setAttribute("aria-pressed", String(on)); });
    const old = $("#day-card");
    if (old) { const tpl = document.createElement("template"); tpl.innerHTML = dayCard(view._byDay || new Map()).trim(); const fresh = tpl.content.firstElementChild; old.replaceWith(fresh); }
  }

  view.addEventListener("click", (e) => {
    const day = e.target.closest("[data-day]");
    if (day) { selectDay(day.dataset.day); return; }
    const k = e.target.closest("[data-kind]");
    if (k) { kind = k.dataset.kind; paint(); }
  });
  const find = (id) => byId.get(id);
  bindRowActions(view, {
    pay: (id) => { const o = find(id); if (o) payDialog(uid, o, { today, onDone: reload }); },
    unpay: (id) => { const o = find(id); if (o) unpayFlow(uid, o, { onDone: reload }); },
  });

  await reload();
  onChanged(debounce(() => reload(), 250));
});
