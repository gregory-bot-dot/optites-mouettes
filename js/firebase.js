
"use strict";

// ========================================
// O P'TITES MOUETTES
// Configuration Firebase de l'ancien projet
// ========================================

const firebaseConfig = {
  apiKey: "AIzaSyAzG_CSNrvUBZfV6jeNbV7elwESbIuZq3Y",
  authDomain: "testcreche-d6962.firebaseapp.com",
  projectId: "testcreche-d6962",
  storageBucket: "testcreche-d6962.firebasestorage.app",
  messagingSenderId: "799336752587",
  appId: "1:799336752587:web:1980495916254dc371024e",
  measurementId: "G-JPG5D4G5T5"
};

// Initialisation de Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// Services partagés
window.firebaseApp = firebase.app();
window.auth = firebase.auth();
window.db = firebase.firestore();
window.FV = firebase.firestore.FieldValue;

// Persistance locale
window.db.enablePersistence({
  synchronizeTabs: true
}).catch((error) => {
  console.warn("Persistance Firebase :", error.code);
});

console.log("Firebase initialisé pour O P'tites Mouettes.");
