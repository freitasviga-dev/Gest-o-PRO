// =====================================================================
//  extrato.js — tudo o que entrou e saiu no mês, com busca e filtros.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { getProfile, loadMonth, onChanged } from "./data.js";
import { entryRow, emptyState, statCard, mountMonthNav, dayHeading, entryMeta } from "./views.js";
import { bindRowActions, deleteExpenseSmart, deleteWithUndo } from "./actions.js";
import { openQuickAdd } from "./quickadd.js";
import { toast, SKELETON } from "./ui.js";
import {
  debounce, downloadFile, escapeHtml, formatBRL, formatDateBR, formatNumber, monthKey, monthLabel, normalizeText, plural, roundMoney, sum, toCSV,
} from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
const PAGE = 120;

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  let month = cur, data = null, shown = PAGE, busy = false, again = false;
  const f = { q: "", kind: "all", cat: "" };

  const nav = mountMonthNav($("#head-actions"), { value: month, max: cur, onChange: (m) => { month = m; shown = PAGE; f.cat = ""; render(); } });
  $("#head-actions").insertAdjacentHTML("beforeend", `<button class="btn btn-secondary" type="button" id="btn-csv">${icon("download", { size: 18 })}<span class="hide-sm"> Baixar planilha</span></button><button class="btn btn-secondary no-print" type="button" id="btn-print" aria-label="Imprimir">${icon("print", { size: 18 })}</button>`);

  view.innerHTML = SKELETON(4, 80);

  async function load() {
    const [profile, m] = await Promise.all([getProfile(uid), loadMonth(uid, month)]);
    const rows = [
      ...m.expenses.map((e) => ({ kind: e.source || e.paymentId ? "conta" : "gasto", income: false, date: e.spentAt, item: e })),
      ...m.incomes.map((i) => ({ kind: "renda", income: true, date: i.receivedAt, item: i })),
    ].sort((a, b) => b.date.localeCompare(a.date) || String(b.item.createdAt || "").localeCompare(String(a.item.createdAt || "")));
    return { profile, rows, expenses: m.expenses, incomes: m.incomes };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { data = await load(); paint(); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  const matches = (r) => {
    if (f.kind !== "all" && r.kind !== f.kind) return false;
    const label = r.income ? "renda" : entryMeta(r.item).label;
    if (f.cat && label !== f.cat) return false;
    if (f.q) {
      // Aceita valor do jeito que se escreve no Brasil ("33,33", "1.234,56", "R$ 33") e também 33.33.
      const amt = Number(r.item.amount) || 0;
      const hay = normalizeText(`${r.item.description || ""} ${label} ${formatNumber(amt)} ${amt.toFixed(2).replace(".", ",")} ${amt}`);
      const q = normalizeText(f.q).replace(/^r\$\s*/, "");
      if (q && !hay.includes(q)) return false;
    }
    return true;
  };

  function paint() {
    const { profile, rows, expenses, incomes } = data;
    const fixedIncome = Number(profile.monthlyIncome) || 0;
    const inTotal = roundMoney(fixedIncome + sum(incomes, (i) => i.amount));
    const outTotal = roundMoney(sum(expenses, (e) => e.amount));
    const balance = roundMoney(inTotal - outTotal);
    const cats = [...new Set(rows.filter((r) => !r.income).map((r) => entryMeta(r.item).label))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const vis = rows.filter(matches);
    const filtered = f.q || f.kind !== "all" || f.cat;

    const stats = `<div class="stats-wrap"><div class="stats-grid c3">
      ${statCard({ icon: "arrowDown", tone: "pos", label: "Entradas", value: formatBRL(inTotal), hint: fixedIncome > 0 ? `inclui renda mensal de ${formatBRL(fixedIncome)}` : `${incomes.length} ${plural(incomes.length, "lançamento", "lançamentos")}` })}
      ${statCard({ icon: "arrowUp", tone: "neg", label: "Saídas", value: formatBRL(outTotal), hint: `${expenses.length} ${plural(expenses.length, "lançamento", "lançamentos")}` })}
      ${statCard({ icon: "wallet", tone: balance >= 0 ? "info" : "neg", label: "Saldo do mês", value: formatBRL(balance, { sign: true }), hint: balance >= 0 ? "entrou mais do que saiu" : "saiu mais do que entrou" })}
    </div></div>`;

    const kinds = [["all", "Tudo", rows.length], ["gasto", "Gastos", rows.filter((r) => r.kind === "gasto").length], ["conta", "Contas pagas", rows.filter((r) => r.kind === "conta").length], ["renda", "Rendas", rows.filter((r) => r.kind === "renda").length]];
    const controls = `<div class="card tight no-print" style="margin-top:18px"><div class="grid" style="gap:12px">
      <div class="search"><span class="ic">${icon("search", { size: 18 })}</span><input id="ex-q" type="search" inputmode="search" placeholder="Buscar por descrição, categoria ou valor" value="${escapeHtml(f.q)}" autocomplete="off" /></div>
      <div class="between" style="flex-wrap:wrap"><div class="chips scroll" id="ex-kind">${kinds.map(([k, l, n]) => `<button type="button" class="chip ${f.kind === k ? "active" : ""}" data-kind="${k}">${l} <small style="opacity:.7">${n}</small></button>`).join("")}</div>
        ${cats.length > 1 ? `<select id="ex-cat" style="max-width:220px"><option value="">Todas as categorias</option>${cats.map((c) => `<option ${f.cat === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}</select>` : ""}</div></div></div>`;

    let body;
    if (!rows.length) body = `<div class="card" style="margin-top:18px">${emptyState({ icon: "list", title: `Nada lançado em ${monthLabel(month, { withYear: false }).toLowerCase()}`, text: month === cur ? "Toque no + para anotar seu primeiro gasto ou renda." : "Não há lançamentos neste mês.", action: month === cur ? '<button class="btn btn-primary" type="button" data-quick="gasto">Lançar agora</button>' : "" })}</div>`;
    else if (!vis.length) body = `<div class="card" style="margin-top:18px">${emptyState({ icon: "search", title: "Nada encontrado", text: "Tente outra palavra ou limpe os filtros.", action: '<button class="btn btn-secondary" type="button" id="ex-clear">Limpar filtros</button>' })}</div>`;
    else {
      const days = new Map();
      for (const r of vis.slice(0, shown)) { if (!days.has(r.date)) days.set(r.date, []); days.get(r.date).push(r); }
      const totalVis = roundMoney(sum(vis, (r) => (r.income ? r.item.amount : -r.item.amount)));
      body = `<div class="card" style="margin-top:18px">${filtered ? `<div class="between mb-3"><span class="muted small">${vis.length} ${plural(vis.length, "resultado", "resultados")} · soma ${formatBRL(totalVis, { sign: true })}</span><button class="btn btn-ghost btn-sm no-print" type="button" id="ex-clear">Limpar filtros</button></div>` : ""}
        ${[...days.entries()].map(([d, list]) => {
          const dayTotal = roundMoney(sum(list, (r) => (r.income ? r.item.amount : -r.item.amount)));
          return `<div class="group-title"><span>${dayHeading(d, today)}</span><span class="${dayTotal < 0 ? "" : "pos"}">${formatBRL(dayTotal, { sign: true })}</span></div><div class="list">${list.map((r) => entryRow(r.item, { today, income: r.income, edit: r.income ? r.item.source !== "empresa" : !r.item.source && !r.item.paymentId, del: true })).join("")}</div>`;
        }).join("")}
        ${vis.length > shown ? `<button class="btn btn-secondary btn-block mt-3 no-print" type="button" id="ex-more">Mostrar mais ${Math.min(PAGE, vis.length - shown)} de ${vis.length - shown}</button>` : ""}</div>`;
    }
    view.innerHTML = stats + controls + body;

    const q = $("#ex-q");
    q?.addEventListener("input", debounce(() => { f.q = q.value.trim(); shown = PAGE; const pos = q.selectionStart; paint(); const nq = $("#ex-q"); nq.focus(); nq.setSelectionRange(pos, pos); }, 220));
    $("#ex-kind")?.addEventListener("click", (e) => { const b = e.target.closest("[data-kind]"); if (b) { f.kind = b.dataset.kind; shown = PAGE; paint(); } });
    $("#ex-cat")?.addEventListener("change", (e) => { f.cat = e.target.value; shown = PAGE; paint(); });
    $("#ex-clear")?.addEventListener("click", () => { f.q = ""; f.kind = "all"; f.cat = ""; paint(); });
    $("#ex-more")?.addEventListener("click", () => { shown += PAGE; paint(); });
  }

  const find = (id) => data?.rows.find((r) => r.item.id === id);
  bindRowActions(view, {
    del: (id) => {
      const r = find(id); if (!r) return;
      if (r.income) {
        if (r.item.source === "empresa") return toast("Essa renda veio da empresa. Para apagar, use o extrato da própria empresa.", { duration: 5200 });
        return deleteWithUndo(uid, "incomes", r.item, { label: "Renda apagada", onDone: render });
      }
      return deleteExpenseSmart(uid, r.item, { onDone: render });
    },
    edit: (id) => {
      const r = find(id); if (!r) return; const it = r.item;
      openQuickAdd(r.income ? "renda" : "gasto", { edit: { kind: r.income ? "income" : "expense", id: it.id, amount: it.amount, category: it.category, description: it.description, date: r.income ? it.receivedAt : it.spentAt } });
    },
  });

  $("#btn-csv").addEventListener("click", () => {
    if (!data?.rows.length) return toast("Não há lançamentos neste mês para exportar.");
    const cols = [
      { label: "Data", get: (r) => formatDateBR(r.date) }, { label: "Tipo", get: (r) => (r.income ? "Renda" : r.kind === "conta" ? "Conta paga" : "Gasto") },
      { label: "Categoria", get: (r) => (r.income ? (r.item.source === "empresa" ? "Empresa" : "Renda") : entryMeta(r.item).label) }, { label: "Descrição", get: (r) => r.item.description || "" },
      { label: "Valor", get: (r) => (r.income ? 1 : -1) * Number(r.item.amount) },
    ];
    downloadFile(`extrato-${month}.csv`, toCSV(vis(), cols), "text/csv;charset=utf-8");
    toast("Planilha baixada. Abre direto no Excel ou Google Planilhas.");
  });
  const vis = () => data.rows.filter(matches);
  $("#btn-print").addEventListener("click", () => window.print());

  await render();
  onChanged(debounce(() => render(), 250));
});
