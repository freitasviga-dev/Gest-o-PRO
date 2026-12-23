// =====================================================================
//  send-reminders.mjs — envia o lembrete diário pelo Firebase.
//  Roda sozinho no GitHub (grátis) todo começo de hora, via
//  .github/workflows/lembrete-diario.yml. Só precisa do segredo
//  FIREBASE_SERVICE_ACCOUNT (veja o README, passo "Lembrete diário grátis").
//  Quem decide QUEM avisar e O QUE dizer é o reminder-logic.mjs.
// =====================================================================

import { runReminders } from "./reminder-logic.mjs";

const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
if (!raw) {
  console.log("O segredo FIREBASE_SERVICE_ACCOUNT ainda não foi criado — nada a fazer. (Isso é normal se você não ativou o lembrete diário grátis. Passo a passo no README.)");
  process.exit(0);
}
let credentials;
try { credentials = JSON.parse(raw); }
catch { console.error("O segredo FIREBASE_SERVICE_ACCOUNT não é um JSON válido. Cole o conteúdo COMPLETO do arquivo baixado do Firebase (começa com { e termina com })."); process.exit(1); }

const { default: admin } = await import("firebase-admin");
admin.initializeApp({ credential: admin.credential.cert(credentials) });
const db = admin.firestore();
const { FieldValue } = admin.firestore;
const sub = (uid, name) => db.collection("users").doc(uid).collection(name);
const withId = (d) => ({ id: d.id, ...d.data() });
const DEAD_TOKEN = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

const deps = {
  // Poucos usuários: ler todos é barato e dispensa índices. (Se um dia tiver milhares, filtre aqui.)
  async listUsers() { return (await db.collection("users").get()).docs.map((d) => ({ id: d.id, data: d.data() })); },
  async loadPlan(uid, months) {
    const [fixed, debts, cards, purchases, byMonth, cardBills] = await Promise.all([
      sub(uid, "fixedExpenses").get(), sub(uid, "debts").get(), sub(uid, "creditCards").get(), sub(uid, "cardPurchases").get(),
      sub(uid, "payments").where("month", "in", months).get(), sub(uid, "payments").where("kind", "==", "cartao").get(),
    ]);
    const payments = {};
    for (const d of [...byMonth.docs, ...cardBills.docs]) payments[d.id] = withId(d);
    return { fixedExpenses: fixed.docs.map(withId), debts: debts.docs.map(withId), cards: cards.docs.map(withId), purchases: purchases.docs.map(withId), payments };
  },
  async hasExpenseOn(uid, date) { return !(await sub(uid, "expenses").where("spentAt", "==", date).limit(1).get()).empty; },
  async saveUser(uid, patch) { await db.collection("users").doc(uid).set(patch, { merge: true }); },
  async removeTokens(uid, tokens) { await db.collection("users").doc(uid).update({ fcmTokens: FieldValue.arrayRemove(...tokens) }); },
  async send({ tokens, title, body, url, tag }) {
    // "mensagem de dados": o sw.js do app é quem mostra a notificação (evita aviso duplicado)
    const res = await admin.messaging().sendEachForMulticast({ tokens, data: { title, body, url, tag }, webpush: { headers: { TTL: "43200", Urgency: "normal" } } });
    const invalidTokens = [];
    res.responses.forEach((r, i) => { if (r.error && DEAD_TOKEN.has(r.error.code)) invalidTokens.push(tokens[i]); });
    return { successCount: res.successCount, failureCount: res.failureCount, invalidTokens };
  },
};

const stats = await runReminders(deps, new Date(), (m) => console.log(m));
console.log(`Lembretes — usuários: ${stats.users} · avisados: ${stats.sent} · sem novidade (já anotou e sem contas): ${stats.silent} · ainda não é a hora / desligado: ${stats.skipped} · falhas: ${stats.failed}`);
process.exit(stats.failed > 0 && stats.sent === 0 && stats.checked > 0 ? 1 : 0);
