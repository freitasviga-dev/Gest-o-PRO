import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { suggestDebtStrategy, formatBRL } from "./finance.js";
import { askAI } from "./ai-client.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

requireAuth(async (user) => {
  const col = collection(db, "users", user.uid, "debts");
  let debts = [];

  async function load() {
    const snap = await getDocs(col);
    debts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    debts.sort((a, b) => (a.due_day ?? 99) - (b.due_day ?? 99));
    render();
  }

  function render() {
    const strategy = suggestDebtStrategy(debts);
    document.getElementById("total-aberto").textContent = formatBRL(strategy.totalRemaining);
    document.getElementById("total-mensal").textContent = formatBRL(strategy.totalMonthly);
    document.getElementById("total-ativas").textContent = strategy.openCount;

    const list = document.getElementById("lista-dividas");
    if (debts.length === 0) {
      list.innerHTML = '<p class="text-muted text-sm">Nenhuma dívida cadastrada ainda.</p>';
      return;
    }
    list.innerHTML = debts
      .map(
        (d) => `
      <div class="card space-between" data-id="${d.id}">
        <div>
          <p style="font-weight:500">${d.name} <span class="text-xs text-muted">(${d.type === "fixa" ? "fixa" : "variável"})</span></p>
          <p class="text-sm text-muted">
            Falta ${formatBRL(d.remaining_amount)}
            ${d.installment_amount ? ` · parcela ${formatBRL(d.installment_amount)}` : ""}
            ${d.due_day ? ` · vence dia ${d.due_day}` : ""}
            ${d.status === "quitada" ? " · quitada ✅" : ""}
          </p>
        </div>
        <div class="row" style="flex-shrink:0">
          ${d.status !== "quitada" ? `<button class="btn btn-secondary btn-pagar" data-id="${d.id}">Paguei</button>` : ""}
          <button class="btn btn-danger btn-excluir" data-id="${d.id}">Excluir</button>
        </div>
      </div>`
      )
      .join("");

    list.querySelectorAll(".btn-pagar").forEach((btn) =>
      btn.addEventListener("click", () => markPaid(btn.dataset.id))
    );
    list.querySelectorAll(".btn-excluir").forEach((btn) =>
      btn.addEventListener("click", () => removeDebt(btn.dataset.id))
    );
  }

  async function markPaid(id) {
    const d = debts.find((x) => x.id === id);
    const installmentValue = Number(d.installment_amount || 0);
    const newRemaining = Math.max(Number(d.remaining_amount) - installmentValue, 0);
    await updateDoc(doc(db, "users", user.uid, "debts", id), {
      remaining_amount: newRemaining,
      installments_paid: (d.installments_paid || 0) + 1,
      status: newRemaining <= 0 ? "quitada" : "em_aberto",
    });
    await load();
  }

  async function removeDebt(id) {
    await deleteDoc(doc(db, "users", user.uid, "debts", id));
    await load();
  }

  const form = document.getElementById("form-divida");
  document.getElementById("btn-nova").addEventListener("click", () => form.classList.toggle("hidden"));
  document.getElementById("btn-cancelar").addEventListener("click", () => form.classList.add("hidden"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const total = document.getElementById("d-total").value;
    const remaining = document.getElementById("d-remaining").value;
    await addDoc(col, {
      name: document.getElementById("d-name").value,
      type: document.getElementById("d-type").value,
      total_amount: Number(total || 0),
      remaining_amount: Number(remaining || total || 0),
      installment_amount: document.getElementById("d-installment").value
        ? Number(document.getElementById("d-installment").value)
        : null,
      installments_total: document.getElementById("d-installments-total").value
        ? Number(document.getElementById("d-installments-total").value)
        : null,
      installments_paid: 0,
      due_day: document.getElementById("d-due").value ? Number(document.getElementById("d-due").value) : null,
      interest_rate: document.getElementById("d-interest").value
        ? Number(document.getElementById("d-interest").value)
        : null,
      status: "em_aberto",
      createdAt: new Date().toISOString(),
    });
    form.reset();
    form.classList.add("hidden");
    await load();
  });

  document.getElementById("btn-ia").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const out = document.getElementById("ia-resposta");
    btn.disabled = true;
    btn.textContent = "Pensando...";
    try {
      const reply = await askAI(
        "dividas",
        "Com base nas minhas dívidas atuais, qual a melhor ordem e estratégia pra eu pagar e me livrar delas mais rápido, considerando minhas dívidas fixas e variáveis?"
      );
      out.textContent = reply;
      out.className = "text-sm";
    } catch {
      out.textContent = "Não consegui falar com a IA agora. Tente novamente em instantes.";
    }
    btn.disabled = false;
    btn.textContent = "Pedir estratégia de pagamento";
  });

  await load();
});
