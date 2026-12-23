// =====================================================================
//  empresa.js — a página de UMA empresa: resultado do mês (bruto, custo,
//  líquido), extrato próprio, custos fixos, clientes que devem (fiado)
//  e sócios — este último só aparece se a empresa tiver sócios.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { donut, ring, dayBars, bars } from "./charts.js";
import {
  list, getOne, getProfile, ensureTracking, loadPayments, loadCompanyBundle, loadCompanyRange, addCompanyEntry, updateCompanyEntry,
  receiveEntry, create, patch, deleteCompanyAll, onChanged,
} from "./data.js";
import { summarizeCompany, buildObligations, COMPANY_COST_CATEGORIES, COMPANY_SERVICE_CATEGORIES } from "./finance.js";
import { companyInsights } from "./insights.js";
import { emptyState, statCard, insightCard, legend, obligationRow, mountMonthNav, dayHeading } from "./views.js";
import { payDialog, unpayFlow, bindRowActions, deleteWithUndo, deleteCompanyEntryWithUndo } from "./actions.js";
import { formSheet, confirmDelete, DAY_FIELD } from "./forms.js";
import { toastOk, toastErr, friendlyError, countUp, animateIn, confirmDialog, SKELETON } from "./ui.js";
import {
  addMonths, cap, dayOfMonth, daysInMonth, debounce, diffDays, downloadFile, escapeHtml, firstName, formatBRL, formatCompact, formatDateBR,
  formatDateShort, formatPct, monthKey, monthLabel, normalizeText, pad2, plural, roundMoney, sum, toCSV,
} from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
const PAGE = 100;

const TYPES = {
  receita: { label: "Serviço / venda", short: "Serviço", icon: "wrench", color: "#5ccb9a", sign: 1 },
  despesa: { label: "Custo / despesa", short: "Custo", icon: "receipt", color: "#e5707f", sign: -1 },
  salario: { label: "Salário", short: "Salário", icon: "user", color: "#6aa6de", sign: -1 },
  retirada_socio: { label: "Retirada", short: "Retirada", icon: "wallet", color: "#e8c585", sign: -1 },
};
const TABS = [
  { id: "resumo", label: "Resumo", icon: "pie" },
  { id: "extrato", label: "Extrato", icon: "list" },
  { id: "custos", label: "Custos fixos", icon: "repeat" },
  { id: "receber", label: "A receber", icon: "clock" },
  { id: "socios", label: "Sócios", icon: "users" },
];
const COST_TEMPLATES = [
  ["Aluguel do ponto", "Aluguel", 10, "house"], ["Energia", "Água / Luz / Internet", 15, "bolt"], ["Internet", "Água / Luz / Internet", 20, "wifi"],
  ["Água", "Água / Luz / Internet", 12, "drop"], ["Contador", "Imposto / Taxa", 25, "file"], ["Imposto (DAS / MEI)", "Imposto / Taxa", 20, "percent"],
  ["Funcionário", "Funcionário", 5, "user"], ["Sistema / software", "Outro", 5, "repeat"], ["Marketing", "Marketing", 1, "sparkles"],
];

const userErr = (msg) => { const e = new Error(msg); e.userMessage = msg; return e; };
/** Data em que o dinheiro "conta": serviço recebido vale pela data do recebimento; o resto, pela data do lançamento. */
const effDate = (e) => String(e.type === "receita" && e.paid !== false ? e.paidAt || e.entryDate : e.entryDate).slice(0, 10);
const isFiado = (e) => e.type === "receita" && e.paid === false;
const signed = (e) => (isFiado(e) ? 0 : (TYPES[e.type]?.sign ?? -1) * (Number(e.amount) || 0));

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  const slug = new URLSearchParams(location.search).get("slug") || "";
  let month = cur, tab = (location.hash || "").slice(1), state = null, busy = false, again = false, shown = PAGE, evo = null, heroKey = "";
  const f = { q: "", kind: "all" };

  const all = await list(uid, "companies");
  let company = all.find((c) => c.slug === slug) || (!slug && all.length === 1 ? all[0] : null);
  if (!company) {
    $("#c-name").textContent = "Empresa não encontrada";
    $("#c-sub").textContent = "";
    view.innerHTML = `<div class="card">${emptyState({ icon: "building", title: "Não achei essa empresa", text: "O link pode estar errado ou a empresa foi apagada.", action: '<a class="btn btn-primary" href="empresas.html">Ver minhas empresas</a>' })}</div>`;
    return;
  }
  if (!TABS.some((t) => t.id === tab) || (tab === "socios" && !company.hasPartners)) tab = "resumo";

  // ----- cabeçalho -----
  const head = $("#head-actions");
  head.innerHTML = "";
  mountMonthNav(head, { value: month, max: cur, onChange: (m) => { month = m; shown = PAGE; render(); } });
  head.insertAdjacentHTML("beforeend", `<button class="btn btn-primary" type="button" id="btn-new">${icon("plus", { size: 18, stroke: 2.4 })} Novo lançamento</button><button class="icon-btn" type="button" id="btn-edit-co" aria-label="Dados da empresa">${icon("settings", { size: 20 })}</button>`);
  $("#btn-new").addEventListener("click", () => entryForm(null, { type: tab === "custos" ? "despesa" : "receita" }));
  $("#btn-edit-co").addEventListener("click", () => companyForm());
  view.innerHTML = SKELETON(4, 110);

  // ----- carregar -----
  async function load() {
    const fresh = await getOne(uid, "companies", company.id);
    if (fresh) company = fresh;
    const [profile, bundle, payments] = await Promise.all([getProfile(uid), loadCompanyBundle(uid, company, month), loadPayments(uid, [month])]);
    const trackingSince = await ensureTracking(uid, profile, today);
    bundle.partners.sort((a, b) => (Number(b.percentage) || 0) - (Number(a.percentage) || 0));
    const obs = buildObligations({ month, today, trackingSince, companyCosts: bundle.fixedCosts.map((cost) => ({ company, cost })), payments }).map((o) => ({ ...o, company: null }));
    const s = summarizeCompany({ entries: bundle.entries, month, partners: bundle.partners, fixedCosts: bundle.fixedCosts, company });
    return { bundle, obs, sum: s };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  const partnerName = (id) => state?.bundle.partners.find((p) => p.id === id)?.name || "";
  const entryById = (id) => state?.bundle.entries.find((e) => e.id === id);
  const obById = (id) => state?.obs.find((o) => o.id === id);
  const breakEven = (s) => (s.fixedMonthly > 0 ? roundMoney(s.fixedMonthly / (1 - (s.bruto > 0 ? Math.min(s.materialEmbutido / s.bruto, 0.9) : 0))) : 0);

  // ----- linha de lançamento da empresa -----
  function coRow(e, { dateLabel = false, actions = true, since = false } = {}) {
    const t = TYPES[e.type] || TYPES.despesa;
    const fiado = isFiado(e);
    const color = fiado ? "#e9b44f" : t.color;
    const ic = fiado ? "clock" : e.type === "receita" && e.category === "Venda de produto" ? "bag" : t.icon;
    const profit = e.type === "receita" ? roundMoney(Number(e.amount) - (Number(e.materialCost) || 0)) : null;
    const sub = [];
    if (dateLabel) sub.push(formatDateShort(effDate(e), today));
    if (since && fiado) { const d = Math.max(diffDays(today, String(e.entryDate).slice(0, 10)), 0); sub.push(d === 0 ? "feito hoje" : `há ${d} ${plural(d, "dia", "dias")}`); }
    if (e.type === "retirada_socio") sub.push(["Retirada", partnerName(e.partnerId)].filter(Boolean).join(" · "));
    else sub.push(e.category || t.short);
    if (e.client) sub.push(e.client);
    if (e.type === "receita" && Number(e.materialCost) > 0) sub.push(`material ${formatBRL(e.materialCost)} · lucro ${formatBRL(profit)}`);
    if (e.type === "receita" && !fiado && e.paidAt && String(e.paidAt).slice(0, 10) !== String(e.entryDate).slice(0, 10)) sub.push(`feito em ${formatDateShort(String(e.entryDate).slice(0, 10), today)}`);
    const editable = !e.paymentId;
    const amt = fiado ? `<div class="amt warn money">${formatBRL(e.amount)}</div>` : `<div class="amt ${t.sign > 0 ? "pos" : ""} money">${t.sign > 0 ? "+" : "−"} ${formatBRL(e.amount)}</div>`;
    const btns = !actions ? "" : [
      fiado ? `<button class="btn btn-ok btn-sm" data-act="recebi" type="button">${icon("check", { size: 16 })} Recebi</button>` : "",
      fiado && e.clientPhone ? `<button class="icon-btn sm hide-narrow" data-act="cobrar" aria-label="Cobrar no WhatsApp" type="button">${icon("phone", { size: 16 })}</button>` : "",
      editable ? `<button class="icon-btn sm hide-narrow" data-act="edit" aria-label="Editar" type="button">${icon("edit", { size: 16 })}</button>` : '<span class="slot hide-narrow" aria-hidden="true"></span>',
      `<button class="icon-btn sm danger hide-narrow" data-act="del" aria-label="${e.paymentId ? "Desfazer pagamento" : "Apagar"}" type="button">${icon("trash", { size: 16 })}</button>`,
      `<button class="icon-btn sm only-narrow" data-act="more" aria-label="Mais ações" type="button">${icon("dots", { size: 18 })}</button>`,
    ].join("");
    return `<div class="item ${fiado ? "pending" : ""}" data-id="${escapeHtml(e.id)}">
      <div class="ico" style="color:${color};background:${color}22;border-color:${color}40">${icon(ic, { size: 20 })}</div>
      <div class="main-txt"><b>${escapeHtml(e.description || t.label)}</b><span>${escapeHtml(sub.join(" · "))}</span></div>
      <div class="end ${fiado && actions ? "stack" : ""}">${amt}${btns ? `<div class="acts">${btns}</div>` : ""}</div></div>`;
  }

  // =====================================================================
  //  ABA: RESUMO
  // =====================================================================
  function resumoHtml() {
    const s = state.sum, b = state.bundle;
    const monthName = monthLabel(month, { withYear: false }).toLowerCase();
    const isCur = month === cur;
    const margem = s.margem != null ? formatPct(s.margem, 0) : "—";

    const hero = `<div class="card hero tilt o" style="--o:0"><div class="deco"><div class="coin-bg"></div></div><div class="z1">
      <div class="hero-label">${icon("coins", { size: 18 })} Lucro líquido · ${monthLabel(month)}</div>
      <div class="hero-value money ${s.liquido < 0 ? "neg" : ""}" id="co-hero" data-count="${s.liquido}">${formatBRL(s.liquido)}</div>
      <p class="muted small">${s.bruto > 0 ? (s.liquido >= 0 ? `De cada R$ 100 que entram, <b>R$ ${Math.max(Math.round(s.margem), 0)}</b> sobram depois dos custos.` : "Os custos passaram do que entrou neste mês.") : `Lance o primeiro serviço de ${monthName} para ver o resultado.`}</p>
      <div class="hero-meta"><div><b class="money">${formatBRL(s.bruto)}</b><span>Faturamento bruto</span></div><div><b class="money">${formatBRL(s.custo)}</b><span>Custo (material + despesas)</span></div><div><b>${margem}</b><span>Margem líquida</span></div></div></div></div>`;

    const nReceb = s.aReceberList.length;
    const stats = `<div class="stats-wrap o" style="--o:1"><div class="stats-grid">
      ${statCard({ icon: "wrench", label: "Serviços feitos", value: String(s.servicos), hint: s.servicos ? "recebidos no mês" : "nenhum ainda" })}
      ${statCard({ icon: "tag", tone: "info", label: "Ticket médio", value: formatBRL(s.ticket), hint: "por serviço" })}
      ${statCard({ icon: "trendUp", tone: "pos", label: "Lucro por serviço", value: formatBRL(s.lucroPorServico), hint: "depois do material" })}
      ${statCard({ icon: "clock", tone: nReceb ? "neg" : "gold", label: "A receber", value: formatBRL(s.aReceber), hint: nReceb ? `${nReceb} ${plural(nReceb, "cliente", "clientes")} devendo` : "ninguém devendo" })}
    </div></div>`;

    const ins = companyInsights({ summary: s, company, month }).slice(0, 4);
    const insights = ins.length ? `<div class="o stack" style="--o:2;gap:12px">${ins.map(insightCard).join("")}</div>` : "";

    const dre = `<div class="card o" style="--o:4"><div class="card-title"><h2>${icon("receipt", { size: 20 })} Como chegamos nesse resultado</h2></div><div class="dre">
      <div class="dre-row"><span class="lbl">${icon("arrowDown", { size: 16 })} Faturamento bruto</span><span class="v pos">${formatBRL(s.bruto)}</span></div>
      <div class="dre-row sub"><span class="lbl">Material dos serviços</span><span class="v">− ${formatBRL(s.materialEmbutido)}</span></div>
      <div class="dre-row sub"><span class="lbl">Despesas e custos</span><span class="v">− ${formatBRL(s.custoDespesas)}</span></div>
      <div class="dre-row total"><span class="lbl">Lucro líquido</span><span class="v ${s.liquido < 0 ? "neg" : "pos"}">${formatBRL(s.liquido)}</span></div>
      <div class="dre-row sub"><span class="lbl">Salários</span><span class="v">− ${formatBRL(s.salarios)}</span></div>
      <div class="dre-row sub"><span class="lbl">${company.hasPartners ? "Retiradas dos sócios" : "Retiradas do dono"}</span><span class="v">− ${formatBRL(s.retiradas)}</span></div>
      <div class="dre-row total"><span class="lbl">Saldo final do mês</span><span class="v ${s.saldoFinal < 0 ? "neg" : "pos"}">${formatBRL(s.saldoFinal)}</span></div></div>
      <details class="fold mt-3"><summary>O que significa cada linha?</summary><div class="small muted stack" style="gap:8px;padding-top:8px">
        <p><b>Bruto</b> é tudo que os clientes já pagaram. Serviço fiado só entra quando você toca em “Recebi”.</p>
        <p><b>Custo</b> é o material gasto nos serviços mais as despesas da empresa (aluguel, luz, impostos…).</p>
        <p><b>Líquido</b> é o que sobra do bruto depois de tirar o custo — o lucro de verdade.</p>
        <p><b>Saldo final</b> é o líquido depois de pagar salários e retiradas. É o que fica no caixa.</p></div></details></div>`;

    const perDay = Array.from({ length: daysInMonth(month) }, (_, i) => s.daily[`${month}-${pad2(i + 1)}`] || 0);
    const bestDay = Math.max(...perDay);
    const daily = `<div class="card o" style="--o:6"><div class="card-title"><h2>${icon("bars", { size: 20 })} Faturamento por dia</h2>${bestDay > 0 ? `<span class="badge gold">melhor dia ${formatBRL(bestDay)}</span>` : ""}</div>
      ${s.bruto > 0 ? `<div class="chart-wrap">${dayBars({ values: perDay, today: isCur ? dayOfMonth(today) - 1 : -1, width: 560, height: 90 })}</div><div class="between small faint mt-2"><span>dia 1</span><span>dia ${perDay.length}</span></div>` : emptyState({ icon: "bars", title: "Sem faturamento ainda", text: "Cada serviço recebido aparece aqui, dia a dia." })}</div>`;

    const maxL = Math.max(1, ...s.topServices.map((t) => Math.max(t.lucro, 0)));
    const top = s.topServices.length ? `<div class="card o" style="--o:8"><div class="card-title"><h2>${icon("flame", { size: 20 })} O que mais dá lucro</h2></div><div class="list">
      ${s.topServices.slice(0, 6).map((t) => `<div class="item"><div class="main-txt"><b>${escapeHtml(t.name)}</b><span>${t.count}× · bruto ${formatBRL(t.bruto)}${t.material ? ` · material ${formatBRL(t.material)}` : ""}</span><div class="progress mt-2" style="height:6px"><i data-w="${((Math.max(t.lucro, 0) / maxL) * 100).toFixed(1)}"></i></div></div><div class="end"><div class="amt pos money">${formatBRL(t.lucro)}</div></div></div>`).join("")}</div></div>` : "";

    // evolução (carrega só quando pedir: gasta leituras)
    let evoBody;
    if (evo && evo.key === `${company.id}|${month}`) {
      const groups = evo.months.map((m) => ({ label: cap(monthLabel(m.month, { short: true, withYear: false })), bars: [{ value: m.s.bruto, color: "#e8c585", name: "Bruto" }, { value: m.s.custo, color: "#e5707f", name: "Custo" }, { value: Math.max(m.s.liquido, 0), color: "#5ccb9a", name: "Líquido" }] }));
      evoBody = `<div class="chart-wrap">${bars({ groups, width: 560, height: 210, highlight: groups.length - 1 })}</div><div class="evo-legend"><span><i style="background:#e8c585"></i>Bruto</span><span><i style="background:#e5707f"></i>Custo</span><span><i style="background:#5ccb9a"></i>Líquido</span></div>`;
    } else evoBody = `<p class="muted small">Veja como o faturamento, o custo e o lucro evoluíram nos últimos 6 meses.</p><button class="btn btn-secondary mt-3" type="button" data-evo>${icon("bars", { size: 18 })} Mostrar evolução</button>`;
    const evoCard = `<div class="card o" style="--o:11"><div class="card-title"><h2>${icon("trendUp", { size: 20 })} Últimos 6 meses</h2></div>${evoBody}</div>`;

    // ---- coluna da direita ----
    let goal;
    if (s.goal > 0) {
      const left = Math.max(s.goal - s.bruto, 0), dl = daysInMonth(month) - dayOfMonth(today) + 1;
      const pace = left <= 0 ? "Meta batida! 🎉" : isCur && dl > 0 ? `Para chegar lá: <b>${formatBRL(left / dl)}</b> por dia nos ${dl} dias que faltam.` : `Faltam ${formatBRL(left)}.`;
      goal = `<div class="card o" style="--o:5"><div class="card-title"><h2>${icon("target", { size: 20 })} Meta de faturamento</h2><button class="icon-btn sm" data-co="edit" aria-label="Alterar meta" type="button">${icon("edit", { size: 16 })}</button></div>
        <div style="display:flex;gap:18px;align-items:center"><div class="chart-wrap" style="width:116px;flex:none">${ring({ value: s.goalPct, size: 116, thickness: 11, top: `${Math.round(s.goalPct)}%` })}</div><div class="small" style="min-width:0"><b class="money">${formatBRL(s.bruto)}</b> <span class="muted">de ${formatBRL(s.goal)}</span><p class="muted mt-2">${pace}</p></div></div></div>`;
    } else goal = `<div class="card o" style="--o:5"><div class="card-title"><h2>${icon("target", { size: 20 })} Meta de faturamento</h2></div><p class="muted small">Quanto você quer faturar por mês? Com uma meta eu mostro o ritmo certo por dia.</p><button class="btn btn-secondary mt-3" type="button" data-co="edit">Definir meta</button></div>`;

    const capital = Number(company.workingCapital) || 0, be = breakEven(s);
    const cap$ = `<div class="card o" style="--o:9"><div class="card-title"><h2>${icon("shield", { size: 20 })} Caixa e custos fixos</h2><button class="icon-btn sm" data-co="edit" aria-label="Alterar capital de giro" type="button">${icon("edit", { size: 16 })}</button></div>
      <div class="sim-grid" style="margin-top:0"><div class="sim-box"><span>Capital de giro</span><b class="money">${capital ? formatBRL(capital) : "—"}</b></div><div class="sim-box"><span>Custos fixos / mês</span><b class="money">${formatBRL(s.fixedMonthly)}</b></div></div>
      ${s.coverageMonths != null ? `<p class="small muted mt-3">O caixa cobre <b>${s.coverageMonths.toFixed(1).replace(".", ",")} ${s.coverageMonths === 1 ? "mês" : "meses"}</b> de custos fixos.</p>` : capital ? "" : '<p class="small muted mt-3">Informe o capital de giro para eu calcular quantos meses o caixa aguenta.</p>'}
      ${be ? `<div class="mt-3"><div class="between small"><span class="muted">Ponto de equilíbrio</span><b class="money">${formatBRL(be)}</b></div><div class="progress ${s.bruto >= be ? "pos" : ""} mt-2"><i data-w="${Math.min((s.bruto / be) * 100, 100).toFixed(1)}"></i></div><p class="small faint mt-2">${s.bruto >= be ? "Os custos fixos do mês já estão cobertos — o que entrar agora é lucro." : `Faltam ${formatBRL(be - s.bruto)} de faturamento para cobrir os custos fixos.`}</p></div>` : s.fixedMonthly === 0 ? '<p class="small faint mt-3">Cadastre os custos fixos (aluguel, luz, impostos…) para ver o ponto de equilíbrio.</p>' : ""}</div>`;

    const cats = s.costByCategory;
    const donutCard = `<div class="card o" style="--o:7"><div class="card-title"><h2>${icon("pie", { size: 20 })} Para onde vai o dinheiro</h2></div>
      ${cats.length ? `<div style="max-width:200px;margin:0 auto"><div class="chart-wrap">${donut({ data: cats.map((c) => ({ label: c.label, value: c.amount, color: c.color })), size: 200, thickness: 26, centerTop: formatCompact(s.custo), centerBottom: "de custo" })}</div></div>${legend(cats)}` : emptyState({ icon: "pie", title: "Sem custos neste mês", text: "O material dos serviços e as despesas aparecem aqui." })}</div>`;

    const pend = [...s.aReceberList].sort((x, y) => String(x.entryDate).localeCompare(String(y.entryDate)));
    const receber = pend.length ? `<div class="card o" style="--o:3"><div class="card-title"><h2>${icon("clock", { size: 20 })} Clientes devendo</h2><button class="card-link" style="background:none;border:0" type="button" data-go="receber">Ver todos (${pend.length})</button></div><div class="list">${pend.slice(0, 3).map((e) => coRow(e, { since: true })).join("")}</div></div>` : "";

    const recent = [...b.entries].filter((e) => !isFiado(e) || String(e.entryDate).slice(0, 7) === month).sort((x, y) => effDate(y).localeCompare(effDate(x)) || String(y.createdAt || "").localeCompare(String(x.createdAt || ""))).slice(0, 6);
    const recentCard = `<div class="card o" style="--o:10"><div class="card-title"><h2>${icon("list", { size: 20 })} Últimos lançamentos</h2><button class="card-link" style="background:none;border:0" type="button" data-go="extrato">Extrato</button></div>
      ${recent.length ? `<div class="list">${recent.map((e) => coRow(e, { dateLabel: true, actions: false })).join("")}</div>` : emptyState({ icon: "wrench", title: "Nada lançado ainda", text: "Anote seu primeiro serviço, custo ou retirada.", action: '<button class="btn btn-primary" type="button" data-new>Novo lançamento</button>' })}</div>`;

    return `<div class="dash"><div class="stack">${hero}${stats}${dre}${daily}${top}${evoCard}</div><div class="stack">${insights}${receber}${goal}${donutCard}${cap$}${recentCard}</div></div>`;
  }

  // =====================================================================
  //  ABA: EXTRATO
  // =====================================================================
  const KINDS = [["all", "Tudo"], ["receita", "Serviços"], ["despesa", "Custos"], ["pessoal", "Salários e retiradas"], ["fiado", "A receber"]];
  const matches = (e) => {
    if (f.kind === "receita" && e.type !== "receita") return false;
    if (f.kind === "despesa" && e.type !== "despesa") return false;
    if (f.kind === "pessoal" && e.type !== "salario" && e.type !== "retirada_socio") return false;
    if (f.kind === "fiado" && !isFiado(e)) return false;
    if (f.q) { const hay = normalizeText(`${e.description || ""} ${e.category || ""} ${e.client || ""} ${partnerName(e.partnerId)} ${e.amount}`); if (!hay.includes(normalizeText(f.q))) return false; }
    return true;
  };
  const monthEntries = () => state.bundle.entries.filter((e) => effDate(e).slice(0, 7) === month).sort((x, y) => effDate(y).localeCompare(effDate(x)) || String(y.createdAt || "").localeCompare(String(x.createdAt || "")));

  function extratoHtml() {
    const s = state.sum;
    const rows = monthEntries();
    const vis = rows.filter(matches);
    const filtered = f.q || f.kind !== "all";
    const saiu = roundMoney(s.custo + s.salarios + s.retiradas);
    const stats = `<div class="stats-wrap"><div class="stats-grid c3">
      ${statCard({ icon: "arrowDown", tone: "pos", label: "Entrou (bruto)", value: formatBRL(s.bruto), hint: `${s.servicos} ${plural(s.servicos, "serviço recebido", "serviços recebidos")}` })}
      ${statCard({ icon: "arrowUp", tone: "neg", label: "Saiu", value: formatBRL(saiu), hint: `material ${formatBRL(s.materialEmbutido)} · despesas ${formatBRL(s.custoDespesas)}${s.salarios + s.retiradas ? ` · pessoal ${formatBRL(s.salarios + s.retiradas)}` : ""}` })}
      ${statCard({ icon: "wallet", tone: s.saldoFinal >= 0 ? "info" : "neg", label: "Sobrou (saldo)", value: formatBRL(s.saldoFinal, { sign: true }), hint: s.saldoFinal >= 0 ? "caixa do mês" : "saiu mais do que entrou" })}
    </div></div>`;
    const counts = Object.fromEntries(KINDS.map(([k]) => [k, rows.filter((e) => { const keep = f.kind; f.kind = k; const r = matches({ ...e }); f.kind = keep; return r || k === "all"; }).length]));
    const controls = `<div class="card tight no-print" style="margin-top:18px"><div class="grid" style="gap:12px">
      <div class="search"><span class="ic">${icon("search", { size: 18 })}</span><input id="co-q" type="search" inputmode="search" placeholder="Buscar por serviço, cliente, categoria ou valor" value="${escapeHtml(f.q)}" autocomplete="off" /></div>
      <div class="between" style="flex-wrap:wrap"><div class="chips scroll" id="co-kind">${KINDS.map(([k, l]) => `<button type="button" class="chip ${f.kind === k ? "active" : ""}" data-kind="${k}">${l} <small style="opacity:.7">${counts[k]}</small></button>`).join("")}</div>
        <div class="row" style="gap:8px"><button class="btn btn-secondary btn-sm" type="button" id="co-csv">${icon("download", { size: 16 })} Planilha</button><button class="btn btn-secondary btn-sm" type="button" id="co-print">${icon("print", { size: 16 })} Imprimir</button></div></div></div></div>`;
    let body;
    if (!rows.length) body = `<div class="card" style="margin-top:18px">${emptyState({ icon: "list", title: `Nada lançado em ${monthLabel(month, { withYear: false }).toLowerCase()}`, text: "Serviços, custos, salários e retiradas desta empresa aparecem aqui, só dela.", action: '<button class="btn btn-primary" type="button" data-new>Novo lançamento</button>' })}</div>`;
    else if (!vis.length) body = `<div class="card" style="margin-top:18px">${emptyState({ icon: "search", title: "Nada encontrado", text: "Tente outra palavra ou limpe os filtros.", action: '<button class="btn btn-secondary" type="button" id="co-clear">Limpar filtros</button>' })}</div>`;
    else {
      const days = new Map();
      for (const e of vis.slice(0, shown)) { const d = effDate(e); if (!days.has(d)) days.set(d, []); days.get(d).push(e); }
      body = `<div class="card print-area" style="margin-top:18px"><div class="print-only"><h2>Extrato · ${escapeHtml(company.name)} · ${cap(monthLabel(month))}</h2></div>${filtered ? `<div class="between mb-3"><span class="muted small">${vis.length} ${plural(vis.length, "resultado", "resultados")} · soma ${formatBRL(sum(vis, signed), { sign: true })}</span><button class="btn btn-ghost btn-sm no-print" type="button" id="co-clear">Limpar</button></div>` : ""}
        ${[...days.entries()].map(([d, list_]) => { const tot = roundMoney(sum(list_, signed)); return `<div class="group-title"><span>${dayHeading(d, today)}</span><span class="${tot < 0 ? "" : "pos"}">${formatBRL(tot, { sign: true })}</span></div><div class="list">${list_.map((e) => coRow(e)).join("")}</div>`; }).join("")}
        ${vis.length > shown ? `<button class="btn btn-secondary btn-block mt-3 no-print" type="button" id="co-more">Mostrar mais ${Math.min(PAGE, vis.length - shown)} de ${vis.length - shown}</button>` : ""}</div>`;
    }
    return stats + controls + body;
  }

  // =====================================================================
  //  ABA: CUSTOS FIXOS
  // =====================================================================
  function custosHtml() {
    const { obs, bundle, sum: s } = state;
    const total = roundMoney(sum(obs, (o) => o.amount));
    const paid = roundMoney(sum(obs.filter((o) => o.paid), (o) => o.amount));
    const late = obs.filter((o) => o.overdue), todo = obs.filter((o) => !o.paid && !o.overdue), done = obs.filter((o) => o.paid);
    const paused = bundle.fixedCosts.filter((c) => c.active === false);
    const be = breakEven(s);
    const stats = `<div class="stats-wrap o" style="--o:0"><div class="stats-grid c3">
      ${statCard({ icon: "repeat", label: "Total do mês", value: formatBRL(total), hint: `${obs.length} ${plural(obs.length, "custo fixo", "custos fixos")}` })}
      ${statCard({ icon: "check", tone: "pos", label: "Já pago", value: formatBRL(paid), hint: `${done.length} de ${obs.length}` })}
      ${statCard({ icon: "clock", tone: late.length ? "neg" : "info", label: "A pagar", value: formatBRL(roundMoney(total - paid)), hint: late.length ? `<span class="neg">${late.length} em atraso</span>` : todo.length ? `${todo.length} a vencer` : "nada pendente" })}
    </div></div>`;
    const group = (title, items, tone = "") => items.length ? `<div class="group-title"><span ${tone ? `class="${tone}"` : ""}>${title}</span><span>${formatBRL(sum(items, (o) => o.amount))}</span></div><div class="list">${items.map((o) => obligationRow(o, { today, manage: true })).join("")}</div>` : "";
    const listCard = `<div class="card o" style="--o:1"><div class="card-title"><h2>${icon("calendar", { size: 20 })} Custos de ${monthLabel(month, { withYear: false }).toLowerCase()}</h2><button class="btn btn-secondary btn-sm" type="button" data-new-cost>${icon("plus", { size: 16, stroke: 2.4 })} Novo custo</button></div>
      ${obs.length ? `${group("Atrasados", late, "neg")}${group("A pagar", todo)}${group("Pagos", done)}`
        : bundle.fixedCosts.some((c) => c.active !== false) ? emptyState({ icon: "calendar", title: "Nenhum custo neste mês", text: "Os custos cadastrados só valem a partir do mês em que foram criados." })
          : emptyState({ icon: "repeat", title: "Cadastre os custos fixos da empresa", text: "Aluguel do ponto, energia, internet, contador, imposto… Toque em um modelo, ajuste o valor e pronto. Ao pagar, o custo vai sozinho para o extrato da empresa." })}
      ${!bundle.fixedCosts.length ? `<div class="pill-row mt-3" style="justify-content:center">${COST_TEMPLATES.map(([n, , , ic], i) => `<button class="tpl" type="button" data-tpl="${i}">${icon(ic, { size: 16 })}${n}</button>`).join("")}</div>` : ""}</div>`;
    const beCard = `<div class="card o" style="--o:2"><div class="card-title"><h2>${icon("scale", { size: 20 })} Ponto de equilíbrio</h2></div>
      ${be ? `<p class="muted small">É quanto a empresa precisa faturar no mês só para pagar os custos fixos.</p><div class="hero-value money" style="font-size:2rem;margin:10px 0">${formatBRL(be)}</div><div class="progress ${s.bruto >= be ? "pos" : ""}"><i data-w="${Math.min((s.bruto / be) * 100, 100).toFixed(1)}"></i></div><p class="small muted mt-3">${s.bruto >= be ? "Já passou do equilíbrio: daqui para a frente é lucro." : `Você faturou ${formatBRL(s.bruto)} (${Math.round((s.bruto / be) * 100)}%). Faltam ${formatBRL(be - s.bruto)}.`}</p>`
        : '<p class="muted small">Cadastre pelo menos um custo fixo para eu calcular quanto a empresa precisa faturar por mês.</p>'}</div>`;
    const pausedCard = paused.length ? `<div class="card o" style="--o:3"><div class="card-title"><h2>${icon("clock", { size: 20 })} Pausados</h2><span class="badge">${paused.length}</span></div><div class="list">
      ${paused.map((c) => `<div class="item" data-id="${escapeHtml(c.id)}"><div class="ico">${icon("building", { size: 20 })}</div><div class="main-txt"><b>${escapeHtml(c.description)}</b><span>${formatBRL(c.amount)}${c.dueDay ? ` · dia ${c.dueDay}` : ""}</span></div><div class="end"><button class="btn btn-ghost btn-sm" data-act="reactivate" type="button">Reativar</button><button class="icon-btn sm" data-act="edit" aria-label="Editar" type="button">${icon("edit", { size: 16 })}</button></div></div>`).join("")}</div></div>` : "";
    return `<div class="dash"><div class="stack">${stats}${listCard}</div><div class="stack">${beCard}${pausedCard}</div></div>`;
  }

  // =====================================================================
  //  ABA: A RECEBER (fiado)
  // =====================================================================
  function receberHtml() {
    const s = state.sum;
    const pend = [...s.aReceberList].sort((x, y) => String(x.entryDate).localeCompare(String(y.entryDate)));
    if (!pend.length) return `<div class="card">${emptyState({ icon: "check", title: "Ninguém devendo", text: "Quando um cliente levar o serviço e pagar depois, desligue “O cliente já pagou” no lançamento. Ele fica aqui até você tocar em “Recebi”." })}</div>`;
    const clients = new Set(pend.map((e) => normalizeText(e.client || "") || e.id));
    const oldest = Math.max(...pend.map((e) => Math.max(diffDays(today, String(e.entryDate).slice(0, 10)), 0)));
    const stats = `<div class="stats-wrap"><div class="stats-grid c3">
      ${statCard({ icon: "clock", tone: "neg", label: "Total a receber", value: formatBRL(s.aReceber), hint: "não entra no bruto até receber" })}
      ${statCard({ icon: "users", tone: "info", label: "Clientes", value: String(clients.size), hint: `${pend.length} ${plural(pend.length, "serviço", "serviços")}` })}
      ${statCard({ icon: "alarm", tone: oldest > 30 ? "neg" : "gold", label: "Mais antigo", value: `${oldest} ${plural(oldest, "dia", "dias")}`, hint: oldest > 30 ? "cobre esse cliente" : "dentro do normal" })}
    </div></div>`;
    return `${stats}<div class="card" style="margin-top:18px"><div class="card-title"><h2>${icon("clock", { size: 20 })} Quem está devendo</h2></div><div class="list">${pend.map((e) => coRow(e, { since: true })).join("")}</div>
      <p class="small faint mt-3">${icon("phone", { size: 14 })} Informe o WhatsApp do cliente ao lançar e use o botão do telefone para mandar a cobrança já escrita.</p></div>`;
  }

  // =====================================================================
  //  ABA: SÓCIOS
  // =====================================================================
  function sociosHtml() {
    const { bundle, sum: s } = state;
    const ps = bundle.partners;
    if (!ps.length) return `<div class="card">${emptyState({ icon: "users", title: "Cadastre os sócios", text: "Informe o nome e a porcentagem de cada um. No fim do mês eu mostro quanto do lucro é de cada sócio e quanto ele já retirou.", action: '<button class="btn btn-primary" type="button" data-new-partner>Adicionar sócio</button>' })}</div>`;
    const pctSum = roundMoney(sum(ps, (p) => p.percentage));
    const retiradas = s.lists.retiradas;
    const semSocio = roundMoney(sum(retiradas.filter((e) => !ps.some((p) => p.id === e.partnerId)), (e) => e.amount));
    const falta = roundMoney(s.distribuivel - s.retiradas);
    const stats = `<div class="stats-wrap"><div class="stats-grid c3">
      ${statCard({ icon: "coins", tone: "gold", label: "Lucro a dividir", value: formatBRL(Math.max(s.distribuivel, 0)), hint: "líquido − salários" })}
      ${statCard({ icon: "wallet", tone: "info", label: "Já retirado", value: formatBRL(s.retiradas), hint: `${retiradas.length} ${plural(retiradas.length, "retirada", "retiradas")}` })}
      ${statCard({ icon: "piggy", tone: falta < 0 ? "neg" : "pos", label: falta < 0 ? "Retirado a mais" : "Falta retirar", value: formatBRL(Math.abs(falta)), hint: falta < 0 ? "mais do que o lucro" : "ainda no caixa" })}
    </div></div>`;
    const split = s.split;
    const cards = ps.map((p, i) => {
      const parte = split[i]?.amount || 0;
      const retirou = roundMoney(sum(retiradas.filter((e) => e.partnerId === p.id), (e) => e.amount));
      const pct = parte > 0 ? Math.min((retirou / parte) * 100, 100) : retirou > 0 ? 100 : 0;
      return `<div class="part-card" data-id="${escapeHtml(p.id)}"><div class="between"><div style="min-width:0"><b class="ellipsis" style="display:block">${escapeHtml(p.name)}</b><span class="small faint">participação</span></div><div class="row nowrap" style="gap:8px"><span class="part-pct">${formatPct(p.percentage, 0)}</span><button class="icon-btn sm" data-act="edit" aria-label="Editar sócio" type="button">${icon("edit", { size: 16 })}</button></div></div>
        <div class="sim-grid" style="margin:0;gap:10px"><div class="sim-box"><span>Parte do lucro</span><b class="money">${formatBRL(parte)}</b></div><div class="sim-box"><span>Já retirou</span><b class="money">${formatBRL(retirou)}</b></div></div>
        <div class="progress ${retirou > parte && parte > 0 ? "neg" : ""}"><i data-w="${pct.toFixed(1)}"></i></div>
        <div class="between"><span class="small muted">${retirou > parte ? `Retirou ${formatBRL(retirou - parte)} a mais` : `Falta retirar ${formatBRL(parte - retirou)}`}</span><button class="btn btn-secondary btn-sm" type="button" data-withdraw="${escapeHtml(p.id)}">${icon("plus", { size: 14, stroke: 2.4 })} Retirada</button></div></div>`;
    }).join("");
    const warn = pctSum !== 100 ? `<div class="sec-note warn" style="margin-bottom:14px">${icon("warning", { size: 18 })}<span>As porcentagens somam <b>${formatPct(pctSum, 1)}</b>. ${pctSum < 100 ? `Faltam ${formatPct(100 - pctSum, 1)} para fechar 100% — parte do lucro está sem dono.` : "Passou de 100%: ajuste para a divisão fechar certo."}</span></div>` : "";
    return `${stats}<div class="card" style="margin-top:18px"><div class="card-title"><h2>${icon("users", { size: 20 })} Divisão do lucro · ${monthLabel(month, { withYear: false })}</h2><button class="btn btn-secondary btn-sm" type="button" data-new-partner>${icon("plus", { size: 16, stroke: 2.4 })} Sócio</button></div>${warn}${cards}
      ${semSocio > 0 ? `<p class="small muted mt-3">${formatBRL(semSocio)} em retiradas sem sócio indicado.</p>` : ""}
      <p class="small faint mt-3">A parte de cada sócio = (lucro líquido − salários) × porcentagem. Lucro negativo não é dividido.</p></div>`;
  }

  // =====================================================================
  //  pintar a página
  // =====================================================================
  function paint() {
    const s = state.sum;
    $("#c-eyebrow").textContent = company.hasPartners ? "Empresa · com sócios" : "Empresa";
    $("#c-name").textContent = company.name;
    document.title = `${company.name} — Gestão PRO`;
    const mn = monthLabel(month, { withYear: false });
    $("#c-sub").textContent = s.bruto || s.custo ? `${cap(mn)}: faturou ${formatBRL(s.bruto)} e ficou com ${formatBRL(s.liquido)} de lucro líquido.` : `Nada lançado em ${mn.toLowerCase()} ainda.`;
    if (tab === "socios" && !company.hasPartners) tab = "resumo";
    const nPend = s.aReceberList.length;
    const bar = `<div class="chips scroll tab-bar no-print" role="tablist">${TABS.filter((t) => t.id !== "socios" || company.hasPartners).map((t) => `<button class="chip ${tab === t.id ? "active" : ""}" role="tab" aria-selected="${tab === t.id}" type="button" data-tab="${t.id}">${icon(t.icon, { size: 16 })} ${t.label}${t.id === "receber" && nPend ? ` <em>${nPend}</em>` : ""}</button>`).join("")}</div>`;
    const body = tab === "extrato" ? extratoHtml() : tab === "custos" ? custosHtml() : tab === "receber" ? receberHtml() : tab === "socios" ? sociosHtml() : resumoHtml();
    view.innerHTML = bar + body;
    afterPaint();
  }

  function afterPaint() {
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
    animateIn(view);
    const hero = $("#co-hero");
    if (hero) {
      const k = `${company.id}|${month}`;
      if (heroKey !== k) { heroKey = k; hero.dataset.v = "0"; countUp(hero, Number(hero.dataset.count), { duration: 900 }); }
    }
    const q = $("#co-q");
    q?.addEventListener("input", debounce(() => { f.q = q.value.trim(); shown = PAGE; const pos = q.selectionStart; paint(); const nq = $("#co-q"); nq?.focus(); nq?.setSelectionRange(pos, pos); }, 220));
  }

  // ----- cliques gerais -----
  view.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-tab]");
    if (t) { tab = t.dataset.tab; history.replaceState(null, "", `#${tab}`); shown = PAGE; paint(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const g = e.target.closest("[data-go]");
    if (g) { tab = g.dataset.go; history.replaceState(null, "", `#${tab}`); paint(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    if (e.target.closest("[data-new]")) return entryForm();
    if (e.target.closest("[data-new-cost]")) return costForm();
    if (e.target.closest("[data-new-partner]")) return partnerForm();
    if (e.target.closest('[data-co="edit"]')) return companyForm();
    const wd = e.target.closest("[data-withdraw]");
    if (wd) return entryForm(null, { type: "retirada_socio", partnerId: wd.dataset.withdraw });
    const tp = e.target.closest("[data-tpl]");
    if (tp) { const [n, c, d] = COST_TEMPLATES[Number(tp.dataset.tpl)]; return costForm(null, { name: n, category: c, dueDay: d }); }
    const k = e.target.closest("[data-kind]");
    if (k) { f.kind = k.dataset.kind; shown = PAGE; return paint(); }
    if (e.target.closest("#co-clear")) { f.q = ""; f.kind = "all"; return paint(); }
    if (e.target.closest("#co-more")) { shown += PAGE; return paint(); }
    if (e.target.closest("#co-csv")) return exportCsv();
    if (e.target.closest("#co-print")) return window.print();
    if (e.target.closest("[data-evo]")) {
      const btn = e.target.closest("[data-evo]"); btn.disabled = true; btn.textContent = "Carregando…";
      try {
        const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5));
        const entries = await loadCompanyRange(uid, company.id, months[0], month);
        evo = { key: `${company.id}|${month}`, months: months.map((m) => ({ month: m, s: summarizeCompany({ entries, month: m, partners: state.bundle.partners, fixedCosts: state.bundle.fixedCosts, company }) })) };
        paint();
      } catch (err) { console.error(err); toastErr(friendlyError(err)); btn.disabled = false; btn.textContent = "Mostrar evolução"; }
    }
  });
  bindRowActions(view, {
    recebi: (id) => { const en = entryById(id); if (en) receiveDialog(en); },
    cobrar: (id) => { const en = entryById(id); if (en) cobrar(en); },
    edit: (id) => {
      const en = entryById(id); if (en) return entryForm(en);
      const o = obById(id); const item = o ? o.source : state?.bundle.fixedCosts.find((c) => c.id === id) || state?.bundle.partners.find((p) => p.id === id);
      if (!item) return;
      if (state.bundle.partners.some((p) => p.id === id)) partnerForm(item); else costForm(item);
    },
    del: async (id) => {
      const en = entryById(id); if (!en) return;
      if (en.paymentId) {
        const ok = await confirmDialog({ title: "Desfazer este pagamento?", text: "Esse lançamento nasceu de um “Paguei” em Custos fixos. Apagá-lo desfaz o pagamento e o custo volta a ficar em aberto.", confirmLabel: "Desfazer pagamento", danger: false, iconName: "undo" });
        if (!ok) return;
      }
      deleteCompanyEntryWithUndo(uid, company.id, en, { onDone: () => { evo = null; render(); } });
    },
    pay: (id) => { const o = obById(id); if (o) payDialog(uid, o, { today, onDone: () => { evo = null; render(); } }); },
    unpay: (id) => { const o = obById(id); if (o) unpayFlow(uid, o, { onDone: () => { evo = null; render(); } }); },
    reactivate: async (id) => { await patch(uid, ["companies", company.id, "fixedCosts"], id, { active: true }, "companyCosts"); toastOk("Custo reativado"); },
  });

  // =====================================================================
  //  janelas
  // =====================================================================
  function entryForm(item = null, preset = {}) {
    const editing = !!item;
    const b = state.bundle, partners = b.partners;
    const uniq = (k) => [...new Set(b.entries.map((e) => e[k]).filter(Boolean))].slice(0, 80);
    const t0 = item?.type || preset.type || "receita";
    const values = editing ? {
      type: item.type, description: item.description, amount: item.amount, date: String(item.entryDate).slice(0, 10), materialCost: item.materialCost || null,
      catR: COMPANY_SERVICE_CATEGORIES.includes(item.category) ? item.category : "Outro", catC: COMPANY_COST_CATEGORIES.includes(item.category) ? item.category : "Outro",
      client: item.client || "", paid: item.paid !== false, phone: item.clientPhone || "", partnerId: item.partnerId || "",
    } : { type: t0, date: today, paid: true, catR: "Serviço", catC: "Outro", partnerId: preset.partnerId || "", personal: true };
    const isR = (v) => v.type === "receita";
    const api = formSheet({
      title: editing ? "Editar lançamento" : "Novo lançamento", values, wide: true,
      fields: [
        { key: "type", label: "", type: "seg", options: Object.entries(TYPES).map(([k, t]) => [k, t.short]), when: () => !editing },
        { key: "description", label: "Descrição", type: "text", required: true, full: true, maxlength: 80, placeholder: "Ex.: Troca de tela iPhone 11", list: uniq("description") },
        { key: "amount", label: "Valor", type: "money", required: true, hint: "Para serviço: quanto o cliente paga." },
        { key: "date", label: "Data", type: "date", required: true },
        { key: "materialCost", label: "Custo do material neste serviço", type: "money", optional: true, when: isR, hint: "Peça, tela, bateria… quanto você gastou para fazer o serviço." },
        { key: "profit", type: "note", when: isR, html: `<div class="sec-note" id="pf-box">${icon("coins", { size: 18 })}<span id="pf-txt">Preencha o valor para ver o lucro do serviço.</span></div>` },
        { key: "catR", label: "Tipo", type: "chips", options: COMPANY_SERVICE_CATEGORIES, when: isR },
        { key: "client", label: "Cliente", type: "text", optional: true, when: isR, maxlength: 60, list: uniq("client"), full: true },
        { key: "paid", label: "O cliente já pagou", type: "switch", when: isR, hint: "Desligue se ficou fiado: o valor só entra no bruto quando você tocar em “Recebi”." },
        { key: "phone", label: "WhatsApp do cliente", type: "text", optional: true, when: (v) => isR(v) && !v.paid, placeholder: "(85) 98888-7777", maxlength: 20, pattern: /^[\d\s()+-]{8,20}$/, patternMsg: "Confira o telefone (só números, com DDD).", hint: "Para eu montar a mensagem de cobrança.", full: true },
        { key: "catC", label: "Categoria do custo", type: "chips", options: COMPANY_COST_CATEGORIES, when: (v) => v.type === "despesa" },
        { key: "matWarn", type: "note", when: (v) => v.type === "despesa" && (v.catC === "Material / Peças" || v.catC === "Fornecedor"), html: `<div class="sec-note warn">${icon("info", { size: 18 })}<span>Se você já informa o <b>custo do material em cada serviço</b>, não lance a compra das peças aqui — senão o custo conta duas vezes. Use esta categoria só para material que não está ligado a um serviço.</span></div>` },
        ...(partners.length && company.hasPartners ? [{ key: "partnerId", label: "Quem retirou", type: "select", options: [...partners.map((p) => [p.id, p.name]), ["", "Não informar"]], when: (v) => v.type === "retirada_socio" }] : []),
        ...(!editing ? [{ key: "personal", label: "Entra na minha renda pessoal", type: "switch", when: (v) => v.type === "salario" || v.type === "retirada_socio", hint: "Soma no seu extrato pessoal e no orçamento do dia." }] : []),
      ],
      submitLabel: editing ? "Salvar alterações" : "Lançar",
      onSubmit: async (v) => {
        const type = editing ? item.type : v.type;
        const category = type === "receita" ? v.catR : type === "despesa" ? v.catC : type === "salario" ? "Salário" : "Retirada";
        if (type === "receita" && (v.materialCost || 0) > 0 && v.materialCost > v.amount * 5) throw userErr("O custo do material está muito maior que o valor cobrado. Confira os valores.");
        const phone = String(v.phone || "").replace(/\D/g, "");
        if (editing) {
          const ch = { description: v.description, category, amount: v.amount, entryDate: v.date };
          if (type === "receita") {
            ch.materialCost = v.materialCost || 0; ch.client = v.client || null;
            if (!v.paid) { ch.paid = false; ch.paidAt = null; ch.clientPhone = phone || null; }
            else { ch.clientPhone = null; if (item.paid === false) { ch.paid = true; ch.paidAt = today; } }
          }
          if (type === "retirada_socio") ch.partnerId = v.partnerId || null;
          await updateCompanyEntry(uid, company.id, item, ch);
          toastOk("Lançamento atualizado");
        } else {
          await addCompanyEntry(uid, company, { type, description: v.description, amount: v.amount, category, date: v.date, materialCost: v.materialCost || 0, client: v.client, paid: v.paid, clientPhone: phone, partnerId: v.partnerId, personal: !!v.personal });
          toastOk(type === "receita" ? (v.paid ? `Serviço de ${formatBRL(v.amount)} lançado` : `Fiado de ${formatBRL(v.amount)} anotado em “A receber”`) : `${TYPES[type].short} de ${formatBRL(v.amount)} lançado`);
        }
        evo = null;
      },
      onDelete: editing ? async () => {
        deleteCompanyEntryWithUndo(uid, company.id, item, { onDone: () => { evo = null; render(); } });
      } : null,
    });
    // lucro do serviço ao vivo
    const upd = () => {
      const v = api.values(); const txt = api.el.querySelector("#pf-txt"); if (!txt) return;
      const a = Number(v.amount) || 0, m = Number(v.materialCost) || 0;
      txt.innerHTML = a > 0 ? (a - m >= 0 ? `Lucro deste serviço: <b>${formatBRL(a - m)}</b>${m > 0 ? ` (${Math.round(((a - m) / a) * 100)}% do valor)` : ""}` : `<b class="neg">Prejuízo de ${formatBRL(m - a)}</b> neste serviço — o material custou mais do que você cobrou.`) : "Preencha o valor para ver o lucro do serviço.";
    };
    api.el.addEventListener("input", upd); api.el.addEventListener("change", upd); upd();
  }

  function receiveDialog(en) {
    formSheet({
      title: "Recebi do cliente", intro: `${escapeHtml(en.client || "Cliente")} · ${escapeHtml(en.description || "")}`, values: { amount: en.amount, date: today },
      fields: [
        { key: "amount", label: "Valor recebido", type: "money", required: true, hint: "Se o cliente pagou outro valor (desconto, por exemplo), corrija aqui." },
        { key: "date", label: "Data do recebimento", type: "date", required: true, max: today },
      ],
      submitLabel: "Confirmar recebimento",
      onSubmit: async (v) => {
        await receiveEntry(uid, company.id, en, { date: v.date, amount: v.amount });
        evo = null;
        toastOk(`Recebido ${formatBRL(v.amount)}${en.client ? ` de ${en.client}` : ""}`, { action: { label: "Desfazer", onClick: async () => { try { await updateCompanyEntry(uid, company.id, en, { paid: false, paidAt: null, amount: en.amount }); render(); } catch (err) { toastErr(friendlyError(err)); } } } });
      },
    });
  }

  function cobrar(en) {
    let digits = String(en.clientPhone || "").replace(/\D/g, "");
    if (!digits) return toastErr("Esse lançamento não tem WhatsApp. Edite e informe o telefone do cliente.");
    if (digits.length <= 11) digits = `55${digits}`;
    const who = en.client ? `, ${firstName(en.client)}` : "";
    const msg = `Olá${who}! Tudo bem? Aqui é da ${company.name}. Passando para lembrar do pagamento de ${formatBRL(en.amount).replace(/\s/g, " ")} referente a “${en.description}”. Qualquer dúvida é só me chamar!`;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  }

  function costForm(item = null, preset = null) {
    formSheet({
      title: item ? "Editar custo fixo" : "Novo custo fixo",
      values: item ? { name: item.description, amount: item.amount, dueDay: item.dueDay ?? null, category: item.category || "Outro", active: item.active !== false }
        : { category: "Outro", active: true, ...(preset ? { name: preset.name, category: preset.category, dueDay: preset.dueDay } : {}) },
      fields: [
        { key: "name", label: "Nome do custo", type: "text", required: true, full: true, maxlength: 60, placeholder: "Ex.: Aluguel do ponto" },
        { key: "amount", label: "Valor mensal", type: "money", required: true, hint: "Varia todo mês? Coloque uma média — ao pagar você corrige." },
        { ...DAY_FIELD("dueDay", "Vence todo dia", true), hint: "Sem dia certo? Deixe em branco." },
        { key: "category", label: "Categoria", type: "chips", options: COMPANY_COST_CATEGORIES },
        ...(item ? [{ key: "active", label: "Custo ativo (aparece todo mês)", type: "switch", hint: "Desative para pausar sem apagar o histórico." }] : []),
      ],
      submitLabel: item ? "Salvar alterações" : "Adicionar custo",
      onSubmit: async (v) => {
        const data = { description: v.name, amount: v.amount, dueDay: v.dueDay || null, category: v.category, active: item ? v.active : true };
        if (item) { await patch(uid, ["companies", company.id, "fixedCosts"], item.id, data, "companyCosts"); toastOk("Alterações salvas"); }
        else { await create(uid, ["companies", company.id, "fixedCosts"], data, "companyCosts"); toastOk(`“${v.name}” adicionado aos custos fixos`); }
      },
      onDelete: item ? async () => {
        if (!(await confirmDelete(`“${item.description}”`, "Os pagamentos já feitos continuam no extrato da empresa. Para só pausar, desligue “Custo ativo”."))) return false;
        await deleteWithUndo(uid, ["companies", company.id, "fixedCosts"], item, { label: "Custo fixo apagado", onDone: render });
      } : null,
    });
  }

  function partnerForm(item = null) {
    const ps = state.bundle.partners;
    formSheet({
      title: item ? "Editar sócio" : "Novo sócio", values: item ? { name: item.name, pct: item.percentage } : { pct: Math.max(100 - roundMoney(sum(ps, (p) => p.percentage)), 0) || null },
      fields: [
        { key: "name", label: "Nome do sócio", type: "text", required: true, full: true, maxlength: 50 },
        { key: "pct", label: "Participação", type: "rate", required: true, max: 100, hint: "Quanto do lucro é dele. Use 50 para metade." },
      ],
      submitLabel: item ? "Salvar" : "Adicionar sócio",
      onSubmit: async (v) => {
        const others = roundMoney(sum(ps.filter((p) => !item || p.id !== item.id), (p) => p.percentage));
        if (others + v.pct > 100.001) throw userErr(`Os outros sócios já têm ${formatPct(others, 1)}. Esse sócio pode ter no máximo ${formatPct(100 - others, 1)}.`);
        const data = { name: v.name, percentage: v.pct };
        if (item) await patch(uid, ["companies", company.id, "partners"], item.id, data, "companyPartners");
        else await create(uid, ["companies", company.id, "partners"], data, "companyPartners");
        toastOk(item ? "Sócio atualizado" : `${v.name} adicionado como sócio`);
      },
      onDelete: item ? async () => {
        if (!(await confirmDelete(`o sócio “${item.name}”`, "As retiradas já lançadas continuam no extrato, mas ficam sem sócio indicado."))) return false;
        await deleteWithUndo(uid, ["companies", company.id, "partners"], item, { label: "Sócio removido", onDone: render });
      } : null,
    });
  }

  function companyForm() {
    formSheet({
      title: "Dados da empresa", values: { name: company.name, capital: company.workingCapital || null, goal: company.revenueGoal || null, partners: !!company.hasPartners },
      fields: [
        { key: "name", label: "Nome da empresa", type: "text", required: true, full: true, maxlength: 50 },
        { key: "capital", label: "Capital de giro", type: "money", optional: true, hint: "Dinheiro que a empresa tem em caixa." },
        { key: "goal", label: "Meta de faturamento do mês", type: "money", optional: true, hint: "Quanto quer faturar (bruto)." },
        { key: "partners", label: "Esta empresa tem sócios", type: "switch", hint: "Liga a aba “Sócios”. Sem sócios? Deixe desligado — o app funciona igual." },
      ],
      submitLabel: "Salvar",
      onSubmit: async (v) => {
        await patch(uid, "companies", company.id, { name: v.name, workingCapital: v.capital || 0, revenueGoal: v.goal || 0, hasPartners: !!v.partners }, "companies");
        if (!v.partners && tab === "socios") tab = "resumo";
        toastOk("Dados da empresa salvos");
      },
      onDelete: async () => {
        if (!(await confirmDelete(`a empresa “${company.name}”`, "Todos os lançamentos, custos fixos, sócios e pagamentos dela serão apagados de vez. Se quiser guardar uma cópia, baixe o backup em Configurações antes."))) return false;
        await deleteCompanyAll(uid, company);
        toastOk("Empresa apagada");
        setTimeout(() => { location.href = "empresas.html"; }, 400);
      },
      deleteLabel: "Apagar empresa",
    });
  }

  function exportCsv() {
    const rows = monthEntries().filter(matches);
    if (!rows.length) return toastErr("Não há lançamentos para exportar neste filtro.");
    const cols = [
      { label: "Data", get: (e) => formatDateBR(effDate(e)) }, { label: "Tipo", get: (e) => TYPES[e.type]?.short || e.type },
      { label: "Categoria", get: (e) => e.category || "" }, { label: "Descrição", get: (e) => e.description || "" }, { label: "Cliente", get: (e) => e.client || "" },
      { label: "Sócio", get: (e) => partnerName(e.partnerId) }, { label: "Material", get: (e) => (e.type === "receita" ? Number(e.materialCost) || 0 : "") },
      { label: "Situação", get: (e) => (isFiado(e) ? "A receber" : e.type === "receita" ? "Recebido" : "Pago") },
      { label: "Valor", get: (e) => (isFiado(e) ? 0 : signed(e)) },
    ];
    downloadFile(`extrato-${company.slug}-${month}.csv`, toCSV(rows, cols), "text/csv;charset=utf-8");
    toastOk("Planilha baixada. Abre direto no Excel ou Google Planilhas.");
  }

  await render();
  if (new URLSearchParams(location.search).get("novo")) entryForm();
  onChanged(debounce(() => render(), 250));
});
