// =====================================================================
//  ai-client.js — conversa com a função "askAI" (opcional).
//  A chave da Anthropic fica SÓ no servidor do Firebase (nunca aqui).
//  Se a função não estiver publicada, o Conselheiro responde sozinho.
// =====================================================================

import { functions } from "./firebase-config.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

/** `summary` = resumo em texto dos seus números (veja summaryText em insights.js). */
export async function askAI(context, question, summary = "") {
  const callable = httpsCallable(functions, "askAI");
  const result = await callable({ context, question, summary });
  return result.data.reply;
}
