
import { auth, db } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const form = document.getElementById("login-form");
const message = document.getElementById("login-message");
const button = document.getElementById("login-button");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  message.textContent = "";
  button.disabled = true;

  let signedIn = false;

  try {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    signedIn = true;

    const profile = await getDoc(
      doc(db, "users", credential.user.uid)
    );

    if (!profile.exists()) {
      throw new Error(
        "الحساب غير مكتمل الإعداد. يرجى مراجعة المسؤول."
      );
    }

    const data = profile.data();

    if (data.active !== true) {
      throw new Error(
        "هذا الحساب غير مفعّل. يرجى مراجعة المسؤول."
      );
    }

    if (!["student", "admin"].includes(data.role)) {
      throw new Error("صلاحية الحساب غير صالحة.");
    }

    const destination =
      data.role === "admin"
        ? "./admin_dashboard.html"
        : "./dashboard.html";

    window.location.replace(destination);

  } catch (error) {
    if (signedIn) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error("تعذر إنهاء جلسة المستخدم:", signOutError);
      }
    }

    const messages = {
      "auth/invalid-credential":
        "البريد الإلكتروني أو كلمة المرور غير صحيحة.",

      "auth/invalid-email":
        "يرجى إدخال بريد إلكتروني صحيح.",

      "auth/too-many-requests":
        "محاولات كثيرة. حاولي مرة أخرى لاحقًا.",

      "auth/network-request-failed":
        "تعذر الاتصال بالإنترنت. تحققي من الاتصال وحاولي مجددًا."
    };

    message.textContent =
      messages[error.code] ||
      error.message ||
      "تعذر تسجيل الدخول.";

    console.error("Login error:", error);

  } finally {
    button.disabled = false;
  }
});
