// =====================================================================
//  sw.js — "service worker" do app. Faz duas coisas:
//   1) deixa o navegador oferecer "Instalar app";
//   2) recebe o lembrete diário (push do Firebase) e mostra a notificação.
//  Ele NÃO guarda arquivos do site em cache: quando você sobe uma versão
//  nova no GitHub, o app já abre a nova (nada fica "preso" na versão velha).
//
//  ATENÇÃO: este arquivo roda fora do site e não consegue importar o
//  firebase-config.js. Os valores abaixo precisam ser IGUAIS aos de lá
//  (são públicos — não tem problema ficarem à mostra).
// =====================================================================

importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDhPpOqhYfB0D3RkBbSSf9KvPG7KuqiaxA",
  authDomain: "gestaopro-dd3fb.firebaseapp.com",
  projectId: "gestaopro-dd3fb",
  storageBucket: "gestaopro-dd3fb.firebasestorage.app",
  messagingSenderId: "682964302876",
  appId: "1:682964302876:web:5f6b752521021a8e37f3d9",
});

const messaging = firebase.messaging();

self.addEventListener("install", () => self.skipWaiting());
// (vazio de propósito) alguns navegadores só oferecem "Instalar app" se o service worker tiver este "ouvinte";
// sem chamar respondWith, tudo continua indo direto para a internet — nada é guardado em cache.
self.addEventListener("fetch", () => {});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// O lembrete chega como "mensagem de dados" (título, texto e destino dentro de `data`),
// assim só este código mostra a notificação — e ela nunca aparece duplicada.
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return; // mensagem pronta do Firebase: o próprio Firebase já mostrou
  const data = payload.data || {};
  const title = data.title || "Gestão PRO";
  self.registration.showNotification(title, {
    body: data.body || "Você tem uma novidade no app.",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: data.tag || "gf-lembrete",
    renotify: false,
    data: { url: data.url || "dashboard.html" },
  });
});

// Toque na notificação: abre o app (ou volta para ele, se já estiver aberto).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "dashboard.html", self.registration.scope).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const mine = all.find((c) => c.url.startsWith(self.registration.scope));
    if (mine) {
      try { await mine.navigate(target); } catch { /* sem problema: só foca a janela */ }
      return mine.focus();
    }
    return self.clients.openWindow(target);
  })());
});
