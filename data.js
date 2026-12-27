// =====================================================================
//  data.js — TODA a conversa com o banco (Firestore) fica aqui.
//  As páginas chamam estas funções em vez de falar direto com o Firebase.
//  Caminho dos dados:  users/{seu-id}/{coleção}/{documento}
// =====================================================================

import { db } from "./firebase-config.js";
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, query, where, writeBatch, increment,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { addMonths, monthEnd, monthKey, monthStart, roundMoney, todayISO } from "./utils.js";
import { buildObligations } from "./finance.js";

const arr = (x) => [].concat(x);
export const col = (uid, ...path) => collection(db, "users", uid, ...path);
export const ref = (uid, ...path) => doc(db, "users", uid, ...path);
const withId = (d) => ({ id: d.id, ...d.data() });
const nowISO = () => new Date().toISOString();

/** Remove campos "undefined" (o Firestore recusa) e barra números inválidos. */
function clean(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (typeof v === "number" && !Number.isFinite(v)) throw new Error(`Valor inválido no campo "${k}"`);
    out[k] = v;
  }
  return out;
}

// ---------- avisos entre páginas ----------
export function changed(kind, detail = {}) { window.dispatchEvent(new CustomEvent("gf:data-changed", { detail: { kind, ...detail } })); }
export function onChanged(fn) { window.addEventListener("gf:data-changed", fn); return () => window.removeEventListener("gf:data-changed", fn); }

// ---------- leitura ----------
export async function list(uid, name) { return (await getDocs(col(uid, ...arr(name)))).docs.map(withId); }
export async function listRange(uid, name, field, from, to) {
  const q = query(col(uid, ...arr(name)), where(field, ">=", from), where(field, "<=", to));
  return (await getDocs(q)).docs.map(withId);
}
export async function listWhere(uid, name, field, op, value) {
  return (await getDocs(query(col(uid, ...arr(name)), where(field, op, value)))).docs.map(withId);
}
export async function getOne(uid, ...path) { const s = await getDoc(ref(uid, ...path)); return s.exists() ? withId(s) : null; }

export async function getProfile(uid) { const s = await getDoc(ref(uid)); return s.exists() ? s.data() : {}; }
export async function saveProfile(uid, patchObj) { await setDoc(ref(uid), clean(patchObj), { merge: true }); changed("profile"); }
/** Garante que o documento do usuário existe (ex.: primeiro login com Google). */
export async function ensureProfile(uid, fullName = "") {
  const s = await getDoc(ref(uid));
  if (s.exists()) return s.data();
  const data = { fullName, monthlyIncome: 0, monthEndGoal: 0, notifDailyEnabled: true, notifDailyTime: "20:00", fcmTokens: [], trackingSince: todayISO(), createdAt: nowISO() };
  await setDoc(ref(uid), data, { merge: true });
  return data;
}

export async function loadMonth(uid, key) {
  const [expenses, incomes] = await Promise.all([
    listRange(uid, "expenses", "spentAt", monthStart(key), monthEnd(key)),
    listRange(uid, "incomes", "receivedAt", monthStart(key), monthEnd(key)),
  ]);
  return { expenses, incomes };
}

export async function loadPayments(uid, months) {
  const [a, b] = await Promise.all([
    getDocs(query(col(uid, "payments"), where("month", "in", months))),
    getDocs(query(col(uid, "payments"), where("kind", "==", "cartao"))), // faturas pagas liberam limite em qualquer mês
  ]);
  const map = {};
  for (const d of [...a.docs, ...b.docs]) map[d.id] = withId(d);
  return map;
}

/** Tudo o que "planeja" o mês: dívidas, despesas fixas, cartões, reserva e empresas. */
export async function loadPlan(uid, { months }) {
  const [debts, fixedExpenses, cards, purchases, ef, companies, payments] = await Promise.all([
    list(uid, "debts"), list(uid, "fixedExpenses"), list(uid, "creditCards"), list(uid, "cardPurchases"),
    getDoc(ref(uid, "emergencyFund", "main")), list(uid, "companies"), loadPayments(uid, months),
  ]);
  const companyCosts = (await Promise.all(companies.map(async (c) => (await list(uid, ["companies", c.id, "fixedCosts"])).map((cost) => ({ company: c, cost }))))).flat();
  return { debts, fixedExpenses, cards, purchases, emergency: ef.exists() ? ef.data() : null, companies, companyCosts, payments };
}

/** Data a partir da qual o app acompanha os pagamentos (evita acusar "atraso" em contas antigas). */
export async function ensureTracking(uid, profile, today = todayISO()) {
  if (profile.trackingSince) return profile.trackingSince;
  try { await setDoc(ref(uid), { trackingSince: today }, { merge: true }); } catch { /* sem permissão: usa só nesta sessão */ }
  profile.trackingSince = today;
  return today;
}

/**
 * Carrega o necessário para calcular vencimentos: perfil + plano (dívidas, fixas, cartões...)
 * e devolve `obligations(mês)` já com as regras de "anterior ao app".
 */
export async function loadContext(uid, today, { before = 1, after = 1 } = {}) {
  const cur = monthKey(today);
  const months = [];
  for (let i = -before; i <= after; i++) months.push(addMonths(cur, i));
  const [profile, plan] = await Promise.all([getProfile(uid), loadPlan(uid, { months })]);
  const trackingSince = await ensureTracking(uid, profile, today);
  const obligations = (month, { companies = true } = {}) => buildObligations({
    month, today, trackingSince, fixedExpenses: plan.fixedExpenses, debts: plan.debts, cards: plan.cards, purchases: plan.purchases,
    payments: plan.payments, companyCosts: companies ? plan.companyCosts : [],
  });
  return { profile, plan, trackingSince, months, obligations };
}

// ---------- escrita simples ----------
export async function create(uid, name, data, kind = arr(name)[0]) {
  const r = await addDoc(col(uid, ...arr(name)), clean({ ...data, createdAt: data.createdAt || nowISO() }));
  changed(kind);
  return r.id;
}
export async function patch(uid, name, id, data, kind = arr(name)[0]) { await updateDoc(ref(uid, ...arr(name), id), clean(data)); changed(kind); }
export async function remove(uid, name, id, kind = arr(name)[0]) { await deleteDoc(ref(uid, ...arr(name), id)); changed(kind); }
export async function restore(uid, name, id, data, kind = arr(name)[0]) { await setDoc(ref(uid, ...arr(name), id), clean(data)); changed(kind); }

export const addExpense = (uid, { amount, category, description = "", date, extra = {} }) =>
  create(uid, "expenses", { amount: roundMoney(amount), category: category || "Outros", description, spentAt: date, ...extra });
export const addIncome = (uid, { amount, description = "", date, recurring = false, extra = {} }) =>
  create(uid, "incomes", { amount: roundMoney(amount), description, receivedAt: date, recurring, ...extra });

// ---------- "Paguei" (despesa fixa, parcela de dívida, fatura, custo da empresa) ----------

/**
 * Marca um vencimento como pago. Cria (numa única operação, tudo-ou-nada):
 *  • o registro do pagamento (id fixo → nunca duplica no mesmo mês),
 *  • o lançamento da saída de dinheiro (no extrato, ou no extrato da empresa),
 *  • e, para dívida, atualiza o saldo devedor.
 */
export async function payObligation(uid, ob, { amount, date }) {
  const value = roundMoney(amount);
  const batch = writeBatch(db);
  const now = nowISO();
  const base = { kind: ob.kind, refId: ob.refId, month: ob.month, amount: value, paidAt: date, createdAt: now };
  let paidOff = false;

  if (ob.kind === "ccusto") {
    const [companyId] = ob.refId.split("~");
    const eref = doc(col(uid, "companies", companyId, "entries"));
    batch.set(eref, clean({ type: "despesa", description: ob.title, category: ob.category || "Outro", amount: value, entryDate: date, source: "ccusto", refId: ob.refId, paymentId: ob.id, createdAt: now }));
    batch.set(ref(uid, "payments", ob.id), clean({ ...base, companyId, entryPath: eref.path }));
  } else {
    const eref = doc(col(uid, "expenses"));
    const category = ob.kind === "divida" ? "Dívidas" : ob.kind === "cartao" ? "Cartão de crédito" : ob.category;
    // pagamento EXTRA de dívida: sai do orçamento do dia a dia (não tem "source") e não conta como parcela
    batch.set(eref, clean({ description: ob.title, amount: value, category, spentAt: date, source: ob.extra ? undefined : ob.kind, refId: ob.refId, paymentId: ob.id, createdAt: now }));
    batch.set(ref(uid, "payments", ob.id), clean({ ...base, extra: ob.extra ? true : undefined, entryPath: eref.path, closeMonth: ob.closeMonth }));
    if (ob.kind === "divida") {
      const d = ob.source;
      const left = roundMoney((Number(d.remaining_amount) || 0) - value);
      paidOff = left <= 0.004;
      batch.update(ref(uid, "debts", d.id), { remaining_amount: increment(-value), installments_paid: increment(ob.extra ? 0 : 1), status: paidOff ? "quitada" : "em_aberto" });
    }
  }
  await batch.commit();
  changed("payment", { kind: ob.kind });
  return { paidOff };
}

/** Desfaz um "Paguei": apaga o pagamento e o lançamento, e devolve o saldo da dívida. */
export async function unpayById(uid, paymentId) {
  const snap = await getDoc(ref(uid, "payments", paymentId));
  if (!snap.exists()) return null;
  const pay = snap.data();
  const batch = writeBatch(db);
  if (pay.entryPath) batch.delete(doc(db, ...pay.entryPath.split("/")));
  if (pay.kind === "divida") {
    const dref = ref(uid, "debts", pay.refId);
    if ((await getDoc(dref)).exists()) batch.update(dref, { remaining_amount: increment(Number(pay.amount) || 0), installments_paid: increment(pay.extra ? 0 : -1), status: "em_aberto" });
  }
  batch.delete(ref(uid, "payments", paymentId));
  await batch.commit();
  changed("payment", { kind: pay.kind });
  return pay;
}

// ---------- empresas ----------
export async function addCompanyEntry(uid, company, e) {
  const batch = writeBatch(db);
  const now = nowISO();
  const eref = doc(col(uid, "companies", company.id, "entries"));
  const data = {
    type: e.type, description: e.description, category: e.category || "Outro", amount: roundMoney(e.amount), entryDate: e.date, createdAt: now,
    materialCost: e.type === "receita" && e.materialCost > 0 ? roundMoney(e.materialCost) : undefined,
    client: e.client || undefined, paid: e.paid === false ? false : undefined,
    clientPhone: e.paid === false && e.clientPhone ? String(e.clientPhone).replace(/\D/g, "") : undefined,
    partnerId: e.type === "retirada_socio" && e.partnerId ? e.partnerId : undefined,
  };
  if (e.personal && (e.type === "retirada_socio" || e.type === "salario")) {
    const iref = doc(col(uid, "incomes"));
    batch.set(iref, clean({ description: `${company.name}: ${e.description}`, amount: roundMoney(e.amount), recurring: false, receivedAt: e.date, source: "empresa", companyId: company.id, createdAt: now }));
    data.personalIncomeId = iref.id;
    data.countsAsPersonalIncome = true;
  }
  batch.set(eref, clean(data));
  await batch.commit();
  changed("companyEntry", { companyId: company.id });
  return eref.id;
}
export async function deleteCompanyEntry(uid, companyId, entry) {
  if (entry.paymentId) return unpayById(uid, entry.paymentId); // custo fixo pago: desfaz o pagamento junto
  const batch = writeBatch(db);
  batch.delete(ref(uid, "companies", companyId, "entries", entry.id));
  if (entry.personalIncomeId) batch.delete(ref(uid, "incomes", entry.personalIncomeId));
  await batch.commit();
  changed("companyEntry", { companyId });
}
export async function restoreCompanyEntry(uid, companyId, entry) {
  const { id, ...data } = entry;
  const batch = writeBatch(db);
  batch.set(ref(uid, "companies", companyId, "entries", id), clean(data));
  if (entry.personalIncomeId) batch.set(ref(uid, "incomes", entry.personalIncomeId), clean({ description: `${data.description}`, amount: data.amount, recurring: false, receivedAt: data.entryDate, source: "empresa", companyId, createdAt: data.createdAt }));
  await batch.commit();
  changed("companyEntry", { companyId });
}

// ---------- backup ----------
export async function exportAll(uid) {
  const names = ["expenses", "incomes", "debts", "fixedExpenses", "creditCards", "cardPurchases", "payments", "emergencyFundMoves", "goals", "aiMessages"];
  const out = { exportedAt: nowISO(), app: "Gestão PRO", profile: { ...(await getProfile(uid)), fcmTokens: undefined } };
  const lists = await Promise.all(names.map((n) => list(uid, n)));
  names.forEach((n, i) => { out[n] = lists[i]; });
  out.emergencyFund = await getOne(uid, "emergencyFund", "main");
  out.companies = await Promise.all((await list(uid, "companies")).map(async (c) => ({ ...c, entries: await list(uid, ["companies", c.id, "entries"]), partners: await list(uid, ["companies", c.id, "partners"]), fixedCosts: await list(uid, ["companies", c.id, "fixedCosts"]) })));
  return out;
}

// ---------- empresas no menu (cache rápido) ----------
const CO_KEY = (uid) => "gf.companies." + uid;
export function cachedCompanies(uid) {
  try { return JSON.parse(localStorage.getItem(CO_KEY(uid)) || "[]"); } catch { return []; }
}
export async function companiesForNav(uid) {
  const fresh = async () => {
    const items = (await list(uid, "companies")).map((c) => ({ id: c.id, name: c.name, slug: c.slug })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    try { localStorage.setItem(CO_KEY(uid), JSON.stringify(items)); } catch { /* ok */ }
    return items;
  };
  return { cached: cachedCompanies(uid), fresh };
}

// ---------- meses diferentes do atual (agenda, despesas fixas) ----------
/** Garante que os pagamentos do mês escolhido estejam carregados no contexto. */
export async function ensureMonthPayments(uid, ctx, month) {
  ctx.loaded = ctx.loaded || new Set(ctx.months);
  if (ctx.loaded.has(month)) return;
  Object.assign(ctx.plan.payments, await loadPayments(uid, [month]));
  ctx.loaded.add(month);
}

// ---------- reserva de emergência ----------
/** Guarda (+) ou retira (−) dinheiro da reserva: cria o movimento e atualiza o saldo, tudo junto. */
export async function moveFund(uid, { type, amount, note = "", date }) {
  const value = roundMoney(amount);
  const batch = writeBatch(db);
  const mref = doc(col(uid, "emergencyFundMoves"));
  batch.set(mref, clean({ type, amount: value, note, date, createdAt: nowISO() }));
  batch.set(ref(uid, "emergencyFund", "main"), { currentAmount: increment(type === "deposito" ? value : -value), updatedAt: nowISO() }, { merge: true });
  await batch.commit();
  changed("emergencyFund");
  return mref.id;
}
export async function undoFundMove(uid, move) {
  const batch = writeBatch(db);
  batch.delete(ref(uid, "emergencyFundMoves", move.id));
  batch.set(ref(uid, "emergencyFund", "main"), { currentAmount: increment(move.type === "deposito" ? -Number(move.amount) : Number(move.amount)) }, { merge: true });
  await batch.commit();
  changed("emergencyFund");
}
export async function saveFund(uid, data) { await setDoc(ref(uid, "emergencyFund", "main"), clean(data), { merge: true }); changed("emergencyFund"); }

// ---------- empresas ----------
/** Edita um lançamento da empresa (e a renda pessoal ligada a ele, se houver). */
export async function updateCompanyEntry(uid, companyId, entry, changes) {
  const batch = writeBatch(db);
  batch.update(ref(uid, "companies", companyId, "entries", entry.id), clean(changes));
  if (entry.personalIncomeId) {
    batch.update(ref(uid, "incomes", entry.personalIncomeId), clean({
      amount: changes.amount ?? entry.amount, receivedAt: changes.entryDate ?? entry.entryDate,
    }));
  }
  await batch.commit();
  changed("companyEntry", { companyId });
}
/** "Recebi": o cliente pagou um serviço que estava fiado. */
export async function receiveEntry(uid, companyId, entry, { date, amount }) {
  await updateDoc(ref(uid, "companies", companyId, "entries", entry.id), clean({ paid: true, paidAt: date, amount: roundMoney(amount ?? entry.amount) }));
  changed("companyEntry", { companyId });
}
export async function unreceiveEntry(uid, companyId, entry) {
  await updateDoc(ref(uid, "companies", companyId, "entries", entry.id), { paid: false, paidAt: null });
  changed("companyEntry", { companyId });
}
/** Entradas dos meses [from..to] (por data) + todas as que ainda estão "a receber" + recebidas nesse período. */
export async function loadCompanyRange(uid, companyId, fromMonth, toMonth) {
  const path = ["companies", companyId, "entries"];
  const a = monthStart(fromMonth), b = monthEnd(toMonth);
  const [inRange, open, paidNow] = await Promise.all([
    listRange(uid, path, "entryDate", a, b),
    getDocs(query(col(uid, ...path), where("paid", "==", false))).then((r) => r.docs.map(withId)),
    // recebidos neste período mas lançados antes (fiado antigo que foi pago agora)
    getDocs(query(col(uid, ...path), where("paidAt", ">=", a), where("paidAt", "<=", b))).then((r) => r.docs.map(withId)).catch(() => []),
  ]);
  const map = new Map();
  for (const e of [...inRange, ...open, ...paidNow]) map.set(e.id, e);
  return [...map.values()];
}
export const loadCompanyEntries = (uid, companyId, month) => loadCompanyRange(uid, companyId, month, month);
export async function loadCompanyBundle(uid, company, month) {
  const [entries, fixedCosts, partners] = await Promise.all([
    loadCompanyEntries(uid, company.id, month), list(uid, ["companies", company.id, "fixedCosts"]), list(uid, ["companies", company.id, "partners"]),
  ]);
  return { entries, fixedCosts, partners };
}

/** Apaga a empresa com tudo dentro (lançamentos, custos fixos, sócios, pagamentos e rendas ligadas). */
export async function deleteCompanyAll(uid, company) {
  const killDocs = async (docs) => {
    for (let i = 0; i < docs.length; i += 400) {
      const b = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
      await b.commit();
    }
  };
  for (const sub of ["entries", "partners", "fixedCosts"]) await killDocs((await getDocs(col(uid, "companies", company.id, sub))).docs);
  await killDocs((await getDocs(query(col(uid, "payments"), where("companyId", "==", company.id)))).docs);
  await killDocs((await getDocs(query(col(uid, "incomes"), where("companyId", "==", company.id)))).docs);
  await deleteDoc(ref(uid, "companies", company.id));
  changed("companies");
  changed("all");
}

// ---------- apagar tudo (zona de perigo em Configurações) ----------
export async function wipeAll(uid) {
  const killList = async (path) => {
    const docs = (await getDocs(col(uid, ...path))).docs;
    for (let i = 0; i < docs.length; i += 400) {
      const b = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
      await b.commit();
    }
    return docs;
  };
  const flat = ["expenses", "incomes", "debts", "fixedExpenses", "creditCards", "cardPurchases", "payments", "emergencyFundMoves", "goals", "aiMessages"];
  for (const n of flat) await killList([n]);
  for (const c of await list(uid, "companies")) {
    for (const sub of ["entries", "partners", "fixedCosts"]) await killList(["companies", c.id, sub]);
  }
  await killList(["companies"]);
  await deleteDoc(ref(uid, "emergencyFund", "main")).catch(() => {});
  await setDoc(ref(uid), { monthlyIncome: 0, monthEndGoal: 0, trackingSince: todayISO() }, { merge: true });
  changed("all");
}
