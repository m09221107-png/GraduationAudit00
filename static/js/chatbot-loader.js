
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

let chatbotLoaded = false;

async function loadChatbot() {

    if (chatbotLoaded || document.getElementById("chatbotWidget")) {
        return;
    }

    try {

        // تحديد المسار الأساسي انطلاقًا من موقع هذا الملف
        const basePath = new URL("../../", import.meta.url);

        // تحميل CSS
        if (!document.getElementById("chatbot-css")) {

            const css = document.createElement("link");

            css.id = "chatbot-css";
            css.rel = "stylesheet";
            css.href = new URL(
                "static/css/chatbot.css",
                basePath
            ).href;

            document.head.appendChild(css);
        }

        // تحميل واجهة المحادثة
        const htmlUrl = new URL(
            "components/chatbot.html",
            basePath
        );

        const response = await fetch(htmlUrl);

        if (!response.ok) {
            throw new Error("تعذر تحميل واجهة المحادثة");
        }

        const html = await response.text();

        document.body.insertAdjacentHTML("beforeend", html);

        // تحميل JavaScript الخاص بالمحادثة
        await import("./chatbot.js");

        chatbotLoaded = true;

        console.log("تم تحميل المساعد الذكي بنجاح");

    } catch (error) {

        console.error("Chatbot loading error:", error);

    }
}


// التحقق من المستخدم ودوره
onAuthStateChanged(auth, async (user) => {

    if (!user) {
        return;
    }

    try {

        const userRef = doc(db, "users", user.uid);

        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
            return;
        }

        const userData = userSnapshot.data();

        if (userData.role !== "student" || userData.active !== true) {
            return;
        }

        await loadChatbot();

    } catch (error) {

        console.error("Chatbot user verification error:", error);

    }

});
