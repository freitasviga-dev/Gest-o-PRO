// =====================================================================
//  reminder-logic.mjs — o "cérebro" do lembrete diário (sem internet,
//  sem Firebase: só decide QUEM avisar, QUANDO e O QUE dizer).
//  É usado por scripts/send-reminders.mjs (a automação grátis do GitHub)
//  e pode ser testado sozinho. As contas de vencimento vêm do MESMO
//  código do app (finance.js), então o aviso nunca discorda da tela.
// =====================================================================

import { addDays, firstName, formatBRL, monthKey } from "../utils.js";
import { buildObligations } from "../finance.js";

export const DEFAULT_TZ = "America/Fortaleza";
export const DEFAULT_TIME = "20:00";
/** Se a automação atrasar, ainda avisamos até 3 horas depois do horário escolhido. */
export const CATCHUP_MINUTES = 180;

/** Data e hora "de parede" em um fuso. Fuso inválido cai no padrão. */
export function localParts(now, tz = DEFAULT_TZ) {
  let fmt;
  try { fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
  catch { tz = DEFAULT_TZ; fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
  const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) % 24, minute = Number(p.minute);
  return { tz, date: `${p.year}-${p.month}-${p.day}`, hour, minute, minutes: hour * 60 + minute };
}

export function parseHHMM(text, fallback = DEFAULT_TIME) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(text || "").trim()) || /^(\d{1,2}):(\d{2})/.exec(fallback);
  const h = Math.min(Number(m[1]), 23), min = Math.min(Number(m[2]), 59);
  return h * 60 + min;
}

export const cleanTokens = (tokens) => [...new Set((Array.isArray(tokens) ? tokens : []).filter((t) => typeof t === "string" && t.length > 20))];

/**
 * Esta pessoa deve receber o aviso agora?
 * Sim quando: lembrete ligado · tem aparelho registrado · ainda não avisamos HOJE ·
 * já passou do horário escolhido (no fuso dela) há no máximo 3 horas.
 */
export function shouldCheck(user = {}, now = new Date()) {
  const tokens = cleanTokens(user.fcmTokens);
  const lp = localParts(now, user.timezone || DEFAULT_TZ);
  const base = { ...lp, tokens, months: [...new Set([monthKey(lp.date), monthKey(addDays(lp.date, 1))])] };
  if (user.notifDailyEnabled === false) return { ...base, check: false, reason: "desligado" };
  if (!tokens.length) return { ...base, check: false, reason: "sem aparelho" };
  if (user.lastReminderDate === lp.date) return { ...base, check: false, reason: "já avisado hoje" };
  const late = (lp.minutes - parseHHMM(user.notifDailyTime) + 1440) % 1440; // minutos desde o horário escolhido
  if (late > CATCHUP_MINUTES) return { ...base, check: false, reason: "fora do horário" };
  return { ...base, check: true, reason: "ok" };
}

/** Contas pessoais que vencem hoje/amanhã (não pagas) e quantas estão atrasadas neste mês. */
export function dueSoon({ plan, today, trackingSince = "" }) {
  const tomorrow = addDays(today, 1);
  const months = [...new Set([monthKey(today), monthKey(tomorrow)])];
  const items = [];
  const seen = new Set();
  let overdue = 0;
  for (const month of months) {
    const list = buildObligations({
      month, today, trackingSince, fixedExpenses: plan.fixedExpenses || [], debts: plan.debts || [], cards: plan.cards || [],
      purchases: plan.purchases || [], payments: plan.payments || {}, companyCosts: [],
    });
    for (const o of list) {
      if (o.paid || o.legacy || seen.has(o.id)) continue;
      seen.add(o.id);
      if (o.dueDate === today || o.dueDate === tomorrow) items.push({ title: o.title, amount: o.amount, daysUntil: o.dueDate === today ? 0 : 1, kind: o.kind });
      else if (o.overdue && month === monthKey(today)) overdue++;
    }
  }
  return { items, overdue };
}

const money = (n) => formatBRL(n).replace(/\u00a0/g, " ");
const plural = (n, one, many) => (n === 1 ? one : many);

export function dueText({ items, overdue }) {
  const fmt = (list) => {
    const shown = list.slice(0, 2).map((o) => `${o.title} (${money(o.amount)})`);
    const extra = list.length - shown.length;
    return shown.join(", ") + (extra > 0 ? ` e mais ${extra}` : "");
  };
  const parts = [];
  const hoje = items.filter((o) => o.daysUntil === 0), amanha = items.filter((o) => o.daysUntil === 1);
  if (hoje.length) parts.push(`Hoje ${plural(hoje.length, "vence", "vencem")}: ${fmt(hoje)}.`);
  if (amanha.length) parts.push(`Amanhã ${plural(amanha.length, "vence", "vencem")}: ${fmt(amanha)}.`);
  if (overdue > 0) parts.push(`${overdue} ${plural(overdue, "conta atrasada", "contas atrasadas")}.`);
  return parts.join(" ");
}

export const greeting = (hour) => (hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite");

/** Monta o texto. Devolve null quando não há nada útil a dizer (ex.: já anotou os gastos e não há contas). */
export function buildMessage({ name = "", hour = 20, loggedToday = false, due = { items: [], overdue: 0 } }) {
  const text = dueText(due);
  const hello = name ? `${greeting(hour)}, ${name}` : greeting(hour);
  if (!loggedToday) {
    return { title: hello, body: `Que tal anotar seus gastos de hoje? ${text || "📒"}`.trim(), url: "dashboard.html?novo=gasto", tag: "gf-lembrete" };
  }
  if (text) return { title: "Contas chegando", body: text, url: "agenda.html", tag: "gf-lembrete" };
  return null;
}

/**
 * Roda o lembrete para todo mundo. `deps` faz o trabalho de falar com o Firebase
 * (assim este arquivo pode ser testado sem internet):
 *   listUsers() → [{id,data}] · loadPlan(uid, months) · hasExpenseOn(uid, date)
 *   saveUser(uid, patch) · removeTokens(uid, tokens) · send({tokens,title,body,url,tag}) → {successCount, invalidTokens}
 */
export async function runReminders(deps, now = new Date(), log = () => {}) {
  const stats = { users: 0, checked: 0, sent: 0, silent: 0, skipped: 0, failed: 0 };
  for (const { id, data: user } of await deps.listUsers()) {
    stats.users++;
    const gate = shouldCheck(user, now);
    if (!gate.check) { stats.skipped++; continue; }
    stats.checked++;
    try {
      const [plan, loggedToday] = await Promise.all([deps.loadPlan(id, gate.months), deps.hasExpenseOn(id, gate.date)]);
      const due = dueSoon({ plan, today: gate.date, trackingSince: user.trackingSince || "" });
      const msg = buildMessage({ name: firstName(user.fullName), hour: gate.hour, loggedToday, due });
      if (!msg) { await deps.saveUser(id, { lastReminderDate: gate.date }); stats.silent++; continue; }
      const res = await deps.send({ tokens: gate.tokens, ...msg });
      if (res.invalidTokens?.length) await deps.removeTokens(id, res.invalidTokens);
      if (res.successCount > 0) { await deps.saveUser(id, { lastReminderDate: gate.date, lastReminderAt: now.toISOString() }); stats.sent++; }
      else { stats.failed++; log(`ninguém recebeu (usuário ${String(id).slice(0, 6)}…) — tentamos de novo na próxima hora`); }
    } catch (e) {
      stats.failed++;
      log(`erro com o usuário ${String(id).slice(0, 6)}…: ${e?.code || e?.message || e}`);
    }
  }
  return stats;
}
