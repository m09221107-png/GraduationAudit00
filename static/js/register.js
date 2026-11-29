
import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const form = document.getElementById("register-form");
const message = document.getElementById("register-message");
const button = document.getElementById("register-button");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  message.textContent = "";

  const fullname = document.getElementById("fullname").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirm-password").value;

  if (!fullname || fullname.length > 150) {
    message.textContent = "يرجى إدخال اسم صحيح لا يتجاوز 150 حرفًا.";
    return;
  }

  if (!email) {
    message.textContent = "يرجى إدخال البريد الإلكتروني.";
    return;
  }

  if (password.length < 8) {
    message.textContent = "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.";
    return;
  }

  if (password !== confirmPassword) {
    message.textContent = "كلمتا المرور غير متطابقتين.";
    return;
  }

  button.disabled = true;

  let credential = null;

  try {
    credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(credential.user, {
      displayName: fullname
    });

    await setDoc(
      doc(db, "users", credential.user.uid),
      {
        uid: credential.user.uid,
        fullname: fullname,
        email: email,
        role: "student",
        active: true,
        createdAt: serverTimestamp()
      }
    );

    window.location.replace("./dashboard.html");

  } catch (error) {
    console.error("Registration error:", error);

    if (credential) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error("تعذر إنهاء الجلسة:", signOutError);
      }
    }

    const messages = {
      "auth/email-already-in-use":
        "هذا البريد الإلكتروني مسجل بالفعل.",

      "auth/invalid-email":
        "يرجى إدخال بريد إلكتروني صحيح.",

      "auth/weak-password":
        "كلمة المرور ضعيفة. استخدمي 8 أحرف على الأقل.",

      "auth/network-request-failed":
        "تعذر الاتصال بالإنترنت. حاولي مرة أخرى."
    };

    message.textContent =
      messages[error.code] ||
      (credential
        ? "تم إنشاء حساب الدخول، لكن تعذر حفظ بيانات الحساب. يرجى مراجعة المسؤول."
        : "تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.");

  } finally {
    button.disabled = false;
  }
});
