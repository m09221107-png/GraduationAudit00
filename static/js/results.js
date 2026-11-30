import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
}

function showEmpty(container, title, description) {
    container.replaceChildren();
    const box = el("div", "empty-results");
    box.append(
        el("span", "material-symbols-outlined", "info"),
        el("h3", "", title),
        el("p", "", description)
    );
    container.appendChild(box);
}

function renderFindings(results) {
    const container = $("findings-list");
    if (!container) return;
    container.replaceChildren();
    if (!Array.isArray(results) || results.length === 0) {
        showEmpty(container, "لا توجد ملاحظات مسجلة", "لم يتم العثور على مخالفات أو ملاحظات في الفحوصات المنفذة.");
        return;
    }

    results.forEach((item, index) => {
        const status = item.status || "warning";
        const warning = ["warning", "review"].includes(status);
        const card = el("article", `finding-card ${status === "error" ? "error" : warning ? "warning" : "other"}`);
        const top = el("div", "finding-top");
        const titleWrap = el("div", "finding-title-wrap");
        titleWrap.append(
            el("span", "finding-number", index + 1),
            el("h3", "finding-title", item.ruleName || item.type || item.checkType || "ملاحظة تدقيق")
        );
        top.append(
            titleWrap,
            el("span", `status-label ${status === "error" ? "status-error" : warning ? "status-warning" : "status-other"}`,
                status === "error" ? "تعذر الفحص" : warning ? "يحتاج إلى مراجعة" : "ملاحظة")
        );
        card.appendChild(top);
        if (item.message) card.appendChild(el("p", "finding-detail", item.message));

        const paragraphText = item.paragraphText || item.offendingText;
        if (paragraphText) {
            const wrap = el("div", "finding-text-wrap");
            wrap.append(el("span", "finding-text-label", "النص المرتبط بالملاحظة"), el("div", "finding-text", paragraphText));
            card.appendChild(wrap);
        }

        const values = el("div", "finding-values");
        if (item.expected !== undefined && item.expected !== null) {
            const value = el("div", "finding-value-item");
            value.append(el("span", "", "القيمة المطلوبة"), el("strong", "", item.expected));
            values.appendChild(value);
        }
        if (item.actual !== undefined && item.actual !== null) {
            const value = el("div", "finding-value-item");
            value.append(el("span", "", "القيمة الفعلية"), el("strong", "", item.actual));
            values.appendChild(value);
        }
        if (values.children.length) card.appendChild(values);
        if (item.suggestion) {
            const suggestion = el("div", "finding-suggestion");
            suggestion.append(el("strong", "", "التوصية"), el("p", "", item.suggestion));
            card.appendChild(suggestion);
        }
        const location = el("div", "location-info");
        if (item.filePage !== undefined && item.filePage !== null) location.appendChild(el("span", "", `رقم الصفحة: ${item.filePage}`));
        if (item.paragraph !== undefined && item.paragraph !== null) location.appendChild(el("span", "", `رقم الفقرة: ${item.paragraph}`));
        if (location.children.length) card.appendChild(location);
        container.appendChild(card);
    });
}

function renderAI(analysis, error) {
    const container = $("ai-analysis-content");
    if (!container) return;
    container.replaceChildren();
    if (analysis) {
        const card = el("div", "ai-card");
        card.appendChild(el("div", "ai-result-text", analysis));
        container.appendChild(card);
    } else {
        showEmpty(container, "لا تتوفر نتيجة للتحليل", error || "لم تتوفر نتيجة لتحليل المحتوى الأكاديمي.");
    }
}

function renderAudit(data) {
        // تحديث حالة التدقيق
    const auditStatus = $("audit-status");

    if (auditStatus) {
        const status = data.status;

        if (status === "completed") {
            auditStatus.replaceChildren(
                el("span", "material-symbols-outlined", "check_circle"),
                document.createTextNode(" مكتمل")
            );
            auditStatus.className = "file-status-completed";
        } else {
            auditStatus.replaceChildren(
                el("span", "material-symbols-outlined", "info"),
                document.createTextNode(" قيد المعالجة")
            );
            auditStatus.className = "file-status-completed";
        }
    }
    const results = Array.isArray(data.results) ? data.results : [];
    const errors = results.filter((item) => item.status === "error").length;
    const warnings = results.filter((item) => ["warning", "review"].includes(item.status)).length;

    if ($("error-count")) $("error-count").textContent = errors;
    if ($("warning-count")) $("warning-count").textContent = warnings;
    if ($("total-count")) $("total-count").textContent = results.length;
    if ($("file-results-count")) $("file-results-count").textContent = results.length;
    if ($("filename")) $("filename").textContent = data.filename || "غير محدد";
    if ($("paragraph-count")) $("paragraph-count").textContent = data.paragraphCount ?? "—";

    const compliance = data.compliance || {};
    if (compliance.percentage !== undefined && compliance.percentage !== null) {
        const percentage = Math.max(0, Math.min(100, Number(compliance.percentage) || 0));
        if ($("compliance-percentage")) $("compliance-percentage").textContent = `${percentage}%`;
        if ($("compliance-progress-label")) $("compliance-progress-label").textContent = `${percentage}%`;
        if ($("compliance-circle")) $("compliance-circle").style.setProperty("--score", `${percentage}%`);
        if ($("compliance-fill")) $("compliance-fill").style.width = `${percentage}%`;
    }
    const values = {
        "matched-count": compliance.matched,
        "unmatched-count": compliance.not_matched,
        "uncheckable-count": compliance.uncheckable,
        "checked-total": compliance.checked_total,
        "rules-total": compliance.total
    };
    Object.entries(values).forEach(([id, value]) => { if ($(id)) $(id).textContent = value ?? "—"; });
    renderFindings(results);
    renderAI(data.contentAnalysis, data.contentAnalysisError);
}

function showPageError(message) {
    renderFindings([]);
    renderAI(null, message);
    if ($("filename")) $("filename").textContent = "تعذر تحميل التقرير";
}

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.replace("./login.html");
        return;
    }
    try {
        const auditId = new URLSearchParams(window.location.search).get("audit_id");
        if (!auditId) {
            showPageError("لم يتم تحديد تقرير. ارفعي ملفًا جديدًا أو افتحي تقريرًا من سجل التدقيق.");
            return;
        }
        const snapshot = await getDoc(doc(db, "audits", auditId));
        if (!snapshot.exists()) {
            showPageError("التقرير غير موجود أو لم يتم حفظه.");
            return;
        }
        const data = snapshot.data();
        if (data.uid !== user.uid) {
            showPageError("ليس لديكِ صلاحية لعرض هذا التقرير.");
            return;
        }
        renderAudit(data);
    } catch (error) {
        console.error("Results load error:", error);
        showPageError("تعذر تحميل التقرير. تحققي من اتصال Firebase وصلاحيات Firestore.");
    }
});
