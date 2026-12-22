// Configuração do Firebase (valores públicos — não há problema em deixá-los
// visíveis no navegador, eles só identificam o seu projeto).
// Preencha com os dados do seu projeto: Console do Firebase > Configurações
// do projeto > Geral > "Seus apps" > app Web > SDK setup and configuration.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDhPpOqhYfB0D3RkBbSSf9KvPG7KuqiaxA",
  authDomain: "gestaopro-dd3fb.firebaseapp.com",
  projectId: "gestaopro-dd3fb",
  storageBucket: "gestaopro-dd3fb.firebasestorage.app",
  messagingSenderId: "682964302876",
  appId: "1:682964302876:web:5f6b752521021a8e37f3d9",
};

// Chave pública do Cloud Messaging (Project Settings > Cloud Messaging >
// Web Push certificates > Generate key pair).
export const VAPID_KEY = "BD2sF-hYQmyd9OTCRhVHzqpJUOlrvVJ24BzGrdsb4Rev0hbNDhRi1VrJKKNGfl-8SBXIkI-JAwPGg0V_mIlI5yw";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
