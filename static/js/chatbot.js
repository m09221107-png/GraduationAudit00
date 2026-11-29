
import { auth } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";


// ط¹ظ†ظˆط§ظ† ط®ط¯ظ…ط© FastAPI ط§ظ„ظ…ط­ظ„ظٹط©
const API_BASE_URL = "https://graduation-audit-api.onrender.com";


// ط¹ظ†ط§طµط± ظˆط§ط¬ظ‡ط© ط§ظ„ظ…ط³ط§ط¹ط¯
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


// ط§ظ„طھط£ظƒط¯ ظ…ظ† ظˆط¬ظˆط¯ ظˆط§ط¬ظ‡ط© ط§ظ„ظ…ط³ط§ط¹ط¯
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
    console.warn("ظ„ظ… ظٹطھظ… ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ط¬ظ…ظٹط¹ ط¹ظ†ط§طµط± ط§ظ„ظ…ط³ط§ط¹ط¯ ط§ظ„ط°ظƒظٹ.");
} else if (chatbotWidget.dataset.initialized !== "true") {

    chatbotWidget.dataset.initialized = "true";

    let currentUser = null;
    let isSending = false;


    // ظ…طھط§ط¨ط¹ط© ط­ط§ظ„ط© طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„
    onAuthStateChanged(auth, (user) => {
        currentUser = user;

        if (!user) {
            chatbotInput.placeholder = "ط³ط¬ظ‘ظ„ظٹ ط§ظ„ط¯ط®ظˆظ„ ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ط³ط§ط¹ط¯";
        } else {
            chatbotInput.placeholder = "ط§ظƒطھط¨ظٹ ط³ط¤ط§ظ„ظƒ ظ‡ظ†ط§...";
        }
    });


    // ظپطھط­ ظˆط¥ط؛ظ„ط§ظ‚ ظ†ط§ظپط°ط© ط§ظ„ظ…ط³ط§ط¹ط¯
   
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


    // ط¥ط¶ط§ظپط© ط±ط³ط§ظ„ط© ط¥ظ„ظ‰ ط§ظ„ظ…ط­ط§ط¯ط«ط©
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

        // ط§ط³طھط®ط¯ط§ظ… textContent ظ„ظ…ظ†ط¹ طھظپط³ظٹط± ط§ظ„ط¥ط¬ط§ط¨ط© ظƒظ€ HTML
        bubble.textContent = text;


        const time = document.createElement("span");
        time.className = "message-time";

        time.textContent =
            sender === "bot" ? "ط§ظ„ظ…ط³ط§ط¹ط¯ ط§ظ„ط°ظƒظٹ" : "ط£ظ†طھظگ";


        content.appendChild(bubble);
        content.appendChild(time);

        message.appendChild(avatar);
        message.appendChild(content);

        chatbotMessages.appendChild(message);

        chatbotMessages.scrollTop =
            chatbotMessages.scrollHeight;
    }


    // ط¥ط¸ظ‡ط§ط± ظ…ط¤ط´ط± ط§ظ„ط§ظ†طھط¸ط§ط±
   function showTyping(show) {

    if (typingIndicator) {
        typingIndicator.classList.toggle("show", show);
    }

    chatbotMessages.scrollTop =
        chatbotMessages.scrollHeight;
}

    // ط¥ط±ط³ط§ظ„ ط§ظ„ط³ط¤ط§ظ„ ط¥ظ„ظ‰ ط®ط¯ظ…ط© FastAPI
    async function getBotResponse(question) {

        // ط§ظ„طھط£ظƒط¯ ظ…ظ† ظˆط¬ظˆط¯ ظ…ط³طھط®ط¯ظ… ظ…ط³ط¬ظ„
        const user = currentUser || auth.currentUser;

        if (!user) {
            throw new Error(
                "ظٹط¬ط¨ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط¨ط­ط³ط§ط¨ ط·ط§ظ„ط¨ ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ط³ط§ط¹ط¯ ط§ظ„ط°ظƒظٹ."
            );
        }


        // ط§ظ„ط­طµظˆظ„ ط¹ظ„ظ‰ ط±ظ…ط² Firebase
        const idToken = await user.getIdToken(true);


        // ط¥ط±ط³ط§ظ„ ط§ظ„ط³ط¤ط§ظ„ ط¥ظ„ظ‰ ط§ظ„ط®ط§ط¯ظ…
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


        // ظ‚ط±ط§ط،ط© ط§ظ„ط¥ط¬ط§ط¨ط©
        const data = await response.json().catch(() => ({}));


        if (!response.ok) {

            if (response.status === 401) {
                throw new Error(
                    "ط§ظ†طھظ‡طھ ط¬ظ„ط³ط© ط§ظ„ط¯ط®ظˆظ„. ظٹط±ط¬ظ‰ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظ…ط±ط© ط£ط®ط±ظ‰."
                );
            }

            if (response.status === 403) {
                throw new Error(
                    data.detail || "ظ‡ط°ط§ ط§ظ„ط­ط³ط§ط¨ ط؛ظٹط± ظ…ط³ظ…ظˆط­ ظ„ظ‡ ط¨ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ط³ط§ط¹ط¯."
                );
            }

            throw new Error(
                data.detail || "طھط¹ط°ط± ط§ظ„ط§طھطµط§ظ„ ط¨ط§ظ„ظ…ط³ط§ط¹ط¯ ط§ظ„ط°ظƒظٹ."
            );
        }


        if (!data.success || !data.reply) {
            throw new Error(
                "ظ„ظ… طھطµظ„ ط¥ط¬ط§ط¨ط© طµط­ظٹط­ط© ظ…ظ† ط®ط¯ظ…ط© ط§ظ„ظ…ط³ط§ط¹ط¯."
            );
        }

        return data.reply;
    }


    // ط¥ط±ط³ط§ظ„ ط§ظ„ط±ط³ط§ظ„ط©
    async function sendMessage(text) {

        const question = text.trim();

        if (!question || isSending) {
            return;
        }


        // ط¥ط¶ط§ظپط© ط³ط¤ط§ظ„ ط§ظ„ط·ط§ظ„ط¨
        addMessage(question, "user");

        chatbotInput.value = "";

        isSending = true;
        chatbotSend.disabled = true;
        chatbotInput.disabled = true;

        chatbotSuggestions.style.display = "none";

        showTyping(true);


        try {

            // ط·ظ„ط¨ ط§ظ„ط¥ط¬ط§ط¨ط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط© ظ…ظ† FastAPI
            const answer = await getBotResponse(question);

            showTyping(false);

            addMessage(answer, "bot");

        } catch (error) {

            console.error("Chatbot error:", error);

            showTyping(false);

            addMessage(
                error.message ||
                "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط§ظ„ط§طھطµط§ظ„ ط¨ط§ظ„ظ…ط³ط§ط¹ط¯. ظٹط±ط¬ظ‰ ط§ظ„ظ…ط­ط§ظˆظ„ط© ظ…ط±ط© ط£ط®ط±ظ‰.",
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


    // ط¥ط±ط³ط§ظ„ ط§ظ„ط³ط¤ط§ظ„ ظ…ظ† ط­ظ‚ظ„ ط§ظ„ظƒطھط§ط¨ط©
    chatbotForm.addEventListener("submit", (event) => {

        event.preventDefault();

        sendMessage(chatbotInput.value);

    });


    // طھط´ط؛ظٹظ„ ط§ظ„ط£ط³ط¦ظ„ط© ط§ظ„ظ…ظ‚طھط±ط­ط©
    chatbotSuggestions
        .querySelectorAll("button[data-question]")
        .forEach((button) => {

            button.addEventListener("click", () => {

                const question =
                    button.getAttribute("data-question");

                sendMessage(question);

            });

        });


    // ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ†ط§ظپط°ط© ط¨ط§ط³طھط®ط¯ط§ظ… Escape
    document.addEventListener("keydown", (event) => {

        if (event.key === "Escape") {
            toggleChatbot(false);
        }

    });

}

