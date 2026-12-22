// Configuração do Firebase (valores públicos — não há problema em deixá-los
// visíveis no navegador, eles só identificam o seu projeto).
// Preencha com os dados do seu projeto: Console do Firebase > Configurações
// do projeto > Geral > "Seus apps" > app Web > SDK setup and configuration.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

export const firebaseConfig = {
  apiKey: "COLE_AQUI_SUA_API_KEY",
  authDomain: "COLE_AQUI_SEU_PROJETO.firebaseapp.com",
  projectId: "COLE_AQUI_SEU_PROJETO_ID",
  storageBucket: "COLE_AQUI_SEU_PROJETO.appspot.com",
  messagingSenderId: "COLE_AQUI_SEU_SENDER_ID",
  appId: "COLE_AQUI_SEU_APP_ID",
};

// Chave pública do Cloud Messaging (Project Settings > Cloud Messaging >
// Web Push certificates > Generate key pair).
export const VAPID_KEY = "COLE_AQUI_SUA_VAPID_KEY";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
