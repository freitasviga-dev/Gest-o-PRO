import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { formatBRL, todayISO } from "./finance.js";
import { askAI } from "./ai-client.js";
import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  limit,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

requireAuth(async (user) => {
  let cards = [];
  let purchases = [];

  async function load() {
    const [cardsSnap, purchasesSnap] = await Promise.all([
      getDocs(collection(db, "users", user.uid, "creditCards")),
      getDocs(query(collection(db, "users", user.uid, "cardPurchases"), orderBy("purchasedAt", "desc"), limit(30))),
    ]);
    cards = cardsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    purchases = purchasesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  }

  function usedOnCard(cardId) {
    return purchases
      .filter((p) => p.cardId === cardId)
      .reduce((s, p) => {
        const parcela = p.kind === "parcelada" ? p.totalAmount / p.installmentsTotal : p.totalAmount;
        const falta = p.installmentsTotal - (p.installmentsPaid || 0);
        return s + (p.kind === "parcelada" ? parcela * Math.max(falta, 0) : p.totalAmount);
      }, 0);
  }

  function render() {
    const list = document.getElementById("lista-cartoes");
    list.innerHTML = cards.length
      ? cards
          .map((c) => {
            const used = usedOnCard(c.id);
            const limitVal = Number(c.creditLimit || 0);
            const pct = limitVal > 0 ? Math.min((used / limitVal) * 100, 100) : 0;
            return `
          <div class="card" data-id="${c.id}">
            <div class="space-between" style="align-items:flex-start">
              <div>
                <p style="font-weight:500">${c.nickname}</p>
                <p class="text-xs text-muted">${c.bank} ${c.brand ? `· ${c.brand}` : ""} ${c.lastFour ? `· final ${c.lastFour}` : ""}</p>
              </div>
              <button class="btn btn-danger btn-excluir-cartao" data-id="${c.id}" style="padding:0.25rem 0.5rem;font-size:0.75rem">excluir</button>
            </div>
            <div class="progress-bar" style="margin-top:0.75rem">
              <div class="progress-fill" style="width:${pct}%;background:${pct > 85 ? "var(--danger)" : "var(--primary)"}"></div>
            </div>
            <p class="text-xs text-muted" style="margin-top:0.25rem">${formatBRL(used)} usados de ${formatBRL(limitVal)} (${pct.toFixed(0)}%)</p>
          </div>`;
          })
          .join("")
      : '<p class="text-sm text-muted">Nenhum cartão cadastrado.</p>';

    list.querySelectorAll(".btn-excluir-cartao").forEach((btn) =>
      btn.addEventListener("click", async () => {
        await deleteDoc(doc(db, "users", user.uid, "creditCards", btn.dataset.id));
        await load();
      })
    );

    const select = document.getElementById("p-card");
    select.innerHTML =
      '<option value="">Selecione o cartão</option>' +
      cards.map((c) => `<option value="${c.id}">${c.nickname}</option>`).join("");

    const purchasesList = document.getElementById("lista-compras");
    purchasesList.innerHTML = purchases.length
      ? purchases
          .map((p) => {
            const card = cards.find((c) => c.id === p.cardId);
            return `<div class="card space-between text-sm">
          <span>${p.description} <span class="text-muted">· ${card ? card.nickname : ""}</span></span>
          <span>${formatBRL(p.totalAmount)} ${p.kind === "parcelada" ? `(${p.installmentsTotal}x)` : "(à vista)"}</span>
        </div>`;
          })
          .join("")
      : '<p class="text-sm text-muted">Nenhuma compra lançada.</p>';
  }

  document.getElementById("btn-novo-cartao").addEventListener("click", () =>
    document.getElementById("form-cartao").classList.toggle("hidden")
  );

  document.getElementById("form-cartao").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nickname = document.getElementById("c-nickname").value;
    const bank = document.getElementById("c-bank").value;
    if (!nickname || !bank) return;
    await addDoc(collection(db, "users", user.uid, "creditCards"), {
      nickname,
      bank,
      brand: document.getElementById("c-brand").value || null,
      lastFour: document.getElementById("c-last4").value || null,
      creditLimit: Number(document.getElementById("c-limit").value || 0),
      closingDay: document.getElementById("c-closing").value ? Number(document.getElementById("c-closing").value) : null,
      dueDay: document.getElementById("c-due").value ? Number(document.getElementById("c-due").value) : null,
      createdAt: new Date().toISOString(),
    });
    e.target.reset();
    e.target.classList.add("hidden");
    await load();
  });

  document.getElementById("p-kind").addEventListener("change", (e) => {
    document.getElementById("p-installments").classList.toggle("hidden", e.target.value !== "parcelada");
  });

  document.getElementById("form-compra").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cardId = document.getElementById("p-card").value;
    const total = document.getElementById("p-total").value;
    if (!cardId || !total) return;
    const kind = document.getElementById("p-kind").value;
    await addDoc(collection(db, "users", user.uid, "cardPurchases"), {
      cardId,
      description: document.getElementById("p-desc").value,
      kind,
      totalAmount: Number(total),
      installmentsTotal: kind === "parcelada" ? Number(document.getElementById("p-installments").value || 1) : 1,
      installmentsPaid: 0,
      purchasedAt: todayISO(),
      createdAt: new Date().toISOString(),
    });
    e.target.reset();
    document.getElementById("p-installments").classList.add("hidden");
    await load();
  });

  document.getElementById("btn-perguntar").addEventListener("click", async () => {
    const question = document.getElementById("pergunta-ia").value;
    if (!question) return;
    const btn = document.getElementById("btn-perguntar");
    const out = document.getElementById("ia-resposta");
    btn.disabled = true;
    btn.textContent = "Analisando...";
    try {
      const reply = await askAI("cartoes", question);
      out.textContent = reply;
      out.classList.remove("hidden");
    } catch {
      out.textContent = "Não consegui falar com a IA agora.";
      out.classList.remove("hidden");
    }
    btn.disabled = false;
    btn.textContent = "Perguntar";
  });

  await load();
});
