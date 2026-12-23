// =====================================================================
//  app-config.js — ajustes simples do app. Mexa aqui sem medo.
// =====================================================================

export const APP = {
  name: "Gestão PRO",
  version: "2.0.0", // precisa ser igual ao que está no arquivo version.json

  features: {
    // Entrar com Google: só ligue (true) DEPOIS de ativar em
    // Firebase → Authentication → Método de login → Google → Ativar.
    google: false,
    // Chat com IA no Assistente. Precisa das Cloud Functions (plano Blaze + chave da Anthropic).
    // Se não estiver ativo, o app mostra um aviso amigável e o Conselheiro automático segue funcionando.
    ai: true,
  },

  // Arquivos que o app recarrega quando você sobe uma versão nova (botão "Atualizar agora").
  assets: [
    "auth.css", "style.css", "app-config.js", "actions.js", "agenda.js", "ai-client.js",
    "assistente.js", "auth.js", "cartoes.js", "charts.js", "configuracoes.js", "dashboard.js",
    "data.js", "despesas-fixas.js", "dividas.js", "empresa.js", "empresas.js", "extrato.js",
    "finance.js", "firebase-config.js", "forms.js", "icons.js", "insights.js", "nav.js",
    "notifications.js", "quickadd.js", "relatorios.js", "reserva.js", "tilt.js", "ui.js",
    "utils.js", "views.js", "404.html", "agenda.html", "assistente.html", "cadastro.html",
    "cartoes.html", "configuracoes.html", "dashboard.html", "despesas-fixas.html", "dividas.html", "empresa.html",
    "empresas.html", "extrato.html", "index.html", "relatorios.html", "reserva.html", "manifest.json",
    "sw.js",
  ],
};
