// =====================================================================
//  forms.js — construtor de formulários em janela (cadastrar e editar).
//  Descreva os campos e pronto: validação, dinheiro, chips, "Salvar" e erros
//  amigáveis já vêm prontos. Todas as páginas usam este arquivo.
//
//  formSheet({
//    title, values: { campo: valor }, submitLabel: "Salvar",
//    fields: [{ key, label, type, ... }],
//    onSubmit: async (valores, janela) => { ... },   // devolva false para manter aberta
//    onDelete: async (janela) => { ... },            // (opcional) mostra o botão "Apagar"
//  })
//
//  tipos de campo: text · area · money · rate (%) · int · select · chips · seg · date · switch · note
//  opções: required, optional, hint, full, placeholder, maxlength, min, max, options, when(valores)
// =====================================================================

import { icon } from "./icons.js";
import { openSheet, initMoneyInputs, toastErr, friendlyError, haptic, confirmDialog } from "./ui.js";
import { escapeHtml, formatNumber, parseMoney } from "./utils.js";

const optPairs = (o) => (o || []).map((x) => (Array.isArray(x) ? { value: x[0], label: x[1], icon: x[2] } : typeof x === "object" ? x : { value: x, label: String(x) }));

function controlHtml(f, v) {
  const id = `ff-${f.key}`;
  const ph = f.placeholder ? ` placeholder="${escapeHtml(f.placeholder)}"` : "";
  switch (f.type) {
    case "money": return `<div class="money-input"><input id="${id}" data-money${ph} value="${v === "" || v == null ? "" : formatNumber(v)}" /></div>`;
    case "rate": return `<div class="pct-input"><input id="${id}" data-money${ph || ' placeholder="Ex.: 1,9"'} value="${v === "" || v == null ? "" : formatNumber(v)}" /><i>%</i></div>`;
    case "int": return `<input id="${id}" type="number" inputmode="numeric"${f.min != null ? ` min="${f.min}"` : ""}${f.max != null ? ` max="${f.max}"` : ""}${ph} value="${v == null ? "" : v}" />`;
    case "date": return `<input id="${id}" type="date" value="${escapeHtml(v || "")}"${f.max ? ` max="${f.max}"` : ""} />`;
    case "area": return `<textarea id="${id}"${ph} maxlength="${f.maxlength || 500}">${escapeHtml(v || "")}</textarea>`;
    case "select": return `<select id="${id}">${optPairs(f.options).map((o) => `<option value="${escapeHtml(o.value)}" ${String(o.value) === String(v) ? "selected" : ""}>${escapeHtml(o.label)}</option>`).join("")}</select>`;
    case "chips": return `<div class="chips" id="${id}" data-group>${optPairs(f.options).map((o) => `<button type="button" class="chip ${String(o.value) === String(v) ? "active" : ""}" data-v="${escapeHtml(o.value)}">${o.icon ? icon(o.icon, { size: 16 }) : ""}${escapeHtml(o.label)}</button>`).join("")}</div>`;
    case "seg": return `<div class="seg" id="${id}" data-group style="width:100%;overflow-x:auto">${optPairs(f.options).map((o) => `<button type="button" class="${String(o.value) === String(v) ? "active" : ""}" data-v="${escapeHtml(o.value)}" style="flex:1;white-space:nowrap">${escapeHtml(o.label)}</button>`).join("")}</div>`;
    default: return `<input id="${id}" value="${escapeHtml(v ?? "")}" maxlength="${f.maxlength || 80}"${ph} autocomplete="off"${f.list ? ` list="${id}-list"` : ""} />${f.list ? `<datalist id="${id}-list">${f.list.map((x) => `<option value="${escapeHtml(x)}">`).join("")}</datalist>` : ""}`;
  }
}

function fieldHtml(f, v) {
  const cls = `field ${f.full || ["chips", "seg", "area", "switch", "note"].includes(f.type) ? "full" : ""}`;
  if (f.type === "note") return `<div class="${cls}" data-field="${f.key}">${f.html || ""}</div>`;
  if (f.type === "switch") return `<div class="${cls}" data-field="${f.key}"><label class="switch"><input type="checkbox" id="ff-${f.key}" ${v ? "checked" : ""} /><span class="track"></span><span class="txt">${escapeHtml(f.label)}</span></label>${f.hint ? `<span class="hint">${escapeHtml(f.hint)}</span>` : ""}</div>`;
  const label = f.label ? `<label class="label" for="ff-${f.key}">${escapeHtml(f.label)}${f.optional ? ' <span class="opt">(opcional)</span>' : ""}</label>` : "";
  return `<div class="${cls}" data-field="${f.key}">${label}${controlHtml(f, v)}${f.hint ? `<span class="hint">${escapeHtml(f.hint)}</span>` : ""}</div>`;
}

export function formSheet({ title, fields, values = {}, submitLabel = "Salvar", submitIcon = "check", onSubmit, onDelete = null, deleteLabel = "Apagar", intro = "", wide = false, className = "" }) {
  const state = {};
  for (const f of fields) {
    if (f.type === "chips" || f.type === "seg") state[f.key] = values[f.key] ?? f.default ?? optPairs(f.options)[0]?.value ?? "";
  }
  const initial = (f) => (f.type === "chips" || f.type === "seg" ? state[f.key] : values[f.key] ?? f.default ?? (f.type === "switch" ? false : ""));
  const s = openSheet({
    title, wide, className,
    html: `${intro ? `<p class="muted mb-3">${intro}</p>` : ""}<form class="form-grid" novalidate id="ff-form">${fields.map((f) => fieldHtml(f, initial(f))).join("")}</form>
      <div class="row nowrap mt-4 qa-save-row"><button class="btn btn-primary btn-lg grow" type="button" id="ff-save">${icon(submitIcon, { size: 20, stroke: 2.4 })} ${escapeHtml(submitLabel)}</button>${onDelete ? `<button class="btn btn-danger btn-lg" type="button" id="ff-del" aria-label="${escapeHtml(deleteLabel)}">${icon("trash", { size: 20 })}<span class="hide-sm"> ${escapeHtml(deleteLabel)}</span></button>` : ""}</div>`,
  });
  const root = s.el;
  initMoneyInputs(root);

  // chips e segmentados
  root.querySelectorAll("[data-group]").forEach((g) => {
    const key = g.id.replace(/^ff-/, "");
    g.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      state[key] = b.dataset.v;
      g.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
      haptic(6);
      applyWhen();
      fields.find((f) => f.key === key)?.onChange?.(state[key], api);
    });
  });

  const readLoose = () => {
    const out = {};
    for (const f of fields) {
      if (f.type === "note") continue;
      const el = root.querySelector(`#ff-${f.key}`);
      if (!el) continue;
      if (f.type === "chips" || f.type === "seg") out[f.key] = state[f.key];
      else if (f.type === "switch") out[f.key] = el.checked;
      else if (f.type === "money" || f.type === "rate") out[f.key] = el.value.trim() === "" ? null : parseMoney(el.value);
      else if (f.type === "int") out[f.key] = el.value === "" ? null : Number(el.value);
      else out[f.key] = el.value.trim();
    }
    return out;
  };
  const visible = (f, cur) => !f.when || !!f.when(cur);
  function applyWhen() {
    const cur = readLoose();
    for (const f of fields) root.querySelector(`[data-field="${f.key}"]`)?.classList.toggle("hidden", !visible(f, cur));
  }
  root.addEventListener("input", applyWhen);
  root.addEventListener("change", applyWhen);
  applyWhen();

  function validate() {
    const cur = readLoose();
    const out = {};
    let bad = null;
    const fail = (f, msg) => { const el = root.querySelector(`#ff-${f.key}`); el?.classList.add("invalid"); if (!bad) { bad = el; toastErr(msg); } };
    for (const f of fields) {
      if (f.type === "note" || !visible(f, cur)) continue;
      const v = cur[f.key];
      const el = root.querySelector(`#ff-${f.key}`);
      el?.classList.remove("invalid");
      if (f.type === "money" || f.type === "rate") {
        if (v == null) { if (f.required) fail(f, `Preencha “${f.label}”.`); out[f.key] = null; continue; }
        if (!Number.isFinite(v) || v < 0 || (f.required && !f.allowZero && v === 0)) { fail(f, `Confira o valor de “${f.label}”.`); continue; }
        if (f.max != null && v > f.max) { fail(f, `“${f.label}” não pode passar de ${formatNumber(f.max)}.`); continue; }
        out[f.key] = v;
      } else if (f.type === "int") {
        if (v == null || Number.isNaN(v)) { if (f.required) fail(f, `Preencha “${f.label}”.`); out[f.key] = null; continue; }
        if ((f.min != null && v < f.min) || (f.max != null && v > f.max) || !Number.isInteger(v)) { fail(f, `“${f.label}” deve ser um número entre ${f.min ?? 0} e ${f.max ?? "…"}.`); continue; }
        out[f.key] = v;
      } else if (f.type === "date") {
        if (!v && f.required) { fail(f, `Escolha a data em “${f.label}”.`); continue; }
        out[f.key] = v || null;
      } else if (f.type === "switch" || f.type === "chips" || f.type === "seg") out[f.key] = v;
      else {
        if (!v && f.required) { fail(f, `Preencha “${f.label}”.`); continue; }
        if (f.pattern && v && !f.pattern.test(v)) { fail(f, f.patternMsg || `Confira “${f.label}”.`); continue; }
        out[f.key] = v;
      }
    }
    if (bad) { bad.focus?.(); haptic(40); return null; }
    return out;
  }

  const api = {
    ...s, values: readLoose, set(key, value) {
      const f = fields.find((x) => x.key === key); const el = root.querySelector(`#ff-${key}`);
      if (!f || !el) return;
      if (f.type === "money" || f.type === "rate") el.value = value == null ? "" : formatNumber(value);
      else if (f.type === "switch") el.checked = !!value;
      else if (f.type === "chips" || f.type === "seg") { state[key] = value; el.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x.dataset.v === String(value))); }
      else el.value = value ?? "";
      applyWhen();
    },
  };

  const saveBtn = root.querySelector("#ff-save");
  const submit = async () => {
    const vals = validate();
    if (!vals) return;
    saveBtn.disabled = true;
    try { const r = await onSubmit(vals, api); if (r !== false) { haptic(16); s.close(); } }
    catch (e) { if (!e?.userMessage) console.error(e); toastErr(e?.userMessage || friendlyError(e)); }
    finally { saveBtn.disabled = false; }
  };
  saveBtn.addEventListener("click", submit);
  root.querySelector("#ff-form").addEventListener("submit", (e) => { e.preventDefault(); submit(); });
  root.querySelector("#ff-form").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") { e.preventDefault(); submit(); } });
  root.querySelector("#ff-del")?.addEventListener("click", async () => {
    try { const r = await onDelete(api); if (r !== false) s.close(); } catch (e) { console.error(e); toastErr(friendlyError(e)); }
  });
  setTimeout(() => root.querySelector("input:not([type=checkbox]):not([type=date]), select")?.focus({ preventScroll: true }), 380);
  return api;
}

/** Pergunta de confirmação para apagar algo (texto padrão já pronto). */
export const confirmDelete = (what, extra = "") => confirmDialog({ title: `Apagar ${what}?`, text: extra || "Essa ação não pode ser desfeita.", confirmLabel: "Apagar" });

// ---------- listas que várias janelas usam ----------
export const DAY_FIELD = (key = "dueDay", label = "Vence todo dia", optional = false) => ({ key, label, type: "int", min: 1, max: 31, placeholder: "Ex.: 10", optional, required: !optional });
export const BANKS = ["Nubank", "Inter", "Itaú", "Bradesco", "Santander", "Banco do Brasil", "Caixa", "C6 Bank", "PicPay", "Mercado Pago", "XP", "BTG Pactual", "Neon", "Will Bank", "Sicredi", "Sicoob"];
export const CARD_BRANDS = ["Visa", "Mastercard", "Elo", "Amex", "Hipercard", "Outra"];
