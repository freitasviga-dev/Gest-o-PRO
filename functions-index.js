const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const Anthropic = require("@anthropic-ai/sdk");

const { calcDailyBudget, suggestDebtStrategy, suggestEmergencyFund, formatBRL } = require("./finance");

initializeApp();
const db = getFirestore();
const messaging = getMessaging();

const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");

const SYSTEM_PROMPT = `Você é um assistente financeiro pessoal e empresarial em português do Brasil,
integrado a um painel de gestão financeira. Seu objetivo é ajudar o usuário a:
- organizar e priorizar o pagamento de dívidas fixas e variáveis,
- decidir quanto pode gastar no dia a dia sem comprometer o orçamento,
- construir e manter uma reserva de emergência,
- entender a saúde financeira de cada uma das suas empresas,
- avaliar com responsabilidade se uma compra ou investimento cabe no orçamento, usando o limite
  e o banco dos cartões de crédito como contexto (nunca peça ou use número de cartão, senha ou CVV).

Seja direto, prático e use os números reais fornecidos no contexto abaixo. Dê respostas curtas,
organizadas em tópicos quando fizer sentido, e sempre que possível termine com uma recomendação
clara e acionável. Você não é consultor financeiro certificado — deixe isso claro apenas se o
usuário pedir uma recomendação de investimento complexa.`;

async function buildFinancialContext(uid, context) {
  const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .slice(0, 10);

  const userRef = db.collection("users").doc(uid);

  const [profileSnap, debtsSnap, expensesSnap, incomesSnap, efSnap] = await Promise.all([
    userRef.get(),
    userRef.collection("debts").get(),
    userRef.collection("expenses").where("spentAt", ">=", firstDay).get(),
    userRef.collection("incomes").where("receivedAt", ">=", firstDay).get(),
    userRef.collection("emergencyFund").doc("main").get(),
  ]);

  const profile = profileSnap.data() || {};
  const allDebts = debtsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const spentThisMonth = expensesSnap.docs.reduce((s, d) => s + Number(d.data().amount), 0);
  const extraIncome = incomesSnap.docs.reduce((s, d) => s + Number(d.data().amount), 0);
  const fixedThisMonth = allDebts
    .filter((d) => d.type === "fixa" && d.status !== "quitada")
    .reduce((s, d) => s + Number(d.installment_amount || 0), 0);

  const budget = calcDailyBudget({
    monthlyIncome: Number(profile.monthlyIncome || 0),
    extraIncomeThisMonth: extraIncome,
    fixedCommitmentsThisMonth: fixedThisMonth,
    spentSoFarThisMonth: spentThisMonth,
    monthEndGoal: Number(profile.monthEndGoal || 0),
  });

  const strategy = suggestDebtStrategy(allDebts);

  let summary = `## Situação financeira pessoal do usuário\n`;
  summary += `- Renda mensal cadastrada: ${formatBRL(profile.monthlyIncome)}\n`;
  summary += `- Renda extra registrada este mês: ${formatBRL(extraIncome)}\n`;
  summary += `- Meta de sobra no fim do mês: ${formatBRL(profile.monthEndGoal)}\n`;
  summary += `- Gasto até agora este mês: ${formatBRL(spentThisMonth)}\n`;
  summary += `- Orçamento diário sugerido (regra, não é sua sugestão): ${formatBRL(budget.dailyBudget)} por dia, restam ${budget.daysLeft} dias no mês\n`;
  summary += `- Dívidas em aberto: ${strategy.openCount}, total restante ${formatBRL(strategy.totalRemaining)}, comprometido ${formatBRL(strategy.totalMonthly)}/mês\n`;
  if (allDebts.length > 0) {
    summary += `  Detalhe das dívidas:\n`;
    for (const d of allDebts) {
      summary += `  - ${d.name} (${d.type}): falta ${formatBRL(d.remaining_amount)}, parcela ${
        d.installment_amount ? formatBRL(d.installment_amount) : "N/A"
      }, juros ${d.interest_rate ?? "?"}%/mês, status ${d.status}\n`;
    }
  }

  const ef = efSnap.data();
  if (ef) {
    const suggestion = suggestEmergencyFund({
      monthlyFixedExpenses: fixedThisMonth,
      currentAmount: Number(ef.currentAmount || 0),
    });
    summary += `- Reserva de emergência: tem ${formatBRL(ef.currentAmount)} de uma meta de ${formatBRL(
      Number(ef.goalAmount || 0) || suggestion.goal
    )}\n`;
  }

  if (context.startsWith("empresa:")) {
    const slug = context.split(":")[1];
    const companiesSnap = await userRef.collection("companies").where("slug", "==", slug).limit(1).get();
    if (!companiesSnap.empty) {
      const companyDoc = companiesSnap.docs[0];
      const company = companyDoc.data();
      const [entriesSnap, partnersSnap] = await Promise.all([
        companyDoc.ref.collection("entries").orderBy("entryDate", "desc").limit(40).get(),
        companyDoc.ref.collection("partners").get(),
      ]);
      const entries = entriesSnap.docs.map((d) => d.data());
      const partners = partnersSnap.docs.map((d) => d.data());

      const revenue = entries.filter((e) => e.type === "receita").reduce((s, e) => s + Number(e.amount), 0);
      const costs = entries.filter((e) => e.type !== "receita").reduce((s, e) => s + Number(e.amount), 0);

      summary += `\n## Empresa: ${company.name}\n`;
      summary += `- Capital de giro: ${formatBRL(company.workingCapital)}\n`;
      summary += `- Receita recente: ${formatBRL(revenue)}, saídas recentes: ${formatBRL(costs)}, saldo: ${formatBRL(
        revenue - costs
      )}\n`;
      if (partners.length) {
        summary += `- Sócios: ${partners.map((p) => `${p.name} (${p.percentage}%)`).join(", ")}\n`;
      }
      if (entries.length) {
        summary += `- Últimos lançamentos:\n`;
        for (const e of entries.slice(0, 15)) {
          summary += `  - ${e.entryDate} · ${e.type} · ${e.description}: ${formatBRL(e.amount)}\n`;
        }
      }
    }
  }

  if (context === "cartoes") {
    const [cardsSnap, purchasesSnap] = await Promise.all([
      userRef.collection("creditCards").get(),
      userRef.collection("cardPurchases").orderBy("purchasedAt", "desc").limit(30).get(),
    ]);
    const cards = cardsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const purchases = purchasesSnap.docs.map((d) => d.data());

    if (cards.length) {
      summary += `\n## Cartões de crédito\n`;
      for (const c of cards) {
        const used = purchases
          .filter((p) => p.cardId === c.id)
          .reduce((s, p) => {
            const parcela = p.kind === "parcelada" ? p.totalAmount / p.installmentsTotal : p.totalAmount;
            const falta = p.installmentsTotal - (p.installmentsPaid || 0);
            return s + (p.kind === "parcelada" ? parcela * Math.max(falta, 0) : p.totalAmount);
          }, 0);
        summary += `- ${c.nickname} (${c.bank}): limite ${formatBRL(c.creditLimit)}, usado aprox. ${formatBRL(used)}\n`;
      }
    }
  }

  return summary;
}

// Função chamável pelo front-end (httpsCallable) — roda no servidor, a
// chave da Anthropic nunca é exposta ao navegador.
exports.askAI = onCall({ secrets: [anthropicApiKey], region: "us-central1" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Você precisa estar logado.");
  }
  const uid = request.auth.uid;
  const { context = "pessoal", question } = request.data || {};
  if (!question || typeof question !== "string") {
    throw new HttpsError("invalid-argument", "Pergunta inválida.");
  }

  const financialContext = await buildFinancialContext(uid, context);

  const client = new Anthropic({ apiKey: anthropicApiKey.value() });
  const response = await client.messages.create({
    model: "claude-sonnet-4-5-20250929",
    max_tokens: 1024,
    system: `${SYSTEM_PROMPT}\n\n${financialContext}`,
    messages: [{ role: "user", content: question }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  const reply = textBlock?.text || "Não consegui gerar uma resposta.";

  const messagesRef = db.collection("users").doc(uid).collection("aiMessages");
  const now = new Date().toISOString();
  await Promise.all([
    messagesRef.add({ context, role: "user", content: question, createdAt: now }),
    messagesRef.add({ context, role: "assistant", content: reply, createdAt: now }),
  ]);

  return { reply };
});

const REMINDER_MESSAGES = [
  "Que tal anotar seus gastos de hoje? 📒",
  "Já registrou o que entrou e o que saiu hoje?",
  "Bora dar uma olhada no seu orçamento diário?",
  "Não esqueça de lançar os gastos de hoje no painel!",
];

// Roda a cada hora e envia o lembrete diário via FCM só para quem está no
// horário configurado (users/{uid}.notifDailyTime), comparando a hora no
// fuso America/Sao_Paulo.
exports.dailyReminder = onSchedule(
  { schedule: "every 1 hours", timeZone: "America/Sao_Paulo", region: "us-central1" },
  async () => {
    const nowHourBR = Number(
      new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        hour12: false,
        timeZone: "America/Sao_Paulo",
      }).format(new Date())
    );

    const usersSnap = await db.collection("users").where("notifDailyEnabled", "==", true).get();

    for (const userDoc of usersSnap.docs) {
      const data = userDoc.data();
      const tokens = data.fcmTokens || [];
      if (tokens.length === 0) continue;

      const hour = Number(String(data.notifDailyTime || "20:00").split(":")[0]);
      if (hour !== nowHourBR) continue;

      const message = REMINDER_MESSAGES[Math.floor(Math.random() * REMINDER_MESSAGES.length)];
      const response = await messaging.sendEachForMulticast({
        tokens,
        notification: { title: "Gestão Financeira", body: message },
        data: { url: "dashboard.html" },
      });

      const invalidTokens = response.responses
        .map((r, i) => (!r.success ? tokens[i] : null))
        .filter(Boolean);
      if (invalidTokens.length) {
        await userDoc.ref.update({ fcmTokens: FieldValue.arrayRemove(...invalidTokens) });
      }
    }
  }
);
