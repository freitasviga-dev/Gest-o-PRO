// =====================================================================
//  relatorios.js — para onde o dinheiro foi, mês a mês e ano a ano.
//  Compara com o mês anterior, mostra o dia da semana em que você mais
//  gasta, o resultado de cada empresa e deixa imprimir / salvar em PDF.
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { donut, bars } from "./charts.js";
import { getProfile, ensureTracking, list, listRange, loadCompanyBundle, loadCompanyRange, onChanged } from "./data.js";
import { categoryBreakdown, isVariable, summarizeCompany } from "./finance.js";
import { statCard, emptyState, legend, entryRow, entryMeta, mountMonthNav } from "./views.js";
import { animateIn, SKELETON, toast } from "./ui.js";
import {
  addMonths, cap, dayOfMonth, daysInMonth, debounce, downloadFile, escapeHtml, formatBRL, formatCompact, formatDateBR, monthEnd, monthKey,
  monthLabel, monthStart, plural, roundMoney, sum, toCSV, WEEKDAYS_SHORT, weekdayOf,
} from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);
const WD_PLURAL = ["domingos", "segundas-feiras", "terças-feiras", "quartas-feiras", "quintas-feiras", "sextas-feiras", "sábados"];
const brl0 = (v) => formatBRL(v).replace(/,\d{2}$/, ""); // sem centavos (tabelas)
const C_IN = "#5ccb9a", C_OUT = "#e8c585";

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today), curYear = Number(cur.slice(0, 4));
  let mode = "mes", month = cur, year = curYear;
  let profile = null, tracking = "", busy = false, again = false;
  let state = null;
  const cache = new Map();

  // ---------- cabeçalho ----------
  const head = $("#head-actions");
  head.innerHTML = `<div class="seg" id="rel-mode" role="tablist" aria-label="Período"><button type="button" data-mode="mes" class="active" role="tab">Mês</button><button type="button" data-mode="ano" role="tab">Ano</button></div>
    <div class="nav-host" id="nav-host"></div>
    <button class="btn btn-secondary" type="button" id="btn-csv" aria-label="Baixar planilha">${icon("download", { size: 18 })}<span class="hide-sm"> Planilha</span></button>
    <button class="btn btn-secondary no-print hide-sm" type="button" id="btn-print" aria-label="Imprimir ou salvar em PDF">${icon("print", { size: 18 })}</button>`;

  function paintYearNav() {
    const host = $("#nav-host");
    host.innerHTML = `<div class="month-nav"><button class="icon-btn" type="button" data-yn="-1" aria-label="Ano anterior" ${year <= curYear - 5 ? "disabled" : ""}>${icon("chevronLeft", { size: 20 })}</button><b>${year}</b><button class="icon-btn" type="button" data-yn="1" aria-label="Próximo ano" ${year >= curYear ? "disabled" : ""}>${icon("chevronRight", { size: 20 })}</button></div>`;
  }
  function mountNav() {
    const host = $("#nav-host");
    host.innerHTML = "";
    if (mode === "mes") mountMonthNav(host, { value: month, max: cur, min: addMonths(cur, -36), onChange: (m) => { month = m; render(); } });
    else paintYearNav();
  }
  $("#nav-host").addEventListener("click", (e) => {
    const b = e.target.closest("[data-yn]");
    if (!b || b.disabled) return;
    year = Math.min(Math.max(year + Number(b.dataset.yn), curYear - 5), curYear);
    paintYearNav();
    render();
  });
  $("#rel-mode").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b || b.dataset.mode === mode) return;
    mode = b.dataset.mode;
    $("#rel-mode").querySelectorAll("button").forEach((x) => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-selected", String(on)); });
    mountNav();
    render();
  });
  mountNav();
  view.innerHTML = SKELETON(4, 110);

  // ---------- dados ----------
  /** Lê gastos e rendas de [from..to] (meses) uma vez só e guarda — trocar de aba não lê de novo. */
  function getRange(from, to) {
    const k = `${from}|${to}`;
    if (!cache.has(k)) {
      cache.set(k, Promise.all([
        listRange(uid, "expenses", "spentAt", monthStart(from), monthEnd(to)),
        listRange(uid, "incomes", "receivedAt", monthStart(from), monthEnd(to)),
      ]).then(([expenses, incomes]) => ({ expenses, incomes })).catch((e) => { cache.delete(k); throw e; }));
    }
    return cache.get(k);
  }
  const fixedIncome = () => Number(profile?.monthlyIncome) || 0;
  const trackMonth = () => monthKey(tracking || today);
  /** Entradas, saídas e saldo de um mês. Meses antes do início do uso (e sem lançamentos) não contam a renda fixa. */
  function agg(key, data) {
    const ex = data.expenses.filter((e) => String(e.spentAt).startsWith(key));
    const inc = data.incomes.filter((i) => String(i.receivedAt).startsWith(key));
    const active = key <= cur && (key >= trackMonth() || ex.length > 0 || inc.length > 0);
    const out = roundMoney(sum(ex, (e) => e.amount));
    const extras = roundMoney(sum(inc, (i) => i.amount));
    const inTotal = roundMoney((active ? fixedIncome() : 0) + extras);
    return { key, ex, inc, active, out, extras, inTotal, saldo: roundMoney(inTotal - out) };
  }
  const entriesOfYear = (entries, y) => entries.filter((e) => {
    if (e.type === "receita") return e.paid === false || String(e.paidAt || e.entryDate).startsWith(String(y));
    return String(e.entryDate).startsWith(String(y));
  });

  async function load() {
    profile = profile || (await getProfile(uid));
    tracking = tracking || (await ensureTracking(uid, profile, today));
    const [from, to] = mode === "mes" ? [addMonths(month, -5), month] : [`${year}-01`, `${year}-12`];
    const [data, companies] = await Promise.all([getRange(from, to), list(uid, "companies")]);
    const months = mode === "mes" ? [-5, -4, -3, -2, -1, 0].map((i) => addMonths(month, i)) : Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
    const series = months.map((k) => agg(k, data));
    const act = series.filter((m) => m.active);
    const T = mode === "mes" ? series[5] : {
      key: String(year), active: act.length > 0, ex: act.flatMap((m) => m.ex), inc: act.flatMap((m) => m.inc),
      out: roundMoney(sum(act, (m) => m.out)), extras: roundMoney(sum(act, (m) => m.extras)), inTotal: roundMoney(sum(act, (m) => m.inTotal)),
      saldo: roundMoney(sum(act, (m) => m.saldo)), months: act.length,
    };
    const P = mode === "mes" ? series[4] : null;
    const cos = await Promise.all(companies.map(async (c) => {
      if (mode === "mes") {
        const b = await loadCompanyBundle(uid, c, month);
        return { company: c, sum: summarizeCompany({ entries: b.entries, month, partners: b.partners, fixedCosts: b.fixedCosts, company: c }) };
      }
      const [all, partners, fixedCosts] = await Promise.all([loadCompanyRange(uid, c.id, `${year}-01`, `${year}-12`), list(uid, ["companies", c.id, "partners"]), list(uid, ["companies", c.id, "fixedCosts"])]);
      return { company: c, sum: summarizeCompany({ entries: entriesOfYear(all, year), month: null, partners, fixedCosts, company: c }) };
    }));
    return { series, T, P, cos };
  }

  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(); }
    catch (e) { console.error(e); if (!state) throw e; toast("Não consegui atualizar o relatório. Confira a internet e tente de novo."); }
    finally { busy = false; if (again) { again = false; render(); } }
  }

  // ---------- peças ----------
  const delta = (now, before, goodWhen) => {
    if (!(before > 0)) return "";
    const pct = ((now - before) / before) * 100;
    if (Math.abs(pct) < 1) return `<span class="muted">igual ao mês anterior</span>`;
    const up = pct > 0;
    const good = goodWhen === "up" ? up : !up;
    return `<span class="${good ? "pos" : "neg"}">${up ? "↑" : "↓"} ${Math.abs(Math.round(pct))}%</span> <span class="muted">vs. mês anterior</span>`;
  };
  const topN = (cats, n) => {
    if (cats.length <= n) return cats;
    const head = cats.slice(0, n - 1), rest = cats.slice(n - 1);
    const amount = roundMoney(sum(rest, (c) => c.amount));
    const total = sum(cats, (c) => c.amount);
    return [...head, { label: "Outras categorias", color: "#a39b8c", amount, pct: total > 0 ? (amount / total) * 100 : 0, icon: "tag" }];
  };
  const periodName = () => (mode === "mes" ? monthLabel(month, { withYear: false }).toLowerCase() : String(year));

  function summaryBullets({ T, P, series, cats, varEx, wd }) {
    const out = [];
    const name = periodName();
    const pct = T.inTotal > 0 ? (T.saldo / T.inTotal) * 100 : null;
    if (T.saldo >= 0) out.push({ ic: "trendUp", tone: "pos", html: `${mode === "mes" ? `Em <b>${name}</b>` : `Em <b>${name}</b>`} entraram <b class="money">${formatBRL(T.inTotal)}</b> e saíram <b class="money">${formatBRL(T.out)}</b>: <b class="pos money">sobraram ${formatBRL(T.saldo)}</b>${pct != null ? ` (${Math.round(pct)}% da renda)` : ""}.` });
    else out.push({ ic: "trendDown", tone: "neg", html: `Em <b>${name}</b> entraram <b class="money">${formatBRL(T.inTotal)}</b> e saíram <b class="money">${formatBRL(T.out)}</b>: <b class="neg money">faltaram ${formatBRL(-T.saldo)}</b>. Veja nas categorias onde dá para cortar.` });
    if (mode === "mes" && month === cur) out.push({ ic: "clock", tone: "info", html: `O mês ainda não acabou: contas que vencem depois de hoje só entram nas saídas quando você marca “Paguei”.` });
    if (cats[0] && T.out > 0) out.push({ ic: cats[0].icon || "pie", tone: "gold", html: `A maior fatia foi <b>${escapeHtml(cats[0].label)}</b>: <b class="money">${formatBRL(cats[0].amount)}</b> (${Math.round(cats[0].pct)}% das saídas).` });
    if (P && P.active && P.out > 0 && T.out > 0) {
      const d = T.out - P.out, pc = (d / P.out) * 100;
      if (Math.abs(pc) >= 3) out.push({ ic: d > 0 ? "trendUp" : "trendDown", tone: d > 0 ? "neg" : "pos", html: `Você gastou <b>${Math.abs(Math.round(pc))}% ${d > 0 ? "a mais" : "a menos"}</b> do que em ${monthLabel(P.key, { withYear: false }).toLowerCase()} (<span class="money">${d > 0 ? "+" : "−"} ${formatBRL(Math.abs(d))}</span>).` });
    }
    if (mode === "ano" && T.months > 1) {
      const act = series.filter((m) => m.active);
      const best = [...act].sort((a, b) => b.saldo - a.saldo)[0], worst = [...act].sort((a, b) => a.saldo - b.saldo)[0];
      out.push({ ic: "sparkles", tone: "pos", html: `Melhor mês: <b>${monthLabel(best.key, { withYear: false })}</b> (<span class="money">${formatBRL(best.saldo)}</span>). Pior: <b>${monthLabel(worst.key, { withYear: false })}</b> (<span class="money">${formatBRL(worst.saldo)}</span>).` });
      out.push({ ic: "coins", tone: "info", html: `Média de <b class="money">${formatBRL(T.out / T.months)}</b> por mês em saídas.` });
    }
    if (varEx.length >= 5) {
      const total = sum(varEx, (e) => e.amount);
      const days = mode === "mes" ? (month === cur ? dayOfMonth(today) : daysInMonth(month)) : null;
      if (days) out.push({ ic: "calendar", tone: "info", html: `Nos gastos do dia a dia, a média foi de <b class="money">${formatBRL(total / days)}</b> por dia.` });
      const mx = wd.indexOf(Math.max(...wd));
      if (wd[mx] > 0 && total > 0) out.push({ ic: "clock", tone: "info", html: `Você gasta mais às <b>${WD_PLURAL[mx]}</b>: ${Math.round((wd[mx] / total) * 100)}% do dia a dia.` });
      const big = [...varEx].sort((a, b) => b.amount - a.amount)[0];
      if (big) out.push({ ic: "bag", tone: "gold", html: `Maior gasto do dia a dia: <b>${escapeHtml(big.description || entryMeta(big).label)}</b> — <span class="money">${formatBRL(big.amount)}</span>.` });
    }
    return out;
  }

  function paint() {
    const { series, T, P, cos } = state;
    const varEx = T.ex.filter(isVariable);
    const allCats = categoryBreakdown(T.ex, { includeSources: true });
    const cats = topN(allCats, 8);
    const wd = Array(7).fill(0);
    for (const e of varEx) wd[weekdayOf(String(e.spentAt))] += Number(e.amount) || 0;
    const empty = T.ex.length === 0 && T.inc.length === 0 && !(T.active && fixedIncome() > 0);
    const name = cap(mode === "mes" ? monthLabel(month) : String(year));

    const sub = $(".page-head .sub");
    if (sub) sub.textContent = empty ? "Compare meses, veja suas categorias e imprima ou salve em PDF." : `${name}: ${T.saldo >= 0 ? "sobraram" : "faltaram"} ${formatBRL(Math.abs(T.saldo))} · ${T.ex.length} ${plural(T.ex.length, "saída", "saídas")} e ${T.inc.length} ${plural(T.inc.length, "entrada", "entradas")} lançadas.`;

    const printHead = `<div class="print-only"><h2>Relatório financeiro — ${escapeHtml(name)}</h2><p>${escapeHtml(profile?.fullName || user.displayName || "")} · gerado em ${formatDateBR(today)}</p></div>`;
    if (empty) {
      view.innerHTML = `${printHead}${emptyState({ icon: "pie", title: `Sem lançamentos em ${periodName()}`, text: "Quando você anotar gastos e rendas, o relatório aparece aqui — com categorias, comparação com o mês anterior e muito mais.", action: `<div class="row mt-3" style="justify-content:center"><button class="btn btn-primary" type="button" data-quick="gasto">${icon("plus", { size: 18 })} Lançar um gasto</button></div>` })}`;
      return;
    }

    // ----- indicadores -----
    const rate = T.inTotal > 0 ? (T.saldo / T.inTotal) * 100 : null;
    const stats = `<div class="stats-wrap o" style="--o:0"><div class="stats-grid">
      ${statCard({ icon: "arrowDown", tone: "pos", label: "Entradas", value: formatBRL(T.inTotal), hint: P ? delta(T.inTotal, P.inTotal, "up") : `${T.months} ${plural(T.months, "mês", "meses")} com dados` })}
      ${statCard({ icon: "arrowUp", tone: "neg", label: "Saídas", value: formatBRL(T.out), hint: P ? delta(T.out, P.out, "down") : T.months ? `média de ${brl0(T.out / T.months)} por mês` : "" })}
      ${statCard({ icon: "wallet", tone: T.saldo >= 0 ? "pos" : "neg", label: T.saldo >= 0 ? "Sobrou" : "Faltou", value: formatBRL(Math.abs(T.saldo)), hint: T.saldo >= 0 ? "entradas − saídas" : "gastou mais do que entrou" })}
      ${statCard({ icon: "percent", tone: rate != null && rate >= 10 ? "pos" : "info", label: "Taxa de poupança", value: rate == null ? "—" : `${Math.round(rate)}%`, hint: rate == null ? '<a class="gold" href="configuracoes.html#renda">Informar renda</a>' : rate >= 20 ? "excelente (20% ou mais)" : rate >= 10 ? "boa (10% ou mais)" : rate >= 0 ? "ideal: guardar 10% ou mais" : "no vermelho" })}
    </div></div>`;

    // ----- o que o relatório diz -----
    const bullets = summaryBullets({ T, P, series, cats: allCats, varEx, wd });
    const sumCard = `<div class="card o" style="--o:1"><div class="card-title"><h2>${icon("sparkles", { size: 20 })} O que este relatório mostra</h2></div>
      <ul class="bullets">${bullets.map((b) => `<li data-tone="${b.tone}"><span class="bi">${icon(b.ic, { size: 18 })}</span><span>${b.html}</span></li>`).join("")}</ul></div>`;

    // ----- entradas × saídas -----
    const groups = series.map((m) => ({ label: monthLabel(m.key, { short: true, withYear: false }), bars: [{ value: m.active ? m.inTotal : 0, color: C_IN, name: "Entradas" }, { value: m.active ? m.out : 0, color: C_OUT, name: "Saídas" }] }));
    const chartCard = `<div class="card o" style="--o:2"><div class="card-title"><h2>${icon("pie", { size: 20 })} Entradas e saídas · ${mode === "mes" ? "últimos 6 meses" : year}</h2></div>
      <div class="chart-wrap">${bars({ groups, width: mode === "ano" ? 720 : 560, height: 230, highlight: mode === "mes" ? 5 : -1 })}</div>
      <div class="evo-legend"><span><i style="background:${C_IN}"></i>Entradas</span><span><i style="background:${C_OUT}"></i>Saídas</span></div></div>`;

    // ----- categorias -----
    const donutCard = `<div class="card o" style="--o:3"><div class="card-title"><h2>${icon("pie", { size: 20 })} Para onde foi o dinheiro</h2></div>
      ${cats.length ? `<div style="max-width:210px;margin:0 auto"><div class="chart-wrap">${donut({ data: cats.map((c) => ({ label: c.label, value: c.amount, color: c.color })), size: 210, thickness: 26, centerTop: formatCompact(T.out), centerBottom: "em saídas" })}</div></div>${legend(cats, { max: 9 })}`
        : emptyState({ icon: "pie", title: "Nenhum gasto lançado", text: `Sem saídas em ${periodName()}.` })}</div>`;

    // ----- comparação (mês) ou tabela de meses (ano) -----
    let midCard;
    if (mode === "mes") {
      const prevCats = categoryBreakdown(P.ex, { includeSources: true });
      const map = new Map();
      for (const c of allCats) map.set(c.label, { label: c.label, color: c.color, cur: c.amount, prev: 0 });
      for (const c of prevCats) { const r = map.get(c.label) || { label: c.label, color: c.color, cur: 0, prev: 0 }; r.prev = c.amount; map.set(c.label, r); }
      const rows = [...map.values()].sort((a, b) => Math.max(b.cur, b.prev) - Math.max(a.cur, a.prev)).slice(0, 8);
      const mx = Math.max(1, ...rows.flatMap((r) => [r.cur, r.prev]));
      midCard = `<div class="card o" style="--o:4"><div class="card-title"><h2>${icon("scale", { size: 20 })} Comparado com ${monthLabel(P.key, { withYear: false }).toLowerCase()}</h2></div>
        ${rows.length && P.out > 0 ? `<div class="cmp">${rows.map((r) => {
          const d = r.cur - r.prev;
          const tag = r.prev === 0 ? `<span class="badge gold">novo</span>` : r.cur === 0 ? `<span class="badge pos">zerou</span>` : Math.abs(d) < 1 ? `<span class="muted small">igual</span>` : `<span class="${d > 0 ? "neg" : "pos"} small"><b>${d > 0 ? "↑" : "↓"} ${Math.abs(Math.round((d / r.prev) * 100))}%</b></span>`;
          return `<div class="cmp-row"><div class="between"><span class="cmp-name"><i style="background:${r.color}"></i>${escapeHtml(r.label)}</span>${tag}</div>
            <div class="cmp-bar"><i style="width:${((r.cur / mx) * 100).toFixed(1)}%;background:${r.color}"></i><em class="money">${formatBRL(r.cur)}</em></div>
            <div class="cmp-bar prev"><i style="width:${((r.prev / mx) * 100).toFixed(1)}%"></i><em class="money">${formatBRL(r.prev)}</em></div></div>`;
        }).join("")}</div><div class="evo-legend"><span><i style="background:var(--gold)"></i>${escapeHtml(cap(monthLabel(month, { withYear: false })))}</span><span><i style="background:var(--bar-dim)"></i>${escapeHtml(cap(monthLabel(P.key, { withYear: false })))}</span></div>`
          : emptyState({ icon: "scale", title: "Nada para comparar", text: `Não há gastos em ${monthLabel(P.key, { withYear: false }).toLowerCase()} para servir de base.` })}</div>`;
    } else {
      const act = series.filter((m) => m.active);
      const best = act.length > 1 ? [...act].sort((a, b) => b.saldo - a.saldo)[0].key : null, worst = act.length > 1 ? [...act].sort((a, b) => a.saldo - b.saldo)[0].key : null;
      midCard = `<div class="card o" style="--o:4"><div class="card-title"><h2>${icon("calendar", { size: 20 })} Mês a mês</h2></div>
        <div class="mtable"><div class="mrow mhead"><span>Mês</span><span>Entrou</span><span>Saiu</span><span>Saldo</span></div>
        ${series.map((m) => m.active ? `<div class="mrow ${m.key === best ? "best" : m.key === worst ? "worst" : ""}"><span>${cap(monthLabel(m.key, { short: true, withYear: false }))}</span><span class="money">${brl0(m.inTotal)}</span><span class="money">${brl0(m.out)}</span><b class="money ${m.saldo >= 0 ? "pos" : "neg"}">${m.saldo < 0 ? "− " : ""}${brl0(Math.abs(m.saldo))}</b></div>` : `<div class="mrow off"><span>${cap(monthLabel(m.key, { short: true, withYear: false }))}</span><span>—</span><span>—</span><span>—</span></div>`).join("")}
        <div class="mrow mfoot"><span>Total</span><span class="money">${brl0(T.inTotal)}</span><span class="money">${brl0(T.out)}</span><b class="money ${T.saldo >= 0 ? "pos" : "neg"}">${T.saldo < 0 ? "− " : ""}${brl0(Math.abs(T.saldo))}</b></div></div></div>`;
    }

    // ----- dia da semana -----
    const wdMax = Math.max(...wd);
    const wdCard = `<div class="card o" style="--o:5"><div class="card-title"><h2>${icon("clock", { size: 20 })} Em que dia você mais gasta</h2></div>
      ${varEx.length >= 3 ? `<div class="wd-bars">${wd.map((v, i) => `<div class="wd ${v === wdMax && v > 0 ? "hi" : ""}"><div class="wd-bar"><i style="height:${wdMax > 0 ? Math.max((v / wdMax) * 100, v > 0 ? 4 : 0) : 0}%"></i></div><b>${WEEKDAYS_SHORT[i]}</b><small class="money">${v > 0 ? formatCompact(v) : "–"}</small></div>`).join("")}</div>
        <p class="muted small mt-3">Considera só os gastos do dia a dia (sem contas fixas, dívidas e faturas).</p>`
        : `<p class="muted small">Anote mais alguns gastos do dia a dia e eu mostro em qual dia da semana você mais gasta.</p>`}</div>`;

    // ----- maiores gastos do dia a dia -----
    const top = [...varEx].sort((a, b) => b.amount - a.amount).slice(0, 8);
    const topCard = `<div class="card o" style="--o:6"><div class="card-title"><h2>${icon("bag", { size: 20 })} Maiores gastos do dia a dia</h2></div>
      ${top.length ? `<div class="list">${top.map((e) => entryRow(e, { today, del: false })).join("")}</div>` : `<p class="muted small">Nenhum gasto do dia a dia em ${periodName()}.</p>`}</div>`;

    // ----- empresas -----
    const coCard = cos.length ? `<div class="card o" style="--o:7"><div class="card-title"><h2>${icon("building", { size: 20 })} Suas empresas</h2></div>
      <div class="stack-sm">${cos.map(({ company: c, sum: s }) => `<a class="co-mini" href="empresa.html?slug=${encodeURIComponent(c.slug)}"><div class="between"><b>${escapeHtml(c.name)}</b>${s.bruto === 0 && s.custo === 0 ? `<span class="badge">sem movimento</span>` : `<span class="badge ${s.liquido >= 0 ? "pos" : "neg"}">${s.liquido >= 0 ? "lucro" : "prejuízo"}</span>`}</div>
        <div class="co-nums"><div><span>Bruto</span><b class="money">${brl0(s.bruto)}</b></div><div><span>Custo</span><b class="money">${brl0(s.custo)}</b></div><div><span>Líquido</span><b class="money ${s.liquido < 0 ? "neg" : "pos"}">${s.liquido < 0 ? "− " : ""}${brl0(Math.abs(s.liquido))}</b></div></div>
        ${s.aReceber > 0 ? `<small class="muted">${formatBRL(s.aReceber)} ainda a receber de clientes</small>` : ""}</a>`).join("")}</div>
      <p class="muted small mt-3">O resultado das empresas não entra nas entradas acima — só o que você retira para si (que aparece como renda).</p></div>` : "";

    view.innerHTML = `${printHead}<div class="dash"><div class="stack">${stats}${sumCard}${chartCard}${midCard}${topCard}</div><div class="stack">${donutCard}${wdCard}${coCard}</div></div>`;
    animateIn(view);
  }

  // ---------- exportar / imprimir ----------
  $("#btn-print").addEventListener("click", () => window.print());
  $("#btn-csv").addEventListener("click", () => {
    if (!state) return;
    const { T } = state;
    const rows = [
      ...T.ex.map((e) => ({ date: e.spentAt, tipo: e.source || e.paymentId ? "Conta paga" : "Gasto", cat: entryMeta(e).label, desc: e.description || "", v: -Number(e.amount) })),
      ...T.inc.map((i) => ({ date: i.receivedAt, tipo: "Renda", cat: i.source === "empresa" ? "Empresa" : "Renda", desc: i.description || "", v: Number(i.amount) })),
    ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (!rows.length) return toast("Não há lançamentos neste período para exportar.");
    const cols = [{ label: "Data", get: (r) => formatDateBR(r.date) }, { label: "Tipo", get: (r) => r.tipo }, { label: "Categoria", get: (r) => r.cat }, { label: "Descrição", get: (r) => r.desc }, { label: "Valor", get: (r) => r.v }];
    downloadFile(`relatorio-${mode === "mes" ? month : year}.csv`, toCSV(rows, cols), "text/csv;charset=utf-8");
    toast("Planilha baixada. Abre direto no Excel ou Google Planilhas.");
  });

  await render();
  onChanged(debounce(() => { cache.clear(); render(); }, 300));
});
