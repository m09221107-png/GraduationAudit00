import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const dashboardLink = document.getElementById("profile-dashboard-link");
const notifications = document.getElementById("profile-notifications");
const logoutButton = document.getElementById("profile-logout");

onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.href = "./login.html";
        return;
    }

    try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            await signOut(auth);
            window.location.href = "./login.html";
            return;
        }

        const userData = userSnap.data();

        if (userData.active !== true) {
            await signOut(auth);
            window.location.href = "./login.html";
            return;
        }

        if (userData.role === "admin") {

            dashboardLink.href = "./admin_dashboard.html";
            dashboardLink.textContent = "لوحة المسؤول";

            notifications.hidden = true;

        } else if (userData.role === "student") {

            dashboardLink.href = "./dashboard.html";
            dashboardLink.textContent = "لوحة الطالب";

            notifications.hidden = false;

        } else {
            await signOut(auth);
            window.location.href = "./login.html";
        }

    } catch (error) {
        console.error("خطأ في التحقق من الحساب:", error);
    }

});

logoutButton?.addEventListener("click", async () => {
    try {
        await signOut(auth);
        window.location.href = "./index.html";
    } catch (error) {
        console.error("تعذر تسجيل الخروج:", error);
    }
});