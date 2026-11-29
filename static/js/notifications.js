import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    collection,
    query,
    where,
    getDocs,
    getDoc,
    doc,
    updateDoc,
    writeBatch
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const notificationsList = document.getElementById("notifications-list");
const loadingElement = document.getElementById("notifications-loading");
const emptyElement = document.getElementById("notifications-empty");
const messageElement = document.getElementById("notifications-message");
const unreadCountElement = document.getElementById("headerUnreadCount");
const markAllButton = document.getElementById("mark-all-read");
const logoutButton = document.getElementById("notifications-logout");

let currentUser = null;
let currentNotifications = [];


/* عرض رسالة للمستخدم */
function showMessage(message, type = "info") {
    messageElement.textContent = message;
    messageElement.hidden = false;
    messageElement.className = `notifications-message ${type}`;
}


/* إخفاء رسالة الصفحة */
function hideMessage() {
    messageElement.hidden = true;
    messageElement.textContent = "";
}


/* حماية النصوص عند عرضها داخل HTML */
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}


/* تحويل التاريخ إلى صيغة مقروءة */
function formatDate(value) {
    if (!value) {
        return "تاريخ غير محدد";
    }

    let date;

    if (typeof value.toDate === "function") {
        date = value.toDate();
    } else {
        date = new Date(value);
    }

    if (Number.isNaN(date.getTime())) {
        return "تاريخ غير محدد";
    }

    return new Intl.DateTimeFormat("ar-LY", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(date);
}


/* تحديد أيقونة الإشعار */
function getNotificationIcon(type) {
    if (type === "audit") {
        return "fact_check";
    }

    if (type === "rules") {
        return "settings";
    }

    return "info";
}


/* تحديد لون الإشعار */
function getNotificationClass(type) {
    if (type === "audit") {
        return "notification-audit";
    }

    if (type === "rules") {
        return "notification-rules";
    }

    return "notification-general";
}


/* تحديث عداد الإشعارات غير المقروءة */
function updateUnreadCount(notifications) {
    const unreadCount = notifications.filter(
        item => item.isRead !== true
    ).length;

    if (unreadCount > 0) {
        unreadCountElement.textContent = unreadCount;
        unreadCountElement.style.display = "flex";
    } else {
        unreadCountElement.textContent = "0";
        unreadCountElement.style.display = "none";
    }

    markAllButton.hidden = unreadCount === 0;
}


/* إنشاء بطاقة إشعار */
function createNotificationCard(item) {
    const isRead = item.isRead === true;

    const article = document.createElement("article");

    article.className = `notification-item ${isRead ? "read" : "unread"}`;

    const iconClass = getNotificationClass(item.type);
    const icon = getNotificationIcon(item.type);

    article.innerHTML = `
        <div class="notification-icon ${iconClass}">
            <span class="material-symbols-outlined">
                ${icon}
            </span>
        </div>

        <div class="notification-content">

            <div class="notification-title-row">
                <h3>${escapeHTML(item.title || "إشعار جديد")}</h3>

                ${!isRead
                    ? '<span class="notification-new-label">جديد</span>'
                    : ""
                }
            </div>

            <p>${escapeHTML(item.message || "")}</p>

            <div class="notification-footer">

                <span class="notification-date">
                    <span class="material-symbols-outlined">schedule</span>
                    ${escapeHTML(formatDate(item.createdAt))}
                </span>

                ${
                    !isRead
                        ? `
                            <button type="button"
                                    class="notification-read-button"
                                    data-notification-id="${escapeHTML(item.id)}">

                                <span class="material-symbols-outlined">
                                    mark_email_read
                                </span>

                                تحديد كمقروء
                            </button>
                        `
                        : `
                            <span class="notification-read-label">
                                <span class="material-symbols-outlined">
                                    check_circle
                                </span>
                                تمت القراءة
                            </span>
                        `
                }

            </div>

        </div>

        ${!isRead ? '<span class="notification-unread-dot"></span>' : ""}
    `;

    return article;
}


/* عرض الإشعارات */
function renderNotifications(notifications) {
    currentNotifications = notifications;

    notificationsList.innerHTML = "";

    loadingElement.hidden = true;

    updateUnreadCount(notifications);

    if (notifications.length === 0) {
        notificationsList.hidden = true;
        emptyElement.hidden = false;
        return;
    }

    emptyElement.hidden = true;
    notificationsList.hidden = false;

    notifications.forEach(item => {
        notificationsList.appendChild(
            createNotificationCard(item)
        );
    });
}


/* جلب إشعارات الطالب */
async function loadNotifications() {
    if (!currentUser) {
        return;
    }

    hideMessage();

    loadingElement.hidden = false;
    emptyElement.hidden = true;
    notificationsList.hidden = true;

    try {
        const notificationsQuery = query(
            collection(db, "notifications"),
            where("uid", "==", currentUser.uid)
        );

        const snapshot = await getDocs(notificationsQuery);

        const notifications = snapshot.docs.map(document => ({
            id: document.id,
            ...document.data()
        }));

        /* ترتيب الإشعارات من الأحدث إلى الأقدم */
        notifications.sort((first, second) => {
            const firstDate = first.createdAt?.toDate
                ? first.createdAt.toDate()
                : new Date(first.createdAt || 0);

            const secondDate = second.createdAt?.toDate
                ? second.createdAt.toDate()
                : new Date(second.createdAt || 0);

            return secondDate - firstDate;
        });

        renderNotifications(notifications);

    } catch (error) {
        console.error("تعذر تحميل الإشعارات:", error);

        loadingElement.hidden = true;
        notificationsList.hidden = true;
        emptyElement.hidden = true;

        showMessage(
            "حدث خطأ أثناء تحميل الإشعارات. يرجى المحاولة مرة أخرى.",
            "error"
        );
    }
}


/* تحديد إشعار واحد كمقروء */
notificationsList.addEventListener("click", async (event) => {
    const button = event.target.closest(".notification-read-button");

    if (!button || !currentUser) {
        return;
    }

    const notificationId = button.dataset.notificationId;

    if (!notificationId) {
        return;
    }

    button.disabled = true;

    try {
        const notificationRef = doc(
            db,
            "notifications",
            notificationId
        );

        await updateDoc(notificationRef, {
            isRead: true
        });

        await loadNotifications();

        showMessage("تم تحديد الإشعار كمقروء.", "success");

    } catch (error) {
        console.error("تعذر تحديث الإشعار:", error);

        button.disabled = false;

        showMessage(
            "تعذر تحديد الإشعار كمقروء. حاولي مرة أخرى.",
            "error"
        );
    }
});


/* تحديد جميع الإشعارات كمقروءة */
markAllButton.addEventListener("click", async () => {
    if (!currentUser) {
        return;
    }

    const unreadNotifications = currentNotifications.filter(
        item => item.isRead !== true
    );

    if (unreadNotifications.length === 0) {
        return;
    }

    markAllButton.disabled = true;

    try {
        /* تقسيم العمليات إلى دفعات لتجنب حد Firestore */
        for (let index = 0; index < unreadNotifications.length; index += 450) {
            const batch = writeBatch(db);

            const group = unreadNotifications.slice(index, index + 450);

            group.forEach(item => {
                const notificationRef = doc(
                    db,
                    "notifications",
                    item.id
                );

                batch.update(notificationRef, {
                    isRead: true
                });
            });

            await batch.commit();
        }

        await loadNotifications();

        showMessage("تم تحديد جميع الإشعارات كمقروءة.", "success");

    } catch (error) {
        console.error("تعذر تحديث جميع الإشعارات:", error);

        showMessage(
            "تعذر تحديد جميع الإشعارات كمقروءة.",
            "error"
        );

    } finally {
        markAllButton.disabled = false;
    }
});


/* تسجيل الخروج */
logoutButton.addEventListener("click", async () => {
    try {
        await signOut(auth);
        window.location.href = "./index.html";

    } catch (error) {
        console.error("تعذر تسجيل الخروج:", error);

        showMessage(
            "حدث خطأ أثناء تسجيل الخروج.",
            "error"
        );
    }
});


/* التحقق من المستخدم ونوع الحساب */
onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = "./login.html";
        return;
    }

    try {
        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
            await signOut(auth);
            window.location.href = "./login.html";
            return;
        }

        const userData = userSnapshot.data();

        if (userData.active !== true) {
            await signOut(auth);
            window.location.href = "./login.html";
            return;
        }

        if (userData.role === "admin") {
            window.location.href = "./admin_dashboard.html";
            return;
        }

        if (userData.role !== "student") {
            await signOut(auth);
            window.location.href = "./login.html";
            return;
        }

        currentUser = user;

        await loadNotifications();

    } catch (error) {
        console.error("تعذر التحقق من الحساب:", error);

        loadingElement.hidden = true;

        showMessage(
            "تعذر التحقق من بيانات الحساب. يرجى تحديث الصفحة.",
            "error"
        );
    }
});