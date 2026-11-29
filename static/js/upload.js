import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

// ط®ط¯ظ…ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ط§ظ„ظ…ط­ظ„ظٹط©. ط¹ظ†ط¯ ط§ظ„ظ†ط´ط± ظ„ط§ط­ظ‚ظ‹ط§ ظ†ط؛ظٹظ‘ط± ظ‡ط°ط§ ط§ظ„ط¹ظ†ظˆط§ظ† ط¥ظ„ظ‰ ط¹ظ†ظˆط§ظ† ط§ظ„ط®ط§ط¯ظ… ط§ظ„ظ…ط³طھط¶ط§ظپ.
const API_BASE_URL = "https://graduation-audit-api.onrender.com";
const fileInput = document.getElementById("project-file");
const selectedFile = document.getElementById("selected-file");
const selectedFileName = document.getElementById("selected-file-name");
const selectedFileSize = document.getElementById("selected-file-size");
const dropArea = document.getElementById("file-drop-area");
const uploadForm = document.getElementById("upload-form");
const uploadButton = document.getElementById("upload-button");
const uploadMessage = document.getElementById("upload-message");

let currentUser = null;

function showMessage(message, isError = false) {
    uploadMessage.hidden = false;
    uploadMessage.textContent = message;
    uploadMessage.classList.toggle("error", isError);
    uploadMessage.scrollIntoView({ behavior: "smooth", block: "center" });
}

function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} ط¨ط§ظٹطھ`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ظƒظٹظ„ظˆط¨ط§ظٹطھ`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} ظ…ظٹط¬ط§ط¨ط§ظٹطھ`;
}

function displaySelectedFile(file) {
    uploadMessage.hidden = true;
    uploadButton.disabled = true;
    if (!file) {
        selectedFile.classList.remove("visible");
        return;
    }
    if (!file.name.toLowerCase().endsWith(".docx")) {
        showMessage("ظٹط±ط¬ظ‰ ط§ط®طھظٹط§ط± ظ…ظ„ظپ Word ط¨طµظٹط؛ط© DOCX ظپظ‚ط·.", true);
        fileInput.value = "";
        selectedFile.classList.remove("visible");
        return;
    }
    if (file.size > 20 * 1024 * 1024) {
        showMessage("ط­ط¬ظ… ط§ظ„ظ…ظ„ظپ ط£ظƒط¨ط± ظ…ظ† 20 ظ…ظٹط¬ط§ط¨ط§ظٹطھ.", true);
        fileInput.value = "";
        selectedFile.classList.remove("visible");
        return;
    }
    selectedFileName.textContent = file.name;
    selectedFileSize.textContent = formatFileSize(file.size);
    selectedFile.classList.add("visible");
    uploadButton.disabled = false;
}

fileInput.addEventListener("change", () => displaySelectedFile(fileInput.files[0]));

["dragenter", "dragover"].forEach((eventName) => {
    dropArea.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();
        dropArea.classList.add("drag-over");
    });
});

["dragleave", "drop"].forEach((eventName) => {
    dropArea.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();
        dropArea.classList.remove("drag-over");
    });
});

dropArea.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInput.files = transfer.files;
    displaySelectedFile(file);
});

onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (!user) {
        window.location.replace("./login.html");
        return;
    }
    try {
        const snapshot = await getDoc(doc(db, "users", user.uid));
        if (!snapshot.exists()) {
            window.location.replace("./login.html");
            return;
        }
        const profile = snapshot.data();
        if (profile.active !== true) {
            window.location.replace("./login.html?inactive=1");
            return;
        }
        if (profile.role === "admin") {
            window.location.replace("./admin_dashboard.html");
            return;
        }
        if (profile.role !== "student") {
            window.location.replace("./login.html");
        }
    } catch (error) {
        console.error("Student access check failed:", error);
        showMessage("طھط¹ط°ط± ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط­ط³ط§ط¨. طھط­ظ‚ظ‚ظٹ ظ…ظ† ط§طھطµط§ظ„ Firebase.", true);
    }
});

uploadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = fileInput.files?.[0];
    if (!file) {
        showMessage("ظٹط±ط¬ظ‰ ط§ط®طھظٹط§ط± ظ…ظ„ظپ ط§ظ„ظ…ط´ط±ظˆط¹ ط£ظˆظ„ظ‹ط§.", true);
        return;
    }
    if (!currentUser) {
        showMessage("ظٹط¬ط¨ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط¨ط­ط³ط§ط¨ ط·ط§ظ„ط¨ ظ‚ط¨ظ„ ط±ظپط¹ ط§ظ„ظ…ظ„ظپ.", true);
        return;
    }

    uploadButton.disabled = true;
    uploadButton.querySelector("span:nth-child(2)").textContent = "ط¬ط§ط±ظچ طھظ†ظپظٹط° ط§ظ„طھط¯ظ‚ظٹظ‚...";
    showMessage("طھظ… ط§ط³طھظ„ط§ظ… ط§ظ„ظ…ظ„ظپ. ظٹط¬ط±ظٹ ط§ظ„ط¢ظ† ظپط­طµ ط§ظ„طھظ†ط³ظٹظ‚ ظˆط¨ظ†ظٹط© ط§ظ„ظ…ط´ط±ظˆط¹ ظˆطھط­ظ„ظٹظ„ ط§ظ„ظ…ط­طھظˆظ‰ط› ظ‚ط¯ طھط³طھط؛ط±ظ‚ ط§ظ„ط¹ظ…ظ„ظٹط© ط¨ط¹ط¶ ط§ظ„ظˆظ‚طھ.");

    try {
        const idToken = await currentUser.getIdToken(true);
        const formData = new FormData();
        formData.append("project_file", file, file.name);

        const response = await fetch(`${API_BASE_URL}/api/audits`, {
            method: "POST",
            headers: { Authorization: `Bearer ${idToken}` },
            body: formData
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.detail || "طھط¹ط°ط± طھظ†ظپظٹط° ط§ظ„طھط¯ظ‚ظٹظ‚.");
        }
        if (!data.success || !data.auditId) {
            throw new Error("ظ„ظ… طھظڈط±ط¬ط¹ ط®ط¯ظ…ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ظ…ط¹ط±ظ‘ظپ ط§ظ„طھظ‚ط±ظٹط±.");
        }

        showMessage("ط§ظƒطھظ…ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚ ظˆط­ظڈظپط¸ ط§ظ„طھظ‚ط±ظٹط±. ط¬ط§ط±ظچ ظپطھط­ ط§ظ„ظ†طھط§ط¦ط¬...");
        window.location.href = `./results.html?audit_id=${encodeURIComponent(data.auditId)}`;
    } catch (error) {
        console.error("Upload/audit error:", error);
        showMessage(error.message || "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط±ظپط¹ ط§ظ„ظ…ظ„ظپ ظˆطھط¯ظ‚ظٹظ‚ظ‡.", true);
        uploadButton.disabled = false;
        uploadButton.querySelector("span:nth-child(2)").textContent = "ط¨ط¯ط، طھط¯ظ‚ظٹظ‚ ط§ظ„ظ…ط´ط±ظˆط¹";
    }
});

