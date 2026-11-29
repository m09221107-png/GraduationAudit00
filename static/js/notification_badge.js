
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    collection,
    query,
    where,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

let unsubscribeNotifications = null;

onAuthStateChanged(auth, (user) => {
    if (unsubscribeNotifications) {
        unsubscribeNotifications();
        unsubscribeNotifications = null;
    }

    const badge = document.getElementById("headerUnreadCount");

    if (!badge) return;

    if (!user) {
        badge.style.display = "none";
        return;
    }

    const notificationsQuery = query(
        collection(db, "notifications"),
        where("uid", "==", user.uid)
    );

    unsubscribeNotifications = onSnapshot(
        notificationsQuery,
        (snapshot) => {
            const unreadCount = snapshot.docs.filter(
                item => item.data().isRead !== true
            ).length;

            badge.textContent = unreadCount;

            badge.style.display =
                unreadCount > 0 ? "flex" : "none";
        },
        (error) => {
            console.error("خطأ في تحديث عداد الإشعارات:", error);
        }
    );
});
