import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { formatBRL, todayISO } from "./finance.js";
import { askAI } from "./ai-client.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const slug = new URLSearchParams(location.search).get("slug");

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

const TIPO_LABEL = {
  receita: "Receita",
  despesa: "Custo",
  salario: "Salário",
  retirada_socio: "Retirada",
};

requireAuth(async (user) => {
  if (!slug) {
    document.getElementById("nao-encontrada").classList.remove("hidden");
    return;
  }

  let company = null;
  let entries = [];
  let filtro = "tudo";

  async function load() {
    const companiesSnap = await getDocs(
      query(collection(db, "users", user.uid, "companies"), where("slug", "==", slug), limit(1))
    );
    if (companiesSnap.empty) {
      document.getElementById("nao-encontrada").classList.remove("hidden");
      return;
    }
    const companyDoc = companiesSnap.docs[0];
    company = { id: companyDoc.id, ...companyDoc.data() };
    document.getElementById("empresa-body").classList.remove("hidden");
    document.getElementById("empresa-nome").textContent = company.name;
    document.getElementById("capital-giro").value = company.workingCapital || 0;

    const temSocios = !!company.hasPartners;
    document.getElementById("chk-tem-socios").checked = temSocios;
    document.getElementById("area-socios").classList.toggle("hidden", !temSocios);

    const base = collection(db, "users", user.uid, "companies", company.id, "entries");
    const [entriesSnap, partnersSnap] = await Promise.all([
      getDocs(query(base, orderBy("entryDate", "desc"), limit(200))),
      getDocs(collection(db, "users", user.uid, "companies", company.id, "partners")),
    ]);
    entries = entriesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const partners = partnersSnap.docs.map((d) => d.data());

    render(partners);
  }

  function render(partners) {
    const bruto = entries.filter((e) => e.type === "receita").reduce((s, e) => s + Number(e.amount), 0);
    const custo = entries.filter((e) => e.type === "despesa").reduce((s, e) => s + Number(e.amount), 0);
    const salarios = entries.filter((e) => e.type === "salario").reduce((s, e) => s + Number(e.amount), 0);
    const retiradas = entries.filter((e) => e.type === "retirada_socio").reduce((s, e) => s + Number(e.amount), 0);
    const liquido = bruto - custo;
    const saldoFinal = liquido - salarios - retiradas;

    document.getElementById("emp-bruto").textContent = formatBRL(bruto);
    document.getElementById("emp-custo").textContent = formatBRL(custo);
    document.getElementById("emp-liquido").textContent = formatBRL(liquido);

    document.getElementById("res-liquido").textContent = formatBRL(liquido);
    document.getElementById("res-salarios").textContent = formatBRL(salarios);
    document.getElementById("res-retiradas").textContent = formatBRL(retiradas);
    document.getElementById("res-saldo").textContent = formatBRL(saldoFinal);

    document.getElementById("lista-socios").innerHTML = partners.length
      ? partners
          .map(
            (p) => `<div class="space-between text-sm"><span>${escapeHtml(p.name)}</span><span class="text-muted">${Number(p.percentage).toFixed(1)}%</span></div>`
          )
          .join("")
      : '<p class="text-sm text-muted">Nenhum sócio cadastrado.</p>';

    renderLista();
  }

  function renderLista() {
    const filtrados = filtro === "tudo" ? entries : entries.filter((e) => e.type === filtro);
    const container = document.getElementById("lista-lancamentos");

    container.innerHTML = filtrados.length
      ? filtrados
          .map(
            (e) => `
      <div class="lancamento-item" data-id="${e.id}">
        <div class="lancamento-info">
          <span class="lancamento-desc">${escapeHtml(e.description || "(sem descrição)")}</span>
          <span class="lancamento-meta">${e.entryDate} · ${escapeHtml(e.category || "geral")} · ${TIPO_LABEL[e.type] || e.type}</span>
        </div>
        <div class="row" style="align-items:center;gap:0.5rem">
          <span class="lancamento-valor ${e.type === "receita" ? "renda" : "gasto"}">${e.type === "receita" ? "+" : "-"} ${formatBRL(e.amount)}</span>
          <button class="lancamento-del" title="Apagar" data-id="${e.id}">🗑️</button>
        </div>
      </div>`
          )
          .join("")
      : '<p class="text-sm text-muted">Nenhum lançamento nesse filtro.</p>';

    container.querySelectorAll(".lancamento-del").forEach((btn) =>
      btn.addEventListener("click", async () => {
        if (!confirm("Apagar este lançamento?")) return;
        await deleteDoc(doc(db, "users", user.uid, "companies", company.id, "entries", btn.dataset.id));
        await load();
      })
    );
  }

  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      filtro = tab.dataset.filter;
      renderLista();
    });
  });

  document.getElementById("btn-salvar-capital").addEventListener("click", async () => {
    const value = Number(document.getElementById("capital-giro").value || 0);
    await updateDoc(doc(db, "users", user.uid, "companies", company.id), { workingCapital: value });
    await load();
  });

  document.getElementById("chk-tem-socios").addEventListener("change", async (e) => {
    const checked = e.target.checked;
    document.getElementById("area-socios").classList.toggle("hidden", !checked);
    await updateDoc(doc(db, "users", user.uid, "companies", company.id), { hasPartners: checked });
  });

  document.getElementById("form-socio").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("socio-nome").value;
    if (!name) return;
    await addDoc(collection(db, "users", user.uid, "companies", company.id, "partners"), {
      name,
      percentage: Number(document.getElementById("socio-pct").value || 0),
      createdAt: new Date().toISOString(),
    });
    document.getElementById("socio-nome").value = "";
    document.getElementById("socio-pct").value = "";
    await load();
  });

  document.getElementById("form-lancamento").addEventListener("submit", async (e) => {
    e.preventDefault();
    const description = document.getElementById("l-descricao").value;
    const amount = document.getElementById("l-valor").value;
    if (!description || !amount) return;
    const type = document.getElementById("l-tipo").value;
    const countsAsPersonalIncome = document.getElementById("l-pessoal").checked;
    const today = todayISO();

    await addDoc(collection(db, "users", user.uid, "companies", company.id, "entries"), {
      type,
      description,
      category: document.getElementById("l-categoria").value || "geral",
      amount: Number(amount),
      countsAsPersonalIncome,
      entryDate: today,
      createdAt: new Date().toISOString(),
    });

    if (countsAsPersonalIncome && type === "receita") {
      await addDoc(collection(db, "users", user.uid, "incomes"), {
        description: `${company.name}: ${description}`,
        amount: Number(amount),
        recurring: false,
        receivedAt: today,
        createdAt: new Date().toISOString(),
      });
    }

    e.target.reset();
    await load();
  });

  document.getElementById("btn-ia").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("ia-resposta");
    btn.disabled = true;
    btn.textContent = "Analisando...";
    try {
      const reply = await askAI(
        `empresa:${slug}`,
        "Com base no bruto, custo, líquido, salários e retiradas de sócios recentes dessa empresa, e no capital de giro, me dê um diagnóstico rápido da saúde financeira e sugestões práticas para melhorar o caixa."
      );
      out.textContent = reply;
      out.classList.remove("hidden");
    } catch {
      out.textContent = "Não consegui falar com a IA agora.";
      out.classList.remove("hidden");
    }
    btn.disabled = false;
    btn.textContent = "Analisar essa empresa";
  });

  await load();
});
