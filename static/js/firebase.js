import { initializeApp } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

// إعدادات تطبيق Firebase الخاصة بالواجهة. لا تضعي هنا Service Account JSON أو مفاتيح خادم.
const firebaseConfig = {
  apiKey: "AIzaSyBAeKsATXJGFzzPgKJa0GUVdLFkByIscI0",
  authDomain: "list-to-do-94b2e.firebaseapp.com",
  databaseURL: "https://list-to-do-94b2e-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "list-to-do-94b2e",
  storageBucket: "list-to-do-94b2e.firebasestorage.app",
  messagingSenderId: "973629458089",
  appId: "1:973629458089:web:dd530813931d779357cbb8",
  measurementId: "G-JQHHYWY0T1"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
