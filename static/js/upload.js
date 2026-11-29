import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

// خدمة التدقيق المحلية. عند النشر لاحقًا نغيّر هذا العنوان إلى عنوان الخادم المستضاف.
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
    if (bytes < 1024) return `${bytes} بايت`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} ميجابايت`;
}

function displaySelectedFile(file) {
    uploadMessage.hidden = true;
    uploadButton.disabled = true;
    if (!file) {
        selectedFile.classList.remove("visible");
        return;
    }
    if (!file.name.toLowerCase().endsWith(".docx")) {
        showMessage("يرجى اختيار ملف Word بصيغة DOCX فقط.", true);
        fileInput.value = "";
        selectedFile.classList.remove("visible");
        return;
    }
    if (file.size > 20 * 1024 * 1024) {
        showMessage("حجم الملف أكبر من 20 ميجابايت.", true);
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
        showMessage("تعذر التحقق من الحساب. تحققي من اتصال Firebase.", true);
    }
});

uploadForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = fileInput.files?.[0];
    if (!file) {
        showMessage("يرجى اختيار ملف المشروع أولًا.", true);
        return;
    }
    if (!currentUser) {
        showMessage("يجب تسجيل الدخول بحساب طالب قبل رفع الملف.", true);
        return;
    }

    uploadButton.disabled = true;
    uploadButton.querySelector("span:nth-child(2)").textContent = "جارٍ تنفيذ التدقيق...";
    showMessage("تم استلام الملف. يجري الآن فحص التنسيق وبنية المشروع وتحليل المحتوى؛ قد تستغرق العملية بعض الوقت.");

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
            throw new Error(data.detail || "تعذر تنفيذ التدقيق.");
        }
        if (!data.success || !data.auditId) {
            throw new Error("لم تُرجع خدمة التدقيق معرّف التقرير.");
        }

        showMessage("اكتمل التدقيق وحُفظ التقرير. جارٍ فتح النتائج...");
        window.location.href = `./results.html?audit_id=${encodeURIComponent(data.auditId)}`;
    } catch (error) {
        console.error("Upload/audit error:", error);
        showMessage(error.message || "حدث خطأ أثناء رفع الملف وتدقيقه.", true);
        uploadButton.disabled = false;
        uploadButton.querySelector("span:nth-child(2)").textContent = "بدء تدقيق المشروع";
    }
});
