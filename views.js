// =====================================================================
//  views.js — pedaços de tela (HTML) usados em várias páginas:
//  linha de lançamento, linha de vencimento, card de conselho, etc.
// =====================================================================

import { icon } from "./icons.js";
import { addMonths, cap, escapeHtml, formatBRL, formatDateShort, monthLabel, WEEKDAYS_LONG, weekdayOf, fromISO } from "./utils.js";
import { expenseCategory, fixedCategory } from "./finance.js";

export function hexAlpha(hex, a) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || "");
  if (!m) return `rgba(205,164,94,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}

/** Ícone, cor e nome de um lançamento do extrato. */
export function entryMeta(e) {
  if (e.source === "fixa") return fixedCategory(e.category);
  if (e.source === "divida") return { label: "Dívidas", icon: "scale", color: "#e5707f" };
  if (e.source === "cartao") return { label: "Cartão de crédito", icon: "card", color: "#6aa6de" };
  return expenseCategory(e.category);
}

export function emptyState({ icon: ic = "sparkles", title, text = "", action = "" }) {
  return `<div class="empty"><div class="ico">${icon(ic, { size: 28 })}</div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>${action}</div>`;
}

export function statCard({ icon: ic, tone = "", label, value, hint = "", id = "" }) {
  return `<div class="card stat tilt"><div class="chip-ic ${tone} z1">${icon(ic, { size: 20 })}</div><div class="stat-label">${escapeHtml(label)}</div><div class="stat-value money z2" ${id ? `id="${id}"` : ""}>${value}</div>${hint ? `<div class="stat-hint">${hint}</div>` : ""}</div>`;
}

export function insightCard(i) {
  const act = i.action ? (i.action.href ? `<a class="btn btn-secondary btn-sm act" href="${i.action.href}">${escapeHtml(i.action.label)}</a>` : `<button class="btn btn-secondary btn-sm act" type="button" data-quick="${i.action.quick}">${escapeHtml(i.action.label)}</button>`) : "";
  return `<div class="insight ${i.level}"><div class="ico">${icon(i.icon || "sparkles", { size: 22 })}</div><div><b>${escapeHtml(i.title)}</b><p>${escapeHtml(i.text)}</p>${act}</div></div>`;
}

export function legend(items, { max = 8 } = {}) {
  return `<div class="legend">${items.slice(0, max).map((x) => `<div class="legend-row"><i style="background:${x.color}"></i><span class="grow ellipsis">${escapeHtml(x.label)}</span><b class="money">${formatBRL(x.amount)}</b><small>${Math.round(x.pct)}%</small></div>`).join("")}</div>`;
}

/** Linha de extrato (gasto ou renda). No celular, editar/apagar viram um botão "⋯". */
export function entryRow(e, { today, income = false, del = true, edit = false, fresh = false } = {}) {
  const meta = income ? { label: e.source === "empresa" ? "Empresa" : "Renda", icon: "arrowDown", color: "#5ccb9a" } : entryMeta(e);
  const date = income ? e.receivedAt : e.spentAt;
  const sub = [formatDateShort(date, today), meta.label, e.source && !income ? "pagamento" : ""].filter(Boolean).join(" · ");
  const btns = [
    edit ? `<button class="icon-btn sm hide-narrow" data-act="edit" aria-label="Editar" type="button">${icon("edit", { size: 16 })}</button>` : del ? '<span class="slot hide-narrow" aria-hidden="true"></span>' : "",
    del ? `<button class="icon-btn sm danger hide-narrow" data-act="del" aria-label="Apagar" type="button">${icon("trash", { size: 16 })}</button>` : "",
  ].join("");
  return `<div class="item ${fresh ? "fresh" : ""}" data-id="${e.id}" data-type="${income ? "income" : "expense"}">
    <div class="ico" style="color:${meta.color};background:${hexAlpha(meta.color, 0.13)};border-color:${hexAlpha(meta.color, 0.25)}">${icon(meta.icon, { size: 20 })}</div>
    <div class="main-txt"><b>${escapeHtml(e.description || meta.label)}</b><span>${escapeHtml(sub)}</span></div>
    <div class="end"><div class="amt ${income ? "pos" : ""} money">${income ? "+ " : "− "}${formatBRL(e.amount)}</div>${btns ? `<div class="acts">${btns}<button class="icon-btn sm only-narrow" data-act="more" aria-label="Mais ações" type="button">${icon("dots", { size: 18 })}</button></div>` : ""}</div>
  </div>`;
}

/** Linha de vencimento (conta a pagar) com botão "Paguei". */
export function obligationRow(o, { today, showDate = true, manage = false } = {}) {
  const cat = o.kind === "fixa" ? fixedCategory(o.category) : null;
  const ic = o.kind === "fixa" ? cat.icon : o.kind === "divida" ? "scale" : o.kind === "cartao" ? "card" : "building";
  const color = o.kind === "fixa" ? cat.color : o.kind === "divida" ? "#e5707f" : o.kind === "cartao" ? "#6aa6de" : "#6aa6de";
  const d = o.dueDate ? Number(o.dueDate.slice(8, 10)) : null;
  const status = o.legacy ? "" : o.paid ? "ok" : o.overdue ? "overdue" : o.daysUntil != null && o.daysUntil <= 3 ? "soon" : "";
  let when;
  if (o.legacy) when = "Anterior ao uso do app";
  else if (o.paid) when = `Paga em ${formatDateShort(o.paidAt, today)}`;
  else if (!o.dueDate) when = "Sem dia de vencimento";
  else if (o.overdue) when = `Atrasada há ${-o.daysUntil} ${-o.daysUntil === 1 ? "dia" : "dias"}`;
  else if (o.daysUntil === 0) when = "Vence hoje";
  else if (o.daysUntil === 1) when = "Vence amanhã";
  else when = `Vence em ${o.daysUntil} dias`;
  const sub = [when, o.detail, o.kind === "fixa" ? cat.short : null].filter(Boolean).join(" · ");
  const tag = o.company ? `<em class="co-tag">${icon("building", { size: 12 })}${escapeHtml(o.company.name)}</em>` : "";
  const act = o.legacy ? `<button class="btn btn-ghost btn-sm" data-act="pay" type="button" title="Registrar este pagamento">Registrar</button>`
    : o.paid ? `<button class="btn btn-ghost btn-sm" data-act="unpay" type="button">Desfazer</button>`
      : `<button class="btn btn-ok btn-sm" data-act="pay" type="button">${icon("check", { size: 16 })} Paguei</button>`;
  return `<div class="item ${o.overdue ? "overdue" : ""} ${o.paid ? "done" : ""}" data-id="${escapeHtml(o.id)}">
    ${showDate ? `<div class="date-badge ${status}"><b>${d ?? "—"}</b><span>${o.dueDate ? monthLabel(o.dueDate.slice(0, 7), { short: true, withYear: false }) : "sem dia"}</span></div>` : `<div class="ico" style="color:${color};background:${hexAlpha(color, 0.13)}">${icon(ic, { size: 20 })}</div>`}
    <div class="main-txt"><b>${escapeHtml(o.title)}</b><span>${tag}${escapeHtml(sub)}</span></div>
    <div class="end stack"><div class="amt money">${formatBRL(o.amount)}</div><div class="acts">${act}${manage ? `<button class="icon-btn sm hide-narrow" data-act="edit" aria-label="Editar" type="button">${icon("edit", { size: 16 })}</button><button class="icon-btn sm only-narrow" data-act="more" aria-label="Mais ações" type="button">${icon("dots", { size: 18 })}</button>` : ""}</div></div>
  </div>`;
}

export function dayHeading(iso, today) {
  if (iso === today) return "Hoje";
  const wd = WEEKDAYS_LONG[weekdayOf(iso)];
  return `${wd.charAt(0).toUpperCase() + wd.slice(1)}, ${formatDateShort(iso, today)}`;
}
export { fromISO };


/** Navegador de mês (‹ dezembro 2026 ›). onChange(key) é chamado a cada troca.
 *  Desenha numa caixa própria dentro de `host` — os outros botões do cabeçalho não são tocados. */
export function mountMonthNav(host, { value, onChange, max = null, min = null }) {
  let cur = value;
  const box = document.createElement("div");
  box.className = "mn-box";
  host.prepend(box);
  const paint = () => {
    box.innerHTML = `<div class="month-nav"><button class="icon-btn" type="button" data-mn="-1" aria-label="Mês anterior" ${min && cur <= min ? "disabled" : ""}>${icon("chevronLeft", { size: 20 })}</button><b>${cap(monthLabel(cur))}</b><button class="icon-btn" type="button" data-mn="1" aria-label="Próximo mês" ${max && cur >= max ? "disabled" : ""}>${icon("chevronRight", { size: 20 })}</button></div>`;
  };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mn]");
    if (!b || b.disabled) return;
    cur = addMonths(cur, Number(b.dataset.mn));
    paint();
    onChange(cur);
  });
  paint();
  return { get: () => cur, set(v) { cur = v; paint(); } };
}
