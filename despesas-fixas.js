import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { formatBRL } from "./finance.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

requireAuth(async (user) => {
  const col = collection(db, "users", user.uid, "fixedExpenses");
  let fixas = [];

  async function load() {
    const snap = await getDocs(col);
    fixas = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    fixas.sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99));
    render();
  }

  function render() {
    const totalAtivas = fixas
      .filter((f) => f.active !== false)
      .reduce((s, f) => s + Number(f.amount || 0), 0);
    document.getElementById("total-fixas").textContent = formatBRL(totalAtivas);

    const list = document.getElementById("lista-fixas");
    if (fixas.length === 0) {
      list.innerHTML = '<p class="text-muted text-sm">Nenhuma despesa fixa cadastrada ainda.</p>';
      return;
    }
    list.innerHTML = fixas
      .map(
        (f) => `
      <div class="card space-between" data-id="${f.id}">
        <div>
          <p style="font-weight:500">${escapeHtml(f.description)} ${f.active === false ? '<span class="text-xs text-muted">(pausada)</span>' : ""}</p>
          <p class="text-sm text-muted">
            ${escapeHtml(f.category || "geral")} · ${formatBRL(f.amount)}
            ${f.dueDay ? ` · vence dia ${f.dueDay}` : ""}
          </p>
        </div>
        <div class="row" style="flex-shrink:0">
          <button class="btn btn-secondary btn-pausar" data-id="${f.id}">${f.active === false ? "Reativar" : "Pausar"}</button>
          <button class="btn btn-danger btn-excluir" data-id="${f.id}">Excluir</button>
        </div>
      </div>`
      )
      .join("");

    list.querySelectorAll(".btn-pausar").forEach((btn) =>
      btn.addEventListener("click", () => togglePausa(btn.dataset.id))
    );
    list.querySelectorAll(".btn-excluir").forEach((btn) =>
      btn.addEventListener("click", () => remover(btn.dataset.id))
    );
  }

  async function togglePausa(id) {
    const f = fixas.find((x) => x.id === id);
    await updateDoc(doc(db, "users", user.uid, "fixedExpenses", id), { active: f.active === false });
    await load();
  }

  async function remover(id) {
    if (!confirm("Excluir esta despesa fixa?")) return;
    await deleteDoc(doc(db, "users", user.uid, "fixedExpenses", id));
    await load();
  }

  const form = document.getElementById("form-fixa");
  document.getElementById("btn-nova").addEventListener("click", () => form.classList.toggle("hidden"));
  document.getElementById("btn-cancelar").addEventListener("click", () => form.classList.add("hidden"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    await addDoc(col, {
      description: document.getElementById("f-desc").value,
      category: document.getElementById("f-categoria").value || "geral",
      amount: Number(document.getElementById("f-valor").value || 0),
      dueDay: document.getElementById("f-dia").value ? Number(document.getElementById("f-dia").value) : null,
      active: true,
      createdAt: new Date().toISOString(),
    });
    form.reset();
    form.classList.add("hidden");
    await load();
  });

  await load();
});
