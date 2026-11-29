
import { auth } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";


// عنوان خدمة FastAPI المحلية
const API_BASE_URL = "https://graduation-audit-api.onrender.com";


// عناصر واجهة المساعد
const chatbotWidget = document.getElementById("chatbotWidget");
const chatbotToggle = document.getElementById("chatbotToggle");
const chatbotWindow = document.getElementById("chatbotWindow");
const chatbotMinimize = document.getElementById("chatbotMinimize");

const chatbotForm = document.getElementById("chatbotForm");
const chatbotInput = document.getElementById("chatbotInput");
const chatbotMessages = document.getElementById("chatbotMessages");
const chatbotSend = document.getElementById("chatbotSend");

const typingIndicator = document.getElementById("typingIndicator");
const chatbotSuggestions = document.getElementById("chatbotSuggestions");


// التأكد من وجود واجهة المساعد
if (
    !chatbotWidget ||
    !chatbotToggle ||
    !chatbotWindow ||
    !chatbotMinimize ||
    !chatbotForm ||
    !chatbotInput ||
    !chatbotMessages ||
    !chatbotSend ||
    !chatbotSuggestions
) {
    console.warn("لم يتم العثور على جميع عناصر المساعد الذكي.");
} else if (chatbotWidget.dataset.initialized !== "true") {

    chatbotWidget.dataset.initialized = "true";

    let currentUser = null;
    let isSending = false;


    // متابعة حالة تسجيل الدخول
    onAuthStateChanged(auth, (user) => {
        currentUser = user;

        if (!user) {
            chatbotInput.placeholder = "سجّلي الدخول لاستخدام المساعد";
        } else {
            chatbotInput.placeholder = "اكتبي سؤالك هنا...";
        }
    });


    // فتح وإغلاق نافذة المساعد
   
function toggleChatbot(open) {

    if (!open && chatbotWindow.contains(document.activeElement)) {
        chatbotToggle.focus();
    }

    chatbotWidget.classList.toggle("active", open);

    chatbotToggle.setAttribute(
        "aria-expanded",
        String(open)
    );

    chatbotWindow.setAttribute(
        "aria-hidden",
        String(!open)
    );

    if (open) {
        chatbotInput.focus();
    }
}



    chatbotToggle.addEventListener("click", () => {

        const isOpen = chatbotWidget.classList.contains("active");

        toggleChatbot(!isOpen);

    });


    chatbotMinimize.addEventListener("click", () => {
        toggleChatbot(false);
    });


    // إضافة رسالة إلى المحادثة
    function addMessage(text, sender) {

        const message = document.createElement("div");

        message.className =
            "chatbot-message " +
            (sender === "bot" ? "bot-message" : "user-message");


        const avatar = document.createElement("div");
        avatar.className = "message-avatar";

        const icon = document.createElement("span");
        icon.className = "material-symbols-outlined";

        icon.textContent =
            sender === "bot" ? "smart_toy" : "person";

        avatar.appendChild(icon);


        const content = document.createElement("div");
        content.className = "message-content";


        const bubble = document.createElement("div");
        bubble.className = "message-bubble";

        // استخدام textContent لمنع تفسير الإجابة كـ HTML
        bubble.textContent = text;


        const time = document.createElement("span");
        time.className = "message-time";

        time.textContent =
            sender === "bot" ? "المساعد الذكي" : "أنتِ";


        content.appendChild(bubble);
        content.appendChild(time);

        message.appendChild(avatar);
        message.appendChild(content);

        chatbotMessages.appendChild(message);

        chatbotMessages.scrollTop =
            chatbotMessages.scrollHeight;
    }


    // إظهار مؤشر الانتظار
   function showTyping(show) {

    if (typingIndicator) {
        typingIndicator.classList.toggle("show", show);
    }

    chatbotMessages.scrollTop =
        chatbotMessages.scrollHeight;
}

    // إرسال السؤال إلى خدمة FastAPI
    async function getBotResponse(question) {

        // التأكد من وجود مستخدم مسجل
        const user = currentUser || auth.currentUser;

        if (!user) {
            throw new Error(
                "يجب تسجيل الدخول بحساب طالب لاستخدام المساعد الذكي."
            );
        }


        // الحصول على رمز Firebase
        const idToken = await user.getIdToken(true);


        // إرسال السؤال إلى الخادم
        const response = await fetch(
            `${API_BASE_URL}/api/chatbot`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${idToken}`
                },

                body: JSON.stringify({
                    message: question
                })
            }
        );


        // قراءة الإجابة
        const data = await response.json().catch(() => ({}));


        if (!response.ok) {

            if (response.status === 401) {
                throw new Error(
                    "انتهت جلسة الدخول. يرجى تسجيل الدخول مرة أخرى."
                );
            }

            if (response.status === 403) {
                throw new Error(
                    data.detail || "هذا الحساب غير مسموح له باستخدام المساعد."
                );
            }

            throw new Error(
                data.detail || "تعذر الاتصال بالمساعد الذكي."
            );
        }


        if (!data.success || !data.reply) {
            throw new Error(
                "لم تصل إجابة صحيحة من خدمة المساعد."
            );
        }

        return data.reply;
    }


    // إرسال الرسالة
    async function sendMessage(text) {

        const question = text.trim();

        if (!question || isSending) {
            return;
        }


        // إضافة سؤال الطالب
        addMessage(question, "user");

        chatbotInput.value = "";

        isSending = true;
        chatbotSend.disabled = true;
        chatbotInput.disabled = true;

        chatbotSuggestions.style.display = "none";

        showTyping(true);


        try {

            // طلب الإجابة الحقيقية من FastAPI
            const answer = await getBotResponse(question);

            showTyping(false);

            addMessage(answer, "bot");

        } catch (error) {

            console.error("Chatbot error:", error);

            showTyping(false);

            addMessage(
                error.message ||
                "حدث خطأ أثناء الاتصال بالمساعد. يرجى المحاولة مرة أخرى.",
                "bot"
            );

        } finally {

            isSending = false;

            chatbotSend.disabled = false;
            chatbotInput.disabled = false;

            chatbotInput.focus();

            chatbotMessages.scrollTop =
                chatbotMessages.scrollHeight;
        }
    }


    // إرسال السؤال من حقل الكتابة
    chatbotForm.addEventListener("submit", (event) => {

        event.preventDefault();

        sendMessage(chatbotInput.value);

    });


    // تشغيل الأسئلة المقترحة
    chatbotSuggestions
        .querySelectorAll("button[data-question]")
        .forEach((button) => {

            button.addEventListener("click", () => {

                const question =
                    button.getAttribute("data-question");

                sendMessage(question);

            });

        });


    // إغلاق النافذة باستخدام Escape
    document.addEventListener("keydown", (event) => {

        if (event.key === "Escape") {
            toggleChatbot(false);
        }

    });

}
