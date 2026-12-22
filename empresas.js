import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { formatBRL, slugify } from "./finance.js";
import { collection, addDoc, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

requireAuth(async (user) => {
  const col = collection(db, "users", user.uid, "companies");

  async function load() {
    const snap = await getDocs(col);
    const companies = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const list = document.getElementById("lista-empresas");
    list.innerHTML = companies.length
      ? companies
          .map(
            (c) => `
        <a href="empresa.html?slug=${encodeURIComponent(c.slug)}" class="card">
          <p style="font-weight:500">${c.name}</p>
          <p class="text-sm text-muted">Capital de giro: ${formatBRL(c.workingCapital || 0)}</p>
        </a>`
          )
          .join("")
      : '<p class="text-muted text-sm">Nenhuma empresa cadastrada ainda.</p>';
  }

  const form = document.getElementById("form-empresa");
  document.getElementById("btn-nova").addEventListener("click", () => form.classList.toggle("hidden"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("nome-empresa").value;
    if (!name) return;
    await addDoc(col, {
      name,
      slug: slugify(name),
      workingCapital: 0,
      createdAt: new Date().toISOString(),
    });
    document.getElementById("nome-empresa").value = "";
    form.classList.add("hidden");
    await load();
  });

  await load();
});
