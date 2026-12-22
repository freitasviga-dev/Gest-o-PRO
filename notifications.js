import { auth, db, VAPID_KEY, app as firebaseApp } from "./firebase-config.js";
import { doc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

// Liga o botão de notificação: pede permissão, registra o token do FCM
// e salva no documento do usuário no Firestore.
export function setupNotificationButton(buttonEl) {
  if (!buttonEl) return;

  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    buttonEl.outerHTML = '<p class="text-sm text-muted">Seu navegador não suporta notificações push.</p>';
    return;
  }

  if (Notification.permission === "granted") {
    buttonEl.outerHTML = '<p class="text-sm text-primary">🔔 Lembretes diários ativados neste dispositivo.</p>';
    return;
  }

  buttonEl.addEventListener("click", async () => {
    buttonEl.disabled = true;
    buttonEl.textContent = "Ativando...";
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        buttonEl.disabled = false;
        buttonEl.textContent = "🔔 Ativar lembrete diário";
        return;
      }

      const registration = await navigator.serviceWorker.register("sw.js");
      const { getMessaging, getToken } = await import(
        "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js"
      );
      const messaging = getMessaging(firebaseApp);
      const token = await getToken(messaging, {
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration: registration,
      });

      if (auth.currentUser && token) {
        await updateDoc(doc(db, "users", auth.currentUser.uid), { fcmTokens: arrayUnion(token) });
      }
      buttonEl.outerHTML = '<p class="text-sm text-primary">🔔 Lembretes diários ativados neste dispositivo.</p>';
    } catch (e) {
      console.error(e);
      buttonEl.disabled = false;
      buttonEl.textContent = "🔔 Ativar lembrete diário";
    }
  });
}
