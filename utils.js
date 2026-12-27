// =====================================================================
//  utils.js — funções pequenas e puras usadas pelo app inteiro.
//  Nada aqui fala com o Firebase. Se algo "calcula errado" um valor,
//  uma data ou um texto, o conserto quase sempre é aqui.
// =====================================================================

// ---------- DINHEIRO ----------

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const NUM2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Lê um valor digitado no padrão brasileiro. "10,50" → 10.5 · "1.250,90" → 1250.9 · "R$ 30" → 30.
 *  Devolve NaN quando não dá pra entender (o formulário avisa o usuário). */
export function parseMoney(input) {
  if (typeof input === "number") return Number.isFinite(input) ? input : NaN;
  if (input == null) return NaN;
  let s = String(input).trim().replace(/R\$|\s|\u00a0/g, "");
  if (!s) return NaN;
  let neg = false;
  if (s.startsWith("-")) { neg = true; s = s.slice(1); }
  else if (s.startsWith("(") && s.endsWith(")")) { neg = true; s = s.slice(1, -1); }
  else if (s.startsWith("+")) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) return NaN;

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let intPart;
  let decPart = "";

  if (lastComma >= 0 && lastDot >= 0) {
    const decSep = lastComma > lastDot ? "," : ".";
    const thouSep = decSep === "," ? "." : ",";
    const idx = s.lastIndexOf(decSep);
    intPart = s.slice(0, idx).split(thouSep).join("");
    decPart = s.slice(idx + 1);
    if (intPart.includes(decSep)) return NaN;
  } else if (lastComma >= 0) {
    const parts = s.split(",");
    if (parts.length === 2) { intPart = parts[0]; decPart = parts[1]; }
    else if (/^\d{1,3}(,\d{3})+$/.test(s)) intPart = parts.join("");
    else return NaN;
  } else if (lastDot >= 0) {
    const parts = s.split(".");
    if (parts.length === 2) {
      // "1.250" no Brasil é mil duzentos e cinquenta; "10.5" e "10.50" são decimais.
      if (parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3 && parts[0] !== "0") intPart = parts[0] + parts[1];
      else { intPart = parts[0]; decPart = parts[1]; }
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) intPart = parts.join("");
    else return NaN;
  } else {
    intPart = s;
  }
  if (intPart === "") intPart = "0";
  if (!/^\d+$/.test(intPart) || (decPart && !/^\d+$/.test(decPart))) return NaN;
  const n = Number(intPart + (decPart ? "." + decPart : ""));
  if (!Number.isFinite(n)) return NaN;
  return neg ? -n : n;
}

/** Arredonda para centavos (evita 0.1 + 0.2 = 0.30000000000000004 aparecendo na tela). */
export function roundMoney(v) {
  return Math.round((Number(v) + Number.EPSILON) * 100) / 100;
}

/** "R$ 1.234,56". Com {sign:true} mostra + nas entradas. */
export function formatBRL(value, { sign = false } = {}) {
  const v = Number(value);
  const n = Number.isFinite(v) ? v : 0;
  const s = BRL.format(Math.abs(n) < 0.005 ? 0 : n);
  return sign && n > 0.004 ? "+" + s : s;
}

/** "1.234,56" (sem R$) — para preencher campos de formulário. */
export function formatNumber(value) {
  const v = Number(value);
  return NUM2.format(Number.isFinite(v) ? v : 0);
}

/** "R$ 1,2 mil" — para rótulos pequenos de gráficos. */
export function formatCompact(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1e3) return `${(n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return Math.round(n).toLocaleString("pt-BR");
}

export function formatPct(value, digits = 0) {
  const n = Number(value);
  return (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + "%";
}

export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
export const sum = (arr, fn = (x) => x) => arr.reduce((s, x) => s + (Number(fn(x)) || 0), 0);

// ---------- DATAS (sempre no horário LOCAL do aparelho) ----------
// Antes o app usava toISOString(), que é UTC: depois das 21h (Brasília) o "hoje"
// virava "amanhã" e o gasto caía no dia errado. Tudo aqui usa o relógio local.

export const pad2 = (n) => String(n).padStart(2, "0");

export function toISODate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
export const todayISO = (now = new Date()) => toISODate(now);

/** "2026-12-23" → Date ao meio-dia local (meio-dia evita erros de fuso/horário de verão). */
export function fromISO(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}
/** "2026-12" a partir de uma data ISO ou de um Date. */
export function monthKey(x = new Date()) {
  if (typeof x === "string") return x.slice(0, 7);
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}`;
}
export function addMonths(key, n) {
  const [y, m] = key.split("-").map(Number);
  return monthKey(new Date(y, m - 1 + n, 1, 12));
}
export function daysInMonth(key) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}
export const monthStart = (key) => `${key}-01`;
export const monthEnd = (key) => `${key}-${pad2(daysInMonth(key))}`;
/** Dia de vencimento "31" em fevereiro vira 28/29. */
export function clampDay(key, day) {
  return `${key}-${pad2(clamp(Math.round(Number(day) || 1), 1, daysInMonth(key)))}`;
}
export function addDays(iso, n) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
/** Diferença em dias: a − b. */
export function diffDays(aIso, bIso) {
  return Math.round((fromISO(aIso).getTime() - fromISO(bIso).getTime()) / 86400000);
}
export function dayOfMonth(iso) { return Number(String(iso).slice(8, 10)); }
export function daysLeftInMonth(todayIso) {
  const key = monthKey(todayIso);
  return Math.max(daysInMonth(key) - dayOfMonth(todayIso) + 1, 1);
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const WEEKDAYS_LONG = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function monthLabel(key, { short = false, withYear = true } = {}) {
  const [y, m] = key.split("-").map(Number);
  if (short) return `${MONTHS_SHORT[m - 1]}${withYear ? "/" + String(y).slice(2) : ""}`;
  return `${cap(MONTHS[m - 1])}${withYear ? " de " + y : ""}`;
}
export function formatDateBR(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
/** "23 dez" (e o ano quando não é o ano atual). */
export function formatDateShort(iso, todayIso = todayISO()) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  const base = `${d} ${MONTHS_SHORT[m - 1]}`;
  return String(y) === todayIso.slice(0, 4) ? base : `${base} ${y}`;
}
export function weekdayOf(iso) { return fromISO(iso).getDay(); }
/** "hoje", "amanhã", "ontem", "em 3 dias", "há 2 dias". */
export function relativeDay(iso, todayIso = todayISO()) {
  const n = diffDays(iso, todayIso);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n === -1) return "ontem";
  return n > 0 ? `em ${n} dias` : `há ${-n} dias`;
}
export function greetingFor(hour) {
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

// ---------- TEXTO ----------

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export function normalizeText(s) {
  return String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
export function slugify(name) {
  return normalizeText(name).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "empresa";
}
export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
export function firstName(name) { return String(name || "").trim().split(/\s+/)[0] || ""; }
export function uid() { return Math.random().toString(36).slice(2, 10); }
export function debounce(fn, ms = 200) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
export function plural(n, one, many) { return n === 1 ? one : many; }

// ---------- ARQUIVOS (backup e exportação) ----------

function csvCell(v) {
  if (v == null) return "";
  if (typeof v === "number") return String(v).replace(".", ",");
  const s = String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** CSV no formato que o Excel brasileiro abre direto (separador ; e acentos certos). */
export function toCSV(rows, columns) {
  const head = columns.map((c) => csvCell(c.label)).join(";");
  const body = rows.map((r) => columns.map((c) => csvCell(c.get ? c.get(r) : r[c.key])).join(";"));
  return "\ufeff" + [head, ...body].join("\r\n");
}
export function downloadFile(filename, text, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------- SEGURANÇA LOCAL (PIN) ----------

export async function sha256Hex(text) {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
