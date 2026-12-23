// =====================================================================
//  notifications.js — lembrete diário no aparelho (push do Firebase).
//  Aqui só fica a parte do NAVEGADOR: pedir permissão, registrar este
//  aparelho e guardar o "token" no seu cadastro. Quem ENVIA o lembrete
//  todo dia é um servidor (veja o README: GitHub Actions grátis ou
//  Cloud Functions).
// =====================================================================

import { db, VAPID_KEY, app as firebaseApp } from "./firebase-config.js";
import { doc, setDoc, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const TOKEN_KEY = "gf.fcmToken";
const userErr = (message) => Object.assign(new Error(message), { userMessage: message });
const MESSAGING_URL = "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js";

/** O que este aparelho/navegador consegue fazer. */
export function notificationSupport() {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const standalone = !!(window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
  return { supported, permission: supported ? Notification.permission : "unsupported", standalone, ios, needsInstall: ios && !standalone };
}
export function localToken() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; } }

async function registerWorker() {
  const registration = await navigator.serviceWorker.register("sw.js");
  await navigator.serviceWorker.ready;
  return registration;
}

/** Pede permissão, registra este aparelho e salva o token no seu cadastro. Devolve o token. */
export async function enableNotifications(uid) {
  const sup = notificationSupport();
  if (sup.needsInstall) throw userErr("No iPhone/iPad as notificações só funcionam com o app instalado: toque em Compartilhar → “Adicionar à Tela de Início” e abra por lá.");
  if (!sup.supported) throw userErr("Este navegador não suporta notificações. Tente pelo Chrome ou pelo Samsung Internet.");
  const permission = await Notification.requestPermission();
  if (permission === "denied") throw userErr("As notificações estão bloqueadas para este site. Toque no cadeado ao lado do endereço, libere “Notificações” e tente de novo.");
  if (permission !== "granted") throw userErr("Sem a permissão do navegador eu não consigo avisar você. Toque em “Permitir” quando ele perguntar.");
  const registration = await registerWorker();
  const { getMessaging, getToken } = await import(MESSAGING_URL);
  const token = await getToken(getMessaging(firebaseApp), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw userErr("Não consegui registrar este aparelho agora. Tente de novo em instantes.");
  await setDoc(doc(db, "users", uid), { fcmTokens: arrayUnion(token) }, { merge: true });
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* modo privado */ }
  return token;
}

/** Tira este aparelho da lista de quem recebe o lembrete. */
export async function disableNotifications(uid) {
  const token = localToken();
  try { const mod = await import(MESSAGING_URL); if (mod.deleteToken) await mod.deleteToken(mod.getMessaging(firebaseApp)); } catch { /* ok */ }
  if (token) await setDoc(doc(db, "users", uid), { fcmTokens: arrayRemove(token) }, { merge: true });
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* ok */ }
}

/** Mostra uma notificação de teste neste aparelho (não passa pelo servidor). */
export async function sendTestNotification() {
  const sup = notificationSupport();
  if (!sup.supported || sup.permission !== "granted") throw userErr("Ative as notificações primeiro.");
  const registration = await registerWorker();
  await registration.showNotification("Gestão PRO", {
    body: "Que tal anotar seus gastos de hoje? 📒", icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: "dashboard.html?novo=gasto" }, tag: "gf-teste",
  });
}
