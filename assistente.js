import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { askAI } from "./ai-client.js";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const SUGGESTIONS = [
  "Como posso melhorar minha gestão de dívidas esse mês?",
  "Quanto eu deveria guardar pra minha reserva de emergência?",
  "Dá pra eu fazer uma compra parcelada de R$ 500 esse mês?",
];

requireAuth(async (user) => {
  const container = document.getElementById("mensagens");
  let messages = [];

  function renderMessages() {
    if (messages.length === 0) {
      container.innerHTML =
        '<p class="text-sm text-muted mb-2">Experimente perguntar:</p>' +
        SUGGESTIONS.map((s) => `<button class="card suggestion text-sm">${s}</button>`).join("");
      container.querySelectorAll(".suggestion").forEach((btn) =>
        btn.addEventListener("click", () => {
          document.getElementById("chat-input").value = btn.textContent;
        })
      );
      return;
    }
    container.innerHTML = messages
      .map((m) => `<div class="chat-bubble ${m.role}">${escapeHtml(m.content)}</div>`)
      .join("");
    container.scrollTop = container.scrollHeight;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  async function loadHistory() {
    const snap = await getDocs(
      query(
        collection(db, "users", user.uid, "aiMessages"),
        where("context", "==", "pessoal"),
        orderBy("createdAt", "asc"),
        limit(50)
      )
    );
    messages = snap.docs.map((d) => d.data());
    renderMessages();
  }

  document.getElementById("chat-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("chat-input");
    const question = input.value.trim();
    if (!question) return;
    input.value = "";
    messages.push({ role: "user", content: question });
    renderMessages();

    const thinking = document.createElement("div");
    thinking.className = "card text-sm text-muted";
    thinking.style.width = "fit-content";
    thinking.textContent = "Pensando...";
    container.appendChild(thinking);
    container.scrollTop = container.scrollHeight;

    try {
      const reply = await askAI("pessoal", question);
      messages.push({ role: "assistant", content: reply });
    } catch {
      messages.push({ role: "assistant", content: "Não consegui falar com a IA agora." });
    }
    renderMessages();
  });

  await loadHistory();
});
