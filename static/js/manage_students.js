
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";


const API_BASE_URL = "https://graduation-audit-api.onrender.com";

const studentsList = document.getElementById("students-list");
const studentsEmpty = document.getElementById("students-empty");
const searchInput = document.getElementById("student-search");
const filterSelect = document.getElementById("student-filter");
const refreshButton = document.getElementById("refresh-students");
const messageBox = document.getElementById("students-message");
const printButton = document.getElementById("print-students");

let currentAdmin = null;
let studentsCache = [];


/* عرض رسائل النظام */
function showMessage(message, type = "info") {
    messageBox.textContent = message;
    messageBox.className = `students-message ${type}`;
    messageBox.hidden = false;
}


/* إخفاء رسالة النظام */
function hideMessage() {
    messageBox.hidden = true;
    messageBox.textContent = "";
}


/* حماية النصوص عند عرض بيانات الطلاب */
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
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


/* الحصول على رمز دخول المسؤول */
async function getAdminToken() {
    if (!currentAdmin) {
        throw new Error("يجب تسجيل الدخول بحساب المسؤول.");
    }

    return await currentAdmin.getIdToken();
}


/* إرسال الطلبات إلى FastAPI */
async function apiRequest(endpoint, options = {}) {
    const token = await getAdminToken();

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,

        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    let data = {};

    try {
        data = await response.json();
    } catch {
        throw new Error("استجابة الخادم غير صالحة.");
    }

    if (!response.ok) {
        throw new Error(
            data.detail || "تعذر تنفيذ الطلب. حاولي مرة أخرى."
        );
    }

    return data;
}


/* تحديث الإحصائيات */
function updateStatistics(data) {
    document.getElementById("total-students").textContent =
        data.total ?? 0;

    document.getElementById("active-students").textContent =
        data.active ?? 0;

    document.getElementById("inactive-students").textContent =
        data.inactive ?? 0;
}


/* تنسيق تاريخ التسجيل */
function formatDate(value) {
    if (!value) return "غير متوفر";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "غير متوفر";
    }

    return new Intl.DateTimeFormat("ar-LY", {
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(date);
}


/* إنشاء بطاقة الطالب */
function createStudentCard(student) {
    const isActive = student.active === true;

    const statusText = isActive ? "نشط" : "غير نشط";
    const actionText = isActive ? "تعطيل الحساب" : "تفعيل الحساب";
    const actionIcon = isActive ? "block" : "check_circle";
    const actionClass = isActive ? "deactivate" : "activate";

    return `
        <article class="student-account-card">

            <div class="student-account-main">

                <div class="student-avatar">
                    <span class="material-symbols-outlined">
                        person
                    </span>
                </div>

                <div class="student-account-info">

                    <h3>${escapeHTML(student.fullname || "بدون اسم")}</h3>

                    <p class="student-email">
                        <span class="material-symbols-outlined">mail</span>
                        ${escapeHTML(student.email || "لا يوجد بريد إلكتروني")}
                    </p>

                    <p class="student-created">
                        <span class="material-symbols-outlined">calendar_month</span>
                        تاريخ التسجيل: ${escapeHTML(formatDate(student.createdAt))}
                    </p>

                </div>

            </div>

            <div class="student-account-actions">

                <span class="student-status ${isActive ? "is-active" : "is-inactive"}">
                    <span class="student-status-dot"></span>
                    ${statusText}
                </span>

                <button
                    type="button"
                    class="student-status-button ${actionClass}"
                    data-uid="${escapeHTML(student.uid)}"
                    data-active="${isActive}"
                >
                    <span class="material-symbols-outlined">
                        ${actionIcon}
                    </span>
                    ${actionText}
                </button>

                <button
                    type="button"
                    class="student-delete-button"
                    data-uid="${escapeHTML(student.uid)}"
                >
                    <span class="material-symbols-outlined">
                        delete
                    </span>
                    حذف الحساب
                </button>

            </div>

        </article>
    `;
}


/* عرض القائمة بحسب البحث والتصفية */
function renderStudents() {
    const searchValue = searchInput.value.trim().toLowerCase();
    const filterValue = filterSelect.value;

    const filteredStudents = studentsCache.filter(student => {

        const name = String(student.fullname || "").toLowerCase();
        const email = String(student.email || "").toLowerCase();

        const matchesSearch =
            name.includes(searchValue) ||
            email.includes(searchValue);

        const matchesStatus =
            filterValue === "all" ||
            (filterValue === "active" && student.active === true) ||
            (filterValue === "inactive" && student.active !== true);

        return matchesSearch && matchesStatus;
    });

    if (filteredStudents.length === 0) {
        studentsList.innerHTML = "";
        studentsEmpty.hidden = false;
        return;
    }

    studentsEmpty.hidden = true;

    studentsList.innerHTML = filteredStudents
        .map(createStudentCard)
        .join("");
}


/* تحميل حسابات الطلاب من الخادم */
async function loadStudents() {
    hideMessage();

    studentsList.innerHTML = `
        <div class="students-loading">
            <span class="material-symbols-outlined">progress_activity</span>
            <p>جارٍ تحميل حسابات الطلاب...</p>
        </div>
    `;

    studentsEmpty.hidden = true;
    refreshButton.disabled = true;

    try {
        const data = await apiRequest("/api/admin/students");

        if (!data.success || !Array.isArray(data.students)) {
            throw new Error("لم يتم استلام قائمة حسابات صحيحة.");
        }

        studentsCache = data.students;

        updateStatistics(data);
        renderStudents();

    } catch (error) {
        console.error("خطأ تحميل حسابات الطلاب:", error);

        studentsList.innerHTML = "";

        showMessage(
            error.message || "تعذر تحميل حسابات الطلاب.",
            "error"
        );

    } finally {
        refreshButton.disabled = false;
    }
}


/* تغيير حالة حساب الطالب */
async function changeStudentStatus(button) {
    const studentUid = button.dataset.uid;
    const currentlyActive = button.dataset.active === "true";

    const newStatus = !currentlyActive;

    const student = studentsCache.find(item => item.uid === studentUid);

    if (!student) {
        showMessage("تعذر العثور على حساب الطالب.", "error");
        return;
    }

    const actionMessage = newStatus
        ? `هل تريدين تفعيل حساب الطالب ${student.fullname}؟`
        : `هل تريدين تعطيل حساب الطالب ${student.fullname}؟`;

    if (!window.confirm(actionMessage)) {
        return;
    }

    button.disabled = true;

    try {
        const data = await apiRequest(
            `/api/admin/students/${encodeURIComponent(studentUid)}/status`,
            {
                method: "PATCH",
                body: JSON.stringify({
                    active: newStatus
                })
            }
        );

        if (!data.success) {
            throw new Error("لم يتم تحديث حالة الحساب.");
        }

        showMessage(
            data.message || "تم تحديث حالة الحساب بنجاح.",
            "success"
        );

        await loadStudents();

    } catch (error) {
        console.error("خطأ تغيير حالة الطالب:", error);

        showMessage(
            error.message || "تعذر تغيير حالة الحساب.",
            "error"
        );

        button.disabled = false;
    }
}


/* حذف حساب الطالب */
async function deleteStudent(button) {
    const studentUid = button.dataset.uid;

    const student = studentsCache.find(
        item => item.uid === studentUid
    );

    if (!student) {
        showMessage("تعذر العثور على حساب الطالب.", "error");
        return;
    }

    const confirmed = window.confirm(
        `هل أنتِ متأكدة من حذف حساب الطالب ${student.fullname || ""}؟\n\n` +
        "سيتم حذف حساب الدخول وسجل الطالب من النظام، ولا يمكن التراجع عن هذه العملية."
    );

    if (!confirmed) {
        return;
    }

    button.disabled = true;

    try {
        const data = await apiRequest(
            `/api/admin/students/${encodeURIComponent(studentUid)}`,
            {
                method: "DELETE"
            }
        );

        if (!data.success) {
            throw new Error("لم يتم حذف الحساب.");
        }

        showMessage(
            data.message || "تم حذف حساب الطالب بنجاح.",
            "success"
        );

        await loadStudents();

    } catch (error) {
        console.error("خطأ حذف حساب الطالب:", error);

        showMessage(
            error.message || "تعذر حذف حساب الطالب.",
            "error"
        );

        button.disabled = false;
    }
}


/* طباعة الحسابات الظاهرة بعد البحث والتصفية */
function printStudents() {
    const searchValue = searchInput.value.trim().toLowerCase();
    const filterValue = filterSelect.value;

    const filteredStudents = studentsCache.filter(student => {

        const name = String(student.fullname || "").toLowerCase();
        const email = String(student.email || "").toLowerCase();

        const matchesSearch =
            name.includes(searchValue) ||
            email.includes(searchValue);

        const matchesStatus =
            filterValue === "all" ||
            (filterValue === "active" && student.active === true) ||
            (filterValue === "inactive" && student.active !== true);

        return matchesSearch && matchesStatus;
    });

    if (filteredStudents.length === 0) {
        showMessage("لا توجد حسابات لطباعتها.", "info");
        return;
    }

    const rows = filteredStudents.map((student, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(student.fullname || "بدون اسم")}</td>
            <td>${escapeHTML(student.email || "غير متوفر")}</td>
            <td>${student.active ? "نشط" : "غير نشط"}</td>
            <td>${escapeHTML(formatDate(student.createdAt))}</td>
        </tr>
    `).join("");

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        showMessage(
            "تعذر فتح نافذة الطباعة. اسمحي بالنوافذ المنبثقة للموقع.",
            "error"
        );
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>قائمة حسابات الطلبة</title>

            <style>
                body {
                    font-family: Arial, sans-serif;
                    direction: rtl;
                    padding: 25px;
                    color: #183C35;
                }

                h2 {
                    text-align: center;
                    margin-bottom: 8px;
                }

                .print-info {
                    text-align: center;
                    margin-bottom: 25px;
                    color: #555;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                }

                th, td {
                    border: 1px solid #ccc;
                    padding: 10px;
                    text-align: right;
                }

                th {
                    background: #F1F3EA;
                    color: #183C35;
                }

                tr {
                    page-break-inside: avoid;
                }

                @media print {
                    body {
                        padding: 0;
                    }

                    th {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                }
            </style>
        </head>

        <body>

            <h2>قائمة حسابات الطلبة</h2>

            <p class="print-info">
                إجمالي الحسابات: ${filteredStudents.length}
            </p>

            <table>
                <thead>
                    <tr>
                        <th>م</th>
                        <th>اسم الطالب</th>
                        <th>البريد الإلكتروني</th>
                        <th>حالة الحساب</th>
                        <th>تاريخ التسجيل</th>
                    </tr>
                </thead>

                <tbody>
                    ${rows}
                </tbody>
            </table>

            <script>
                window.onload = function () {
                    window.print();
                };
            <\/script>

        </body>
        </html>
    `);

    printWindow.document.close();
}


/* التحقق من صلاحية المسؤول */
onAuthStateChanged(auth, async user => {

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    try {
        const profileSnapshot = await getDoc(
            doc(db, "users", user.uid)
        );

        if (!profileSnapshot.exists()) {
            await signOut(auth);
            window.location.href = "login.html";
            return;
        }

        const profile = profileSnapshot.data();

        if (profile.role !== "admin" || profile.active !== true) {
            window.location.href = "dashboard.html";
            return;
        }

        currentAdmin = user;

        await loadStudents();

    } catch (error) {
        console.error("تعذر التحقق من حساب المسؤول:", error);

        showMessage(
            "تعذر التحقق من صلاحيات الحساب. أعيدي تحميل الصفحة.",
            "error"
        );
    }
});


/* البحث والتصفية */
searchInput.addEventListener("input", renderStudents);

filterSelect.addEventListener("change", renderStudents);


/* تحديث القائمة */
refreshButton.addEventListener("click", loadStudents);


/* زر طباعة الحسابات */
if (printButton) {
    printButton.addEventListener("click", printStudents);
}


/* أزرار تفعيل وتعطيل وحذف الحسابات */
studentsList.addEventListener("click", event => {

    const statusButton = event.target.closest(
        ".student-status-button"
    );

    if (statusButton && !statusButton.disabled) {
        changeStudentStatus(statusButton);
        return;
    }

    const deleteButton = event.target.closest(
        ".student-delete-button"
    );

    if (deleteButton && !deleteButton.disabled) {
        deleteStudent(deleteButton);
    }
});
