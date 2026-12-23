import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { suggestEmergencyFund, formatBRL, todayISO } from "./finance.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  query,
  orderBy,
  limit,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

requireAuth(async (user) => {
  const efRef = doc(db, "users", user.uid, "emergencyFund", "main");
  let current = 0;

  async function load() {
    const [efSnap, movesSnap] = await Promise.all([
      getDoc(efRef),
      getDocs(query(collection(db, "users", user.uid, "emergencyFundMoves"), orderBy("movedAt", "desc"), limit(10))),
    ]);
    const ef = efSnap.data() || {};
    const goal = Number(ef.goalAmount || 0);
    current = Number(ef.currentAmount || 0);
    const monthlyTarget = Number(ef.monthlyTarget || 0);
    const pct = goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
    const missing = Math.max(goal - current, 0);

    document.getElementById("ef-atual").textContent = formatBRL(current);
    document.getElementById("ef-meta").textContent = `meta: ${formatBRL(goal)}`;
    document.getElementById("ef-barra").style.width = `${pct}%`;
    document.getElementById("ef-detalhe").textContent =
      `${pct.toFixed(0)}% da meta · faltam ${formatBRL(missing)}` +
      (monthlyTarget > 0 ? ` · sugestão: guardar ${formatBRL(monthlyTarget)}/mês` : "");

    const moves = movesSnap.docs.map((d) => d.data());
    const list = document.getElementById("lista-moves");
    list.innerHTML = moves.length
      ? moves
          .map(
            (m) => `<div class="space-between text-sm">
          <span class="text-muted">${m.movedAt}</span>
          <span class="${Number(m.amount) < 0 ? "text-danger" : "text-primary"}">${formatBRL(m.amount)}</span>
        </div>`
          )
          .join("")
      : '<p class="text-sm text-muted">Nenhuma movimentação ainda.</p>';
  }

  document.getElementById("btn-usar-fixas").addEventListener("click", async () => {
    const snap = await getDocs(collection(db, "users", user.uid, "fixedExpenses"));
    const total = snap.docs
      .map((d) => d.data())
      .filter((f) => f.active !== false)
      .reduce((s, f) => s + Number(f.amount || 0), 0);
    document.getElementById("gastos-fixos").value = total;
  });

  document.getElementById("btn-calcular").addEventListener("click", async () => {
    const fixedExpenses = Number(document.getElementById("gastos-fixos").value || 0);
    const suggestion = suggestEmergencyFund({ monthlyFixedExpenses: fixedExpenses, currentAmount: current });
    await setDoc(efRef, { goalAmount: suggestion.goal, monthlyTarget: suggestion.monthlyTarget }, { merge: true });
    await load();
  });

  document.getElementById("form-move").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("valor-move");
    if (!input.value) return;
    const value = Number(input.value);
    await addDoc(collection(db, "users", user.uid, "emergencyFundMoves"), {
      amount: value,
      movedAt: todayISO(),
      createdAt: new Date().toISOString(),
    });
    await setDoc(efRef, { currentAmount: current + value }, { merge: true });
    input.value = "";
    await load();
  });

  await load();
});
