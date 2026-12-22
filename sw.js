// Service Worker único do app: cuida da instalação do PWA (permite o
// navegador oferecer "instalar app") E recebe as notificações push do
// Firebase Cloud Messaging (o lembrete diário).
//
// IMPORTANTE: este arquivo roda fora do seu site (não é processado por
// nenhum bundler), então ele não pode importar firebase-config.js como
// módulo. Copie os MESMOS valores do seu firebase-config.js para o objeto
// abaixo. São valores públicos, não há problema em deixá-los visíveis aqui.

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
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Mostra a notificação quando o app está em segundo plano / fechado.
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || "Gestão Financeira";
  const body = payload.notification?.body || payload.data?.body || "Você tem uma atualização.";
  const url = payload.data?.url || "dashboard.html";

  self.registration.showNotification(title, {
    body,
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    data: { url },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "dashboard.html";
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clientsArr) => {
      const existing = clientsArr.find((c) => c.url.includes(url));
      if (existing) return existing.focus();
      return self.clients.openWindow(url);
    })
  );
});
