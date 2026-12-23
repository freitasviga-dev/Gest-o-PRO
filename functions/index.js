// =====================================================================
//  functions/index.js — OPCIONAL: o chat com IA (Claude) do Conselheiro.
//
//  Sem isto o app funciona normalmente (o Conselheiro automático, os
//  simuladores e o lembrete diário não dependem de nada daqui). Para ligar:
//  plano Blaze do Firebase (pede cartão) + uma chave da Anthropic.
//  Passo a passo no README ("Ligar o chat com IA").
//
//  A chave da Anthropic fica guardada como "segredo" do Firebase e NUNCA
//  vai para o navegador. O lembrete diário NÃO está aqui: ele roda de graça
//  pelo GitHub (pasta scripts/ + .github/workflows/).
// =====================================================================

const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

initializeApp();
const db = getFirestore();
const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");

const MODEL = "claude-sonnet-5-5"; // para trocar de modelo, mude só esta linha
const DAILY_LIMIT = 60;            // perguntas por pessoa por dia (protege o seu bolso)
const MAX_QUESTION = 600;          // caracteres
const MAX_SUMMARY = 6000;          // caracteres do resumo financeiro enviado pelo app
const HISTORY = 6;                 // mensagens anteriores enviadas junto, para a conversa fazer sentido

const SYSTEM_PROMPT = `Você é o Conselheiro financeiro do app Gestão PRO. Responda sempre em português do Brasil, de forma direta,
amigável e prática, com respostas curtas (no máximo ~8 linhas; use tópicos só quando ajudar).
Use SOMENTE os números do resumo financeiro abaixo — nunca invente valores. Se faltar um dado, diga o que falta.
Ajuda típica: quanto pode gastar hoje, em que ordem pagar dívidas, se uma compra cabe no orçamento, como montar a reserva de
emergência, como está uma empresa. Termine com uma recomendação clara que a pessoa possa executar.
Nunca peça nem aceite número de cartão, CVV ou senha. Você não é consultor financeiro certificado: não indique ações, fundos
ou criptomoedas específicas; para decisões grandes de investimento, sugira falar com um profissional.`;

const todayIn = (tz) => {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  catch { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
};
const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Resumo de reserva, usado só quando o app não enviou o dele (o app envia um resumo completo e já calculado).
async function fallbackSummary(uid) {
  const userRef = db.collection("users").doc(uid);
  const profile = (await userRef.get()).data() || {};
  const today = todayIn(profile.timezone || "America/Fortaleza");
  const firstDay = today.slice(0, 8) + "01";
  const [debts, expenses] = await Promise.all([
    userRef.collection("debts").get(),
    userRef.collection("expenses").where("spentAt", ">=", firstDay).get(),
  ]);
  const spent = expenses.docs.reduce((s, d) => s + Number(d.data().amount || 0), 0);
  const open = debts.docs.map((d) => d.data()).filter((d) => d.status !== "quitada" && Number(d.remaining_amount) > 0);
  let t = `Hoje é ${today}.\nRenda mensal: ${brl(profile.monthlyIncome)}. Meta de sobra: ${brl(profile.monthEndGoal)}.\nGasto no mês até agora: ${brl(spent)}.\n`;
  t += open.length ? `Dívidas em aberto:\n${open.map((d) => `- ${d.name}: falta ${brl(d.remaining_amount)}, parcela ${brl(d.installment_amount)}, juros ${d.interest_rate ?? "?"}%/mês`).join("\n")}` : "Sem dívidas em aberto.";
  return t;
}

// Chamada pelo app (httpsCallable "askAI"). Só roda para quem está logado.
exports.askAI = onCall({ secrets: [ANTHROPIC_API_KEY], region: "us-central1", timeoutSeconds: 60, memory: "256MiB", maxInstances: 5 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Você precisa estar logado.");
  const uid = request.auth.uid;
  const { context = "pessoal", question, summary } = request.data || {};
  if (typeof question !== "string" || !question.trim()) throw new HttpsError("invalid-argument", "Pergunta inválida.");
  if (question.length > MAX_QUESTION) throw new HttpsError("invalid-argument", `Pergunta muito longa (máximo ${MAX_QUESTION} caracteres).`);

  const userRef = db.collection("users").doc(uid);
  const messages = userRef.collection("aiMessages");

  // limite diário (a data é guardada em texto ISO, então basta comparar com o começo do dia em UTC)
  const startOfDay = new Date(); startOfDay.setUTCHours(0, 0, 0, 0);
  const todays = await messages.where("createdAt", ">=", startOfDay.toISOString()).get();
  if (todays.docs.filter((d) => d.data().role === "user").length >= DAILY_LIMIT) {
    throw new HttpsError("resource-exhausted", `Você chegou ao limite de ${DAILY_LIMIT} perguntas por dia. Amanhã tem mais!`);
  }

  const context_text = typeof summary === "string" && summary.trim()
    ? summary.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, MAX_SUMMARY)
    : await fallbackSummary(uid);

  // conversa recente (só desta tela), em ordem, alternando usuário/assistente
  const recent = (await messages.orderBy("createdAt", "desc").limit(HISTORY * 2).get()).docs
    .map((d) => d.data()).filter((m) => m.context === context).reverse();
  const turns = [];
  for (const m of recent) {
    if (!m.content || (m.role !== "user" && m.role !== "assistant")) continue;
    if (turns.length ? turns[turns.length - 1].role === m.role : m.role !== "user") continue;
    turns.push({ role: m.role, content: String(m.content).slice(0, 1500) });
  }
  while (turns.length && turns[turns.length - 1].role === "user") turns.pop();
  const history = turns.slice(-HISTORY);
  if (history.length && history[0].role !== "user") history.shift();

  let res;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": ANTHROPIC_API_KEY.value(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: MODEL, max_tokens: 700,
        system: `${SYSTEM_PROMPT}\n\n## Resumo financeiro atual da pessoa (contexto: ${context})\n${context_text}`,
        messages: [...history, { role: "user", content: question.trim() }],
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (e) {
    logger.error("Falha de rede ao chamar a Anthropic", e?.name || e);
    throw new HttpsError("aborted", "A IA demorou para responder. Tente de novo em instantes.");
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    logger.error("A Anthropic respondeu com erro", res.status, detail);
    if (res.status === 401 || res.status === 403) throw new HttpsError("failed-precondition", "A chave da Anthropic é inválida ou está sem crédito.");
    if (res.status === 429) throw new HttpsError("resource-exhausted", "A IA está muito ocupada agora. Tente de novo em instantes.");
    throw new HttpsError("aborted", "A IA não respondeu agora. Tente de novo em instantes.");
  }
  const data = await res.json();
  const reply = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim() || "Não consegui gerar uma resposta agora.";

  const now = new Date().toISOString();
  await Promise.all([
    messages.add({ context, role: "user", content: question.trim(), createdAt: now }),
    messages.add({ context, role: "assistant", content: reply, createdAt: new Date(Date.now() + 1).toISOString() }),
  ]);
  return { reply };
});
