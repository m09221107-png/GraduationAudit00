
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";


export async function loadHeader(type) {

    const container = document.getElementById("header-container");

    if (!container) {
        console.error("لم يتم العثور على header-container");
        return;
    }

    let fileName;

    if (type === "student") {
        fileName = "./components/student_header.html";
    } else if (type === "admin") {
        fileName = "./components/admin_header.html";
    } else {
        console.error("نوع الهيدر غير صحيح");
        return;
    }

    try {
        const response = await fetch(fileName);

        if (!response.ok) {
            throw new Error("تعذر تحميل ملف الهيدر");
        }

        const html = await response.text();

        container.innerHTML = html;

        setupHeaderAuth(type);

        if (type === "student") {
        import("./notification_badge.js");
        }

    } catch (error) {
        console.error("Header error:", error);
        container.textContent = "تعذر تحميل القائمة.";
    }
}


function setupHeaderAuth(type) {

    const guestActions = document.getElementById("guestAuthActions");

    const logoutButton = document.getElementById(
        type === "student" ? "dashboard-logout" : "logoutButton"
    );

    const userName = document.getElementById("dashboard-user-name");

    onAuthStateChanged(auth, (user) => {

        if (user) {

            // المستخدم مسجل الدخول
            if (guestActions) {
                guestActions.hidden = true;
            }

            if (logoutButton) {
                logoutButton.hidden = false;
            }

            if (userName) {
                userName.hidden = false;
            }

        } else {

            // المستخدم زائر
            if (guestActions) {
                guestActions.hidden = false;
            }

            if (logoutButton) {
                logoutButton.hidden = true;
            }

            if (userName) {
                userName.hidden = true;
            }
        }
    });


    // تسجيل الخروج
    if (logoutButton) {

        logoutButton.addEventListener("click", async () => {

            logoutButton.disabled = true;

            try {
                await signOut(auth);

                window.location.href = "./index.html";

            } catch (error) {

                console.error("Logout error:", error);

                alert("تعذر تسجيل الخروج. حاولي مرة أخرى.");

                logoutButton.disabled = false;
            }
        });
    }
}
