// =====================================================================
//  empresas.js — suas empresas lado a lado: resultado do mês de cada uma
//  e cadastro de uma nova. Cada empresa tem página própria (empresa.html).
// =====================================================================

import { requireAuth } from "./nav.js";
import { icon } from "./icons.js";
import { list, create, loadCompanyBundle, onChanged } from "./data.js";
import { summarizeCompany } from "./finance.js";
import { emptyState, statCard } from "./views.js";
import { formSheet } from "./forms.js";
import { toastOk, SKELETON } from "./ui.js";
import { debounce, escapeHtml, formatBRL, formatPct, initials, monthKey, monthLabel, plural, roundMoney, slugify, sum } from "./utils.js";

const $ = (s, r = document) => r.querySelector(s);

requireAuth(async (user, { today }) => {
  const uid = user.uid;
  const view = $("#view");
  const cur = monthKey(today);
  let state = null, busy = false, again = false;

  $("#head-actions").innerHTML = `<button class="btn btn-primary" type="button" id="btn-new">${icon("plus", { size: 18, stroke: 2.4 })} Nova empresa</button>`;
  $("#btn-new").addEventListener("click", () => openForm());

  async function load() {
    const companies = (await list(uid, "companies")).sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"));
    const rows = await Promise.all(companies.map(async (c) => {
      const b = await loadCompanyBundle(uid, c, cur);
      return { company: c, bundle: b, sum: summarizeCompany({ entries: b.entries, month: cur, partners: b.partners, fixedCosts: b.fixedCosts, company: c }) };
    }));
    return { companies, rows };
  }
  async function render() {
    if (busy) { again = true; return; }
    busy = true;
    try { state = await load(); paint(); } catch (e) { console.error(e); throw e; } finally { busy = false; if (again) { again = false; render(); } }
  }

  function companyCard({ company: c, bundle, sum: s }) {
    const goalBar = s.goal > 0 ? `<div><div class="between small"><span class="muted">Meta de faturamento</span><b>${Math.round(s.goalPct)}%</b></div><div class="progress ${s.goalPct >= 100 ? "pos" : ""} mt-2"><i data-w="${Math.min(s.goalPct, 100).toFixed(1)}"></i></div></div>` : "";
    const tags = [
      c.hasPartners ? `<span class="badge">${icon("users", { size: 13 })} ${bundle.partners.length || "Com"} ${plural(bundle.partners.length || 2, "sócio", "sócios")}</span>` : "",
      s.aReceber > 0 ? `<span class="badge warn">${icon("clock", { size: 13 })} ${formatBRL(s.aReceber)} a receber</span>` : "",
      s.bruto > 0 && s.liquido < 0 ? '<span class="badge neg">No prejuízo</span>' : "",
    ].filter(Boolean).join(" ");
    return `<a class="card company-card tilt" href="empresa.html?slug=${encodeURIComponent(c.slug)}">
      <div class="co-head z1"><div class="company-mark">${escapeHtml(initials(c.name))}</div><div><h3 class="ellipsis">${escapeHtml(c.name)}</h3><span class="small faint">${s.servicos ? `${s.servicos} ${plural(s.servicos, "serviço", "serviços")} em ${monthLabel(cur, { withYear: false }).toLowerCase()}` : `Nada lançado em ${monthLabel(cur, { withYear: false }).toLowerCase()}`}</span></div></div>
      <div class="co-nums z1"><div><span>Bruto</span><b class="money">${formatBRL(s.bruto)}</b></div><div><span>Custo</span><b class="money">${formatBRL(s.custo)}</b></div><div><span>Líquido</span><b class="money ${s.liquido < 0 ? "neg" : s.liquido > 0 ? "pos" : ""}">${formatBRL(s.liquido)}</b></div></div>
      ${goalBar}
      ${tags ? `<div class="row z1" style="gap:8px">${tags}</div>` : ""}
      <span class="co-open z1">Abrir ${escapeHtml(c.name)} ${icon("chevronRight", { size: 16 })}</span></a>`;
  }

  function paint() {
    const { rows } = state;
    if (!rows.length) {
      view.innerHTML = `<div class="card">${emptyState({ icon: "building", title: "Cadastre sua primeira empresa", text: "Cada empresa ganha uma página só dela: bruto, custo do material, lucro líquido, extrato, custos fixos, clientes que ficaram devendo — tudo separado das suas contas pessoais.", action: '<button class="btn btn-primary" type="button" data-new>Cadastrar empresa</button>' })}</div>`;
      return;
    }
    const tot = (k) => roundMoney(sum(rows, (r) => r.sum[k]));
    const bruto = tot("bruto"), custo = tot("custo"), liquido = tot("liquido"), aReceber = tot("aReceber");
    const stats = `<div class="stats-wrap"><div class="stats-grid">
      ${statCard({ icon: "trendUp", tone: "pos", label: "Faturamento (bruto)", value: formatBRL(bruto), hint: `${monthLabel(cur, { withYear: false })} · ${rows.length} ${plural(rows.length, "empresa", "empresas")}` })}
      ${statCard({ icon: "wrench", tone: "neg", label: "Custos", value: formatBRL(custo), hint: "material + despesas" })}
      ${statCard({ icon: "coins", tone: liquido < 0 ? "neg" : "gold", label: "Lucro líquido", value: formatBRL(liquido), hint: bruto > 0 ? `margem de ${formatPct((liquido / bruto) * 100, 0)}` : "sem faturamento ainda" })}
      ${statCard({ icon: "clock", tone: "info", label: "A receber", value: formatBRL(aReceber), hint: aReceber > 0 ? "clientes que ficaram devendo" : "ninguém devendo" })}
    </div></div>`;
    view.innerHTML = `${stats}<div class="co-grid" style="margin-top:20px">${rows.map(companyCard).join("")}<button class="card company-add" type="button" data-new><span class="plus">${icon("plus", { size: 26, stroke: 2.2 })}</span><b>Nova empresa</b><span class="small faint">Outro negócio seu</span></button></div>`;
    view.querySelectorAll(".progress > i[data-w]").forEach((e) => { e.style.transition = "none"; e.style.width = `${e.dataset.w}%`; });
  }

  function openForm() {
    formSheet({
      title: "Nova empresa", intro: "Só o nome é obrigatório. O resto você ajusta depois, quando quiser.",
      values: { partners: false },
      fields: [
        { key: "name", label: "Nome da empresa", type: "text", required: true, placeholder: "Ex.: VM CELL", full: true, maxlength: 50 },
        { key: "capital", label: "Capital de giro", type: "money", optional: true, hint: "Dinheiro que a empresa tem em caixa." },
        { key: "goal", label: "Meta de faturamento do mês", type: "money", optional: true, hint: "Quanto quer faturar (bruto)." },
        { key: "partners", label: "Esta empresa tem sócios", type: "switch", hint: "Liga a aba “Sócios”, com divisão do lucro por porcentagem. Sem sócios? Deixe desligado." },
      ],
      submitLabel: "Criar empresa",
      onSubmit: async (v) => {
        const taken = new Set(state.companies.map((c) => c.slug));
        const base = slugify(v.name) || "empresa";
        let slug = base, n = 2;
        while (taken.has(slug)) slug = `${base}-${n++}`;
        await create(uid, "companies", { name: v.name, slug, workingCapital: v.capital || 0, revenueGoal: v.goal || 0, hasPartners: !!v.partners }, "companies");
        toastOk(`Empresa “${v.name}” criada`);
        setTimeout(() => { location.href = `empresa.html?slug=${encodeURIComponent(slug)}`; }, 450);
      },
    });
  }

  view.innerHTML = SKELETON(2, 190);
  view.addEventListener("click", (e) => { if (e.target.closest("[data-new]")) openForm(); });
  await render();
  onChanged(debounce(() => render(), 250));
});
