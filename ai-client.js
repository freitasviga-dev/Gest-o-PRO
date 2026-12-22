import { functions } from "./firebase-config.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

const askAICallable = httpsCallable(functions, "askAI");

// Chama a Cloud Function "askAI" (veja functions/index.js), que monta o
// contexto financeiro do usuário no servidor e conversa com a Claude API —
// a chave da Anthropic nunca fica no navegador.
export async function askAI(context, question) {
  const result = await askAICallable({ context, question });
  return result.data.reply;
}
