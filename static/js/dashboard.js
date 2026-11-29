
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";


const $ = (id) => document.getElementById(id);

const message = $("dashboard-message");


function showMessage(text) {
    if (!message) return;

    message.textContent = text;
    message.hidden = false;
}


// تنسيق التاريخ
function formatDate(value) {
    if (!value) return "غير محدد";

    const date = value?.toDate
        ? value.toDate()
        : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "غير محدد";
    }

    return date.toLocaleDateString("ar-LY", {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}


// تحديد حالة التدقيق
function statusInfo(status) {
    const statuses = {
        completed: {
            text: "مكتمل",
            className: "completed"
        },
        pending: {
            text: "قيد الانتظار",
            className: "pending"
        },
        processing: {
            text: "قيد المعالجة",
            className: "pending"
        },
        in_progress: {
            text: "قيد المعالجة",
            className: "pending"
        },
        failed: {
            text: "فشل التدقيق",
            className: "failed"
        }
    };

    return statuses[status] || {
        text: "غير محدد",
        className: "pending"
    };
}


// استخراج نسبة المطابقة
function complianceValue(audit) {
    const value =
        audit.compliance?.percentage ??
        audit.compliance?.percentageRate ??
        audit.compliancePercentage ??
        audit.complianceRate ??
        audit.matchPercentage ??
        audit.percentage;

    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return "—";
    }

    const number = Number(
        String(value).replace("%", "").trim()
    );

    if (
        Number.isFinite(number) &&
        number >= 0 &&
        number <= 100
    ) {
        return `${number}%`;
    }

    return "—";
}


// عرض حالة عدم وجود بيانات
function makeEmpty(container, text) {
    if (!container) return;

    container.innerHTML = "";

    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = text;

    container.appendChild(empty);
}


// عرض آخر عملية تدقيق
function renderLatest(audit) {
    const container = $("latest-audit");

    if (!container) return;

    if (!audit) {
        makeEmpty(container, "لا توجد عمليات تدقيق حتى الآن.");
        return;
    }

    const status = statusInfo(audit.status);

    container.innerHTML = `
        <div class="latest-audit-content">
            <div class="latest-audit-info">
                <h3>${escapeHTML(audit.filename || "ملف بدون اسم")}</h3>
                <p>${formatDate(audit.createdAt)}</p>
            </div>

            <div class="latest-audit-status ${status.className}">
                ${status.text}
            </div>

            <div class="latest-audit-compliance">
                <span>نسبة المطابقة</span>
                <strong>${complianceValue(audit)}</strong>
            </div>
        </div>
    `;
}


// عرض سجل عمليات التدقيق

// عرض سجل عمليات التدقيق مع إمكانية فتح التقرير
function renderHistory(audits) {
    const container = $("audit-history");

    if (!container) return;

    if (!audits || audits.length === 0) {
        makeEmpty(container, "لا توجد ملفات سابقة.");
        return;
    }

    container.replaceChildren();

    audits.forEach((audit) => {
        const status = statusInfo(audit.status);

        // إنشاء بطاقة قابلة للضغط
        const item = document.createElement("a");

        item.className = "audit-history-item";

        // تمرير معرّف عملية التدقيق إلى صفحة النتائج
        item.href = `./results.html?audit_id=${encodeURIComponent(audit.id)}`;

        item.setAttribute(
            "aria-label",
            `عرض تقرير التدقيق للملف ${audit.filename || "بدون اسم"}`
        );

        // معلومات الملف
        const info = document.createElement("div");
        info.className = "audit-history-info";

        const filename = document.createElement("h3");
        filename.textContent = audit.filename || "ملف بدون اسم";

        const date = document.createElement("p");
        date.textContent = formatDate(audit.createdAt);

        info.append(filename, date);

        // حالة التدقيق
        const statusElement = document.createElement("span");
        statusElement.className = `audit-status ${status.className}`;
        statusElement.textContent = status.text;

        // نسبة المطابقة
        const compliance = document.createElement("span");
        compliance.className = "audit-compliance";
        compliance.textContent = complianceValue(audit);

        // رابط عرض التقرير
        const viewLink = document.createElement("span");
        viewLink.className = "audit-view-link";
        viewLink.textContent = "عرض التقرير";

        item.append(
            info,
            statusElement,
            compliance,
            viewLink
        );

        container.appendChild(item);
    });
}



// حماية النصوص المعروضة في HTML
function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


// متابعة الإشعارات غير المقروءة للطالب

function listenToNotifications(user) {
    const badge = $("headerUnreadCount");

    if (!badge) return;

    const notificationsQuery = query(
        collection(db, "notifications"),
        where("uid", "==", user.uid)
    );

    onSnapshot(
        notificationsQuery,
        (snapshot) => {
            const unreadCount = snapshot.docs.filter((item) => {
                return item.data().isRead !== true;
            }).length;

            badge.textContent = unreadCount;

            badge.style.display =
                unreadCount > 0 ? "inline-flex" : "none";
        },
        (error) => {
            console.error("Notifications error:", error);
            badge.style.display = "none";
        }
    );
}



// تحميل بيانات لوحة الطالب
async function loadDashboard(user) {

    const userSnapshot = await getDoc(
        doc(db, "users", user.uid)
    );

    if (!userSnapshot.exists()) {
        await signOut(auth);
        window.location.replace("./login.html");
        return false;
    }

    const profile = userSnapshot.data();

    // التحقق من حالة الحساب
    if (profile.active !== true) {
        await signOut(auth);
        window.location.replace("./login.html?inactive=1");
        return false;
    }

    // منع المسؤول من دخول لوحة الطالب
    if (profile.role === "admin") {
        window.location.replace("./admin_dashboard.html");
        return false;
    }

    // السماح للطلاب فقط
    if (profile.role !== "student") {
        await signOut(auth);
        window.location.replace("./login.html");
        return false;
    }

    // عرض اسم الطالب
    const userName = $("dashboard-user-name");

    if (userName) {
        userName.textContent =
            profile.fullname ||
            user.displayName ||
            "حساب الطالب";
    }

    // تحميل إشعارات الطالب فقط
    listenToNotifications(user);

    // جلب عمليات التدقيق الخاصة بالطالب
    const auditsQuery = query(
        collection(db, "audits"),
        where("uid", "==", user.uid)
    );

    const snapshot = await getDocs(auditsQuery);

    const audits = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
    }));

    // ترتيب العمليات من الأحدث إلى الأقدم
    // ربط زر عرض النتائج بأحدث تقرير للطالب
const viewResultsButton = $("view-latest-results");

if (viewResultsButton) {
    if (audits.length > 0) {

        // فتح أحدث عملية تدقيق
        viewResultsButton.href =
            `./results.html?audit_id=${encodeURIComponent(audits[0].id)}`;

        viewResultsButton.classList.remove("disabled");
        viewResultsButton.removeAttribute("aria-disabled");

        viewResultsButton.onclick = null;

    } else {

        // لا توجد عمليات تدقيق سابقة
        viewResultsButton.href = "#";
        viewResultsButton.classList.add("disabled");
        viewResultsButton.setAttribute("aria-disabled", "true");

        viewResultsButton.onclick = (event) => {
            event.preventDefault();
            showMessage("لا توجد نتائج تدقيق حتى الآن. ارفعي ملفًا لإجراء أول عملية تدقيق.");
        };
    }
}

    // حساب الملفات قيد المعالجة
    const pending = audits.filter((audit) => {
        return [
            "pending",
            "processing",
            "in_progress"
        ].includes(audit.status);
    }).length;

    // تحديث الإحصائيات
    if ($("uploaded-files-count")) {
        $("uploaded-files-count").textContent =
            String(audits.length);
    }

    if ($("total-audits-count")) {
        $("total-audits-count").textContent =
            String(audits.length);
    }

    if ($("in-progress-count")) {
        $("in-progress-count").textContent =
            String(pending);
    }

    // عرض آخر خمس عمليات
    const recent = audits.slice(0, 5);

    renderLatest(recent[0] || null);
    renderHistory(recent);

    return true;
}


// التحقق من تسجيل الدخول وتحميل لوحة الطالب
onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.replace("./login.html");
        return;
    }

    try {
        await loadDashboard(user);

    } catch (error) {

        console.error("Dashboard load error:", error);

        showMessage(
            "تعذر تحميل بيانات لوحة التحكم. تحققي من اتصال Firebase وصلاحيات Firestore."
        );

        if ($("uploaded-files-count")) {
            $("uploaded-files-count").textContent = "—";
        }

        if ($("total-audits-count")) {
            $("total-audits-count").textContent = "—";
        }

        if ($("in-progress-count")) {
            $("in-progress-count").textContent = "—";
        }

        renderLatest(null);
        renderHistory([]);
    }
});


// تسجيل الخروج
$("dashboard-logout")?.addEventListener("click", async () => {

    const button = $("dashboard-logout");

    button.disabled = true;

    try {
        await signOut(auth);

        window.location.href = "./index.html";

    } catch (error) {

        console.error(error);

        showMessage(
            "تعذر تسجيل الخروج. حاولي مرة أخرى."
        );

        button.disabled = false;
    }
});
