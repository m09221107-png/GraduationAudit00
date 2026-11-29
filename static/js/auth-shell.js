
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

onAuthStateChanged(auth, async (user) => {

    const actions = document.querySelector(".header-actions");
    const nav = document.querySelector(".main-nav");

    if (!actions || !nav) return;

    // تحديد الصفحة الحالية
    const currentPage = window.location.pathname.split("/").pop();

    // حالة الزائر
    if (!user) {

        nav.innerHTML = `
            <a href="./index.html#home"
               class="${currentPage === "index.html" ? "active" : ""}">
                الرئيسية
            </a>

            <a href="./index.html#about">عن المنصة</a>
            <a href="./index.html#services">الخدمات</a>
            <a href="./index.html#steps">طريقة الاستخدام</a>
        `;

        actions.innerHTML = `
            <a href="./login.html"
               class="button button-outline button-small">
                تسجيل الدخول
            </a>

            <a href="./register.html"
               class="button button-primary button-small">
                إنشاء حساب
            </a>
        `;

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

        const role = userData.role;

        if (role !== "admin" && role !== "student") {
            await signOut(auth);
            window.location.href = "./login.html";
            return;
        }

        // تحديد لوحة التحكم حسب نوع الحساب
        const dashboardLink =
            role === "admin"
                ? "./admin_dashboard.html"
                : "./dashboard.html";

        const dashboardName =
            role === "admin"
                ? "لوحة المسؤول"
                : "لوحة الطالب";

        // القائمة الرئيسية للمستخدم المسجل
        nav.innerHTML = `
            <a href="./index.html#home"
               class="${currentPage === "index.html" ? "active" : ""}">
                الرئيسية
            </a>

            <a href="${dashboardLink}"
               class="${currentPage === "admin_dashboard.html" || currentPage === "dashboard.html" ? "active" : ""}">
                ${dashboardName}
            </a>

            <a href="./profile.html"
               class="${currentPage === "profile.html" ? "active" : ""}">
                الملف الشخصي
            </a>

            <a href="./index.html#about">عن المنصة</a>
            <a href="./index.html#services">الخدمات</a>
            <a href="./index.html#steps">طريقة الاستخدام</a>
        `;

        // أزرار الحساب حسب الدور
        if (role === "student") {

            actions.innerHTML = `
                <a href="./notifications.html"
                   class="notification-bell"
                   title="الإشعارات"
                   aria-label="الإشعارات">

                    <span class="material-symbols-outlined">
                        notifications
                    </span>

                    <span class="notification-badge"
                          id="headerUnreadCount"
                          style="display:none;">
                        0
                    </span>
                </a>

                <button type="button"
                        id="firebase-logout"
                        class="button button-outline button-small">
                    تسجيل الخروج
                </button>
            `;

        } else {

            actions.innerHTML = `
                <button type="button"
                        id="firebase-logout"
                        class="button button-outline button-small">

                    <span class="material-symbols-outlined">logout</span>
                    تسجيل الخروج

                </button>
            `;
        }

        // تسجيل الخروج
        document
            .getElementById("firebase-logout")
            ?.addEventListener("click", async () => {

                await signOut(auth);
                window.location.href = "./index.html";

            });

    } catch (error) {

        console.error("تعذر التحقق من بيانات المستخدم:", error);

    }

});
