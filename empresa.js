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

requireAuth(async (user) => {
  if (!slug) {
    document.getElementById("nao-encontrada").classList.remove("hidden");
    return;
  }

  let company = null;
  let entries = [];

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

    const base = collection(db, "users", user.uid, "companies", company.id, "entries");
    const [entriesSnap, partnersSnap] = await Promise.all([
      getDocs(query(base, orderBy("entryDate", "desc"), limit(50))),
      getDocs(collection(db, "users", user.uid, "companies", company.id, "partners")),
    ]);
    entries = entriesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const partners = partnersSnap.docs.map((d) => d.data());

    render(partners);
  }

  function render(partners) {
    const revenue = entries.filter((e) => e.type === "receita").reduce((s, e) => s + Number(e.amount), 0);
    const expenses = entries.filter((e) => e.type !== "receita").reduce((s, e) => s + Number(e.amount), 0);
    document.getElementById("emp-receita").textContent = formatBRL(revenue);
    document.getElementById("emp-saidas").textContent = formatBRL(expenses);
    document.getElementById("emp-saldo").textContent = formatBRL(revenue - expenses);

    document.getElementById("lista-socios").innerHTML = partners.length
      ? partners
          .map(
            (p) => `<div class="space-between text-sm"><span>${p.name}</span><span class="text-muted">${Number(p.percentage).toFixed(1)}%</span></div>`
          )
          .join("")
      : '<p class="text-sm text-muted">Nenhum sócio cadastrado.</p>';

    const list = document.getElementById("lista-lancamentos");
    list.innerHTML = entries.length
      ? entries
          .map(
            (e) => `
      <div class="card space-between" data-id="${e.id}">
        <div>
          <p class="text-sm" style="font-weight:500">${e.description}</p>
          <p class="text-xs text-muted">${e.entryDate} · ${e.category} · ${e.type}</p>
        </div>
        <div class="row" style="align-items:center">
          <span class="${e.type === "receita" ? "text-primary" : "text-danger"}">${formatBRL(e.amount)}</span>
          <button class="btn btn-danger btn-excluir-lanc" data-id="${e.id}" style="padding:0.25rem 0.5rem;font-size:0.75rem">x</button>
        </div>
      </div>`
          )
          .join("")
      : '<p class="text-sm text-muted">Nenhum lançamento ainda.</p>';

    list.querySelectorAll(".btn-excluir-lanc").forEach((btn) =>
      btn.addEventListener("click", async () => {
        await deleteDoc(doc(db, "users", user.uid, "companies", company.id, "entries", btn.dataset.id));
        await load();
      })
    );
  }

  document.getElementById("btn-salvar-capital").addEventListener("click", async () => {
    const value = Number(document.getElementById("capital-giro").value || 0);
    await updateDoc(doc(db, "users", user.uid, "companies", company.id), { workingCapital: value });
    await load();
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
        "Com base nas entradas e saídas recentes dessa empresa, no capital de giro e na divisão entre os sócios, me dê um diagnóstico rápido da saúde financeira e sugestões práticas para melhorar o caixa."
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
