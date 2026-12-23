// =====================================================================
//  actions.js — fluxos que várias páginas usam: "Paguei" e "Apagar com desfazer".
// =====================================================================

import { payObligation, unpayById, remove, restore, deleteCompanyEntry, restoreCompanyEntry } from "./data.js";
import { openSheet, toastOk, toastErr, friendlyError, initMoneyInputs, requireMoney, celebrate, haptic, confirmDialog } from "./ui.js";
import { icon } from "./icons.js";
import { escapeHtml, formatBRL, formatDateShort, formatNumber } from "./utils.js";

/** Janela "Paguei": valor já preenchido (corrija se a conta veio diferente) e data de hoje. */
export function payDialog(uid, ob, { today, onDone } = {}) {
  const s = openSheet({
    title: ob.kind === "cartao" ? "Pagar fatura" : "Registrar pagamento",
    html: `<p class="muted mb-3">${escapeHtml(ob.title)}${ob.dueDate ? ` · vence ${formatDateShort(ob.dueDate, today)}` : ""}</p>
      <div class="form-grid">
        <div class="field full"><label class="label" for="pay-amount">Valor pago</label><div class="money-input"><input id="pay-amount" data-money value="${formatNumber(ob.amount)}" /></div>
          ${ob.kind === "fixa" || ob.kind === "ccusto" ? '<span class="hint">Se a conta veio com outro valor (luz, água...), corrija aqui.</span>' : ""}</div>
        <div class="field full"><label class="label" for="pay-date">Data do pagamento</label><input id="pay-date" type="date" value="${today}" /></div>
      </div>
      <button class="btn btn-primary btn-lg btn-block mt-3" id="pay-ok" type="button">${"Confirmar pagamento"}</button>`,
  });
  initMoneyInputs(s.el);
  const btn = s.el.querySelector("#pay-ok");
  btn.addEventListener("click", async () => {
    const amount = requireMoney(s.el.querySelector("#pay-amount"));
    const date = s.el.querySelector("#pay-date").value || today;
    if (amount == null) return;
    btn.disabled = true;
    try {
      const { paidOff } = await payObligation(uid, ob, { amount, date });
      s.close();
      haptic(20);
      if (paidOff) { celebrate(); toastOk(`Dívida “${ob.title}” quitada! 🎉`, { duration: 6000 }); }
      else toastOk(`Pago: ${ob.title} · ${formatBRL(amount)}`, { action: { label: "Desfazer", onClick: async () => { try { await unpayById(uid, ob.id); onDone?.(); } catch (e) { toastErr(friendlyError(e)); } } } });
      onDone?.();
    } catch (e) { console.error(e); btn.disabled = false; toastErr(friendlyError(e)); }
  });
  setTimeout(() => s.el.querySelector("#pay-amount")?.select(), 350);
}

export async function unpayFlow(uid, ob, { onDone } = {}) {
  const ok = await confirmDialog({ title: "Desfazer pagamento?", text: `O pagamento de “${ob.title}” será apagado do extrato e a conta volta a ficar em aberto.`, confirmLabel: "Desfazer", danger: false, iconName: "undo" });
  if (!ok) return;
  try { await unpayById(uid, ob.id); toastOk("Pagamento desfeito"); onDone?.(); } catch (e) { console.error(e); toastErr(friendlyError(e)); }
}

/** Apaga e oferece "Desfazer" por alguns segundos. */
export async function deleteWithUndo(uid, name, item, { label = "Item apagado", onDone } = {}) {
  const { id, ...data } = item;
  try {
    await remove(uid, name, id);
    onDone?.();
    toastOk(label, { action: { label: "Desfazer", onClick: async () => { try { await restore(uid, name, id, data); onDone?.(); } catch (e) { toastErr(friendlyError(e)); } } } });
  } catch (e) { console.error(e); toastErr(friendlyError(e)); }
}
export async function deleteCompanyEntryWithUndo(uid, companyId, entry, { onDone } = {}) {
  try {
    await deleteCompanyEntry(uid, companyId, entry);
    onDone?.();
    if (entry.paymentId) { toastOk("Pagamento desfeito"); return; }
    toastOk("Lançamento apagado", { action: { label: "Desfazer", onClick: async () => { try { await restoreCompanyEntry(uid, companyId, entry); onDone?.(); } catch (e) { toastErr(friendlyError(e)); } } } });
  } catch (e) { console.error(e); toastErr(friendlyError(e)); }
}

/** Gasto/renda gerado por um "Paguei" precisa desfazer o pagamento (e não só apagar a linha). */
export async function deleteExpenseSmart(uid, expense, { onDone } = {}) {
  if (expense.paymentId) {
    const ok = await confirmDialog({ title: "Desfazer este pagamento?", text: "Esse lançamento nasceu de um “Paguei”. Apagá-lo desfaz o pagamento e a conta volta a ficar em aberto.", confirmLabel: "Desfazer pagamento", danger: false, iconName: "undo" });
    if (!ok) return;
    try { await unpayById(uid, expense.paymentId); toastOk("Pagamento desfeito"); onDone?.(); } catch (e) { console.error(e); toastErr(friendlyError(e)); }
    return;
  }
  return deleteWithUndo(uid, "expenses", expense, { label: "Gasto apagado", onDone });
}

/**
 * Liga os botões de uma lista (data-act="pay|unpay|edit|del|…") a funções da página.
 * O botão "⋯" (celular) abre uma janelinha com as mesmas ações da linha.
 *   bindRowActions(el, { pay: (id, row) => …, del: (id, row) => … })
 */
export function bindRowActions(root, handlers = {}) {
  root.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-act]");
    if (!btn || !root.contains(btn)) return;
    const row = btn.closest("[data-id]");
    const id = row?.dataset.id;
    if (!id) return;
    const act = btn.dataset.act;
    if (act === "more") {
      const items = [...row.querySelectorAll(".hide-narrow[data-act]")];
      if (!items.length) return;
      const s = openSheet({
        title: row.querySelector(".main-txt b")?.textContent || "Ações",
        html: `<div class="row-menu">${items.map((b) => `<button class="btn ${b.dataset.act === "del" ? "btn-danger" : "btn-secondary"} btn-lg" type="button" data-do="${b.dataset.act}">${b.innerHTML} ${escapeHtml(b.getAttribute("aria-label") || "")}</button>`).join("")}</div>`,
      });
      s.el.addEventListener("click", (e2) => {
        const b2 = e2.target.closest("[data-do]");
        if (!b2) return;
        s.close();
        setTimeout(() => handlers[b2.dataset.do]?.(id, row), 120);
      });
      return;
    }
    handlers[act]?.(id, row, btn);
  });
}
