import { db } from "./firebase-config.js";
import { requireAuth } from "./nav.js";
import { setupNotificationButton } from "./notifications.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

requireAuth(async (user) => {
  setupNotificationButton(document.getElementById("btn-notif"));

  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const data = snap.data() || {};

  document.getElementById("cfg-nome").value = data.fullName || "";
  document.getElementById("cfg-renda").value = data.monthlyIncome || "";
  document.getElementById("cfg-meta").value = data.monthEndGoal || "";
  document.getElementById("cfg-notif").checked = data.notifDailyEnabled ?? true;
  document.getElementById("cfg-horario").value = (data.notifDailyTime || "20:00").slice(0, 5);

  document.getElementById("form-config").addEventListener("submit", async (e) => {
    e.preventDefault();
    await updateDoc(ref, {
      fullName: document.getElementById("cfg-nome").value,
      monthlyIncome: Number(document.getElementById("cfg-renda").value || 0),
      monthEndGoal: Number(document.getElementById("cfg-meta").value || 0),
      notifDailyEnabled: document.getElementById("cfg-notif").checked,
      notifDailyTime: document.getElementById("cfg-horario").value || "20:00",
    });
  });
});
