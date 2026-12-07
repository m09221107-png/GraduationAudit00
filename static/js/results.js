
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) {
        node.className = className;
    }

    if (text !== undefined && text !== null) {
        node.textContent = String(text);
    }

    return node;
}

function showEmpty(container, title, description) {
    if (!container) return;

    container.replaceChildren();

    const box = el("div", "empty-results");

    box.append(
        el("span", "material-symbols-outlined", "info"),
        el("h3", "", title),
        el("p", "", description)
    );

    container.appendChild(box);
}

function appendHighlightedText(container, paragraphText, offendingParts) {
    if (!paragraphText) return;

    const parts = [...new Set(
        (Array.isArray(offendingParts) ? offendingParts : [])
            .filter(part => typeof part === "string" && part.trim())
    )].sort((a, b) => b.length - a.length);

    if (!parts.length) {
        container.textContent = paragraphText;
        return;
    }

    let position = 0;

    while (position < paragraphText.length) {
        let matchIndex = -1;
        let matchedPart = "";

        for (const part of parts) {
            const index = paragraphText.indexOf(part, position);

            if (
                index !== -1 &&
                (matchIndex === -1 || index < matchIndex)
            ) {
                matchIndex = index;
                matchedPart = part;
            }
        }

        if (matchIndex === -1) {
            container.appendChild(
                document.createTextNode(
                    paragraphText.slice(position)
                )
            );
            break;
        }

        if (matchIndex > position) {
            container.appendChild(
                document.createTextNode(
                    paragraphText.slice(position, matchIndex)
                )
            );
        }

        const mark = el("mark", "finding-highlight", matchedPart);
        container.appendChild(mark);

        position = matchIndex + matchedPart.length;
    }
}


// ============================================================
// عرض معايير التنسيق
// ============================================================

function renderCriteria(compliance) {
    const container = $("criteria-list");

    if (!container) return;

    container.replaceChildren();

    compliance = compliance || {};

    const groups = [
        {
            items: compliance.matched_rules,
            label: "مطابق",
            className: "criteria-matched",
            icon: "check_circle"
        },
        {
            items: compliance.not_matched_rules,
            label: "غير مطابق",
            className: "criteria-unmatched",
            icon: "cancel"
        },
        {
            items: compliance.uncheckable_rules,
            label: "تعذّر الفحص",
            className: "criteria-uncheckable",
            icon: "help"
        }
    ];

    let displayedCount = 0;

    groups.forEach(group => {
        if (!Array.isArray(group.items)) return;

        group.items.forEach(item => {
            if (!item) return;

            displayedCount++;

            const card = el("article", "criteria-group");
            const top = el("div", "criteria-group-top");

            const name = el(
                "h3",
                "criteria-name",
                item.name || "معيار بدون اسم"
            );

            const status = el(
                "span",
                `criteria-status ${group.className}`
            );

            status.append(
                el("span", "material-symbols-outlined", group.icon),
                document.createTextNode(group.label)
            );

            top.append(name, status);
            card.appendChild(top);

            if (
                item.expectedValue !== undefined &&
                item.expectedValue !== null &&
                item.expectedValue !== ""
            ) {
                card.appendChild(
                    el(
                        "div",
                        "criteria-expected",
                        `القيمة المطلوبة: ${item.expectedValue}`
                    )
                );
            }

            container.appendChild(card);
        });
    });

    if (displayedCount === 0) {
        showEmpty(
            container,
            "لا تتوفر تفاصيل المعايير",
            "لا توجد بيانات تفصيلية محفوظة لمعايير هذا التقرير."
        );
    }
}

// ============================================================
// عرض ملاحظات التدقيق
// ============================================================

function renderFindings(results) {
    const container = $("findings-list");

    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(results) || results.length === 0) {
        showEmpty(
            container,
            "لا توجد ملاحظات مسجلة",
            "لم يتم العثور على مخالفات أو ملاحظات في الفحوصات المنفذة."
        );

        return;
    }

    results.forEach((item, index) => {
        if (!item) return;

        const status = item.status || "warning";
        const warning = ["warning", "review"].includes(status);

        const card = el(
            "article",
            `finding-card ${
                status === "error"
                    ? "error"
                    : warning
                        ? "warning"
                        : "other"
            }`
        );

        const top = el("div", "finding-top");
        const titleWrap = el("div", "finding-title-wrap");

        titleWrap.append(
            el("span", "finding-number", index + 1),
            el(
                "h3",
                "finding-title",
                item.ruleName ||
                item.type ||
                item.checkType ||
                "ملاحظة تدقيق"
            )
        );

        top.append(
            titleWrap,
            el(
                "span",
                `status-label ${
                    status === "error"
                        ? "status-error"
                        : warning
                            ? "status-warning"
                            : "status-other"
                }`,
                status === "error"
                    ? "تعذر الفحص"
                    : warning
                        ? "يحتاج إلى مراجعة"
                        : "ملاحظة"
            )
        );

        card.appendChild(top);

        if (item.message) {
            card.appendChild(
                el("p", "finding-detail", item.message)
            );
        }

        
const paragraphText = item.paragraphText || item.offendingText;

if (paragraphText) {
    const wrap = el("div", "finding-text-wrap");
    const findingText = el("div", "finding-text");

    appendHighlightedText(
        findingText,
        paragraphText,
        item.offendingParts ||
            (item.offendingText ? [item.offendingText] : [])
    );

    wrap.append(
        el(
            "span",
            "finding-text-label",
            "النص المرتبط بالملاحظة"
        ),
        findingText
    );

    card.appendChild(wrap);
}

        const values = el("div", "finding-values");

        if (
            item.page !== undefined &&
            item.page !== null &&
            item.page !== ""
        ) {
            const pageValue = el("div", "finding-value-item");

            pageValue.append(
                el("span", "", "الصفحة"),
                el("strong", "", item.page)
            );

            values.appendChild(pageValue);
        }

        if (
            item.expected !== undefined &&
            item.expected !== null
        ) {
            const value = el("div", "finding-value-item");

            value.append(
                el("span", "", "القيمة المطلوبة"),
                el("strong", "", item.expected)
            );

            values.appendChild(value);
        }

        if (
            item.actual !== undefined &&
            item.actual !== null
        ) {
            const value = el("div", "finding-value-item");

            value.append(
                el("span", "", "القيمة الفعلية"),
                el("strong", "", item.actual)
            );

            values.appendChild(value);
        }

        if (values.children.length) {
            card.appendChild(values);
        }

        if (item.suggestion) {
            const suggestion = el("div", "finding-suggestion");

            suggestion.append(
                el("strong", "", "التوصية"),
                el("p", "", item.suggestion)
            );

            card.appendChild(suggestion);
        }

        container.appendChild(card);
    });
}

// ============================================================
// عرض التحليل الأكاديمي واللغوي بواسطة Gemini
// ============================================================

function cleanAIAnalysis(analysis) {
    if (!analysis) return "";

    let text = String(analysis).replace(/\r\n/g, "\n");

    const emptySections = [
        /(?:^|\n)أخطاء علامات الترقيم والمسافات:\s*\n\s*لم تُسجل ملاحظات في هذا القسم\.?/g,
        /(?:^|\n)ملاحظات المصطلحات وتوحيد كتابتها:\s*\n\s*لم تُسجل ملاحظات على المصطلحات\.?/g,
        /(?:^|\n)اقتراحات تحسين الصياغة الأكاديمية \(اختيارية\):\s*\n\s*لا توجد اقتراحات إضافية لتحسين الصياغة\.?/g
    ];

    emptySections.forEach(pattern => {
        text = text.replace(pattern, "");
    });

    const lines = text.split("\n");
    const blocks = [];
    let currentBlock = [];

    lines.forEach(line => {
        if (/^\s*-\s*النص الأصلي\s*:/.test(line)) {
            if (currentBlock.length) {
                blocks.push(currentBlock);
            }

            currentBlock = [line];
        } else if (currentBlock.length) {
            currentBlock.push(line);
        } else {
            blocks.push([line]);
        }
    });

    if (currentBlock.length) {
        blocks.push(currentBlock);
    }

    const filteredBlocks = blocks.filter(block => {
        const blockText = block.join("\n");

        const originalMatch = blockText.match(
            /النص الأصلي\s*:\s*([\s\S]*?)(?=\n\s*التصحيح المقترح\s*:)/
        );

        const correctionMatch = blockText.match(
            /التصحيح المقترح\s*:\s*([\s\S]*?)(?=\n\s*السبب\s*:|$)/
        );

        if (!originalMatch || !correctionMatch) {
            return true;
        }

        const normalize = value =>
            value.replace(/\s+/g, " ").trim();

        const original = normalize(originalMatch[1]);
        const correction = normalize(correctionMatch[1]);

        return original !== correction;
    });

    return filteredBlocks
        .map(block => block.join("\n"))
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function renderAI(analysis, error) {
    const container = $("ai-analysis-content");

    if (!container) return;

    container.replaceChildren();

    if (!analysis) {
        showEmpty(
            container,
            "لا تتوفر نتيجة للتحليل",
            error || "لم تتوفر نتيجة لتحليل المحتوى الأكاديمي."
        );
        return;
    }

    const cleanedAnalysis = cleanAIAnalysis(analysis);

    if (!cleanedAnalysis) {
        showEmpty(
            container,
            "لا توجد ملاحظات",
            "لم يتم تسجيل ملاحظات في التحليل."
        );
        return;
    }

    const card = el("div", "ai-card");
    const result = el("div", "ai-result-text");

    const lines = cleanedAnalysis.split("\n");

    let currentBlock = null;

    function addBlock() {
        if (currentBlock && currentBlock.children.length) {
            result.appendChild(currentBlock);
        }
    }

    lines.forEach(line => {
        const trimmed = line.trim();

        if (/^-\s*(النص الأصلي|الصياغة الأصلية)\s*:/.test(trimmed)) {
            addBlock();

            currentBlock = el("div", "ai-error-item");

            currentBlock.appendChild(
                el("p", "ai-original-text", trimmed)
            );

            return;
        }

        if (!currentBlock) {
            result.appendChild(
                el("div", "ai-section-line", line)
            );
            return;
        }

        if (/^(التصحيح المقترح|التعديل المقترح|الصياغة المقترحة)\s*:/.test(trimmed)) {
            currentBlock.appendChild(
                el("p", "ai-correction-text", trimmed)
            );
            return;
        }

        if (/^السبب\s*:/.test(trimmed)) {
            currentBlock.appendChild(
                el("p", "ai-reason-text", trimmed)
            );
            return;
        }

        if (trimmed) {
            currentBlock.appendChild(
                el("p", "ai-section-line", trimmed)
            );
        }
    });

    addBlock();

    card.appendChild(result);
    container.appendChild(card);
}

// ============================================================
// عرض تقرير التدقيق بالكامل
// ============================================================

function renderAudit(data) {
    const auditStatus = $("audit-status");

    if (auditStatus) {
        const status = data.status;

        if (status === "completed") {
            auditStatus.replaceChildren(
                el(
                    "span",
                    "material-symbols-outlined",
                    "check_circle"
                ),
                document.createTextNode(" مكتمل")
            );

            auditStatus.className = "file-status-completed";

        } else {
            auditStatus.replaceChildren(
                el(
                    "span",
                    "material-symbols-outlined",
                    "info"
                ),
                document.createTextNode(" قيد المعالجة")
            );

            auditStatus.className = "file-status-completed";
        }
    }

    const results = Array.isArray(data.results)
        ? data.results.filter(item =>
            item &&
            item.check !== "page_count" &&
            item.checkType !== "page_count" &&
            item.type !== "عدد صفحات المشروع"
        )
        : [];

    const warnings = results.filter(item =>
        item &&
        ["warning", "review"].includes(item.status)
    ).length;

    if ($("warning-count")) {
        $("warning-count").textContent = warnings;
    }

    if ($("file-results-count")) {
        $("file-results-count").textContent = results.length;
    }

    if ($("filename")) {
        $("filename").textContent =
            data.filename || "غير محدد";
    }

    if ($("paragraph-count")) {
        $("paragraph-count").textContent =
            data.paragraphCount ?? "—";
    }

    const compliance = data.compliance || {};

    if (
        compliance.percentage !== undefined &&
        compliance.percentage !== null
    ) {
        const percentage = Math.max(
            0,
            Math.min(
                100,
                Number(compliance.percentage) || 0
            )
        );

        if ($("compliance-percentage")) {
            $("compliance-percentage").textContent =
                `${percentage}%`;
        }

        if ($("compliance-progress-label")) {
            $("compliance-progress-label").textContent =
                `${percentage}%`;
        }

        if ($("compliance-circle")) {
            $("compliance-circle").style.setProperty(
                "--score",
                `${percentage}%`
            );
        }

        if ($("compliance-fill")) {
            $("compliance-fill").style.width =
                `${percentage}%`;
        }
    }

    const values = {
        "matched-count": compliance.matched,
        "unmatched-count": compliance.not_matched,
        "uncheckable-count": compliance.uncheckable,
        "checked-total": compliance.checked_total,
        "rules-total": compliance.total
    };

    Object.entries(values).forEach(([id, value]) => {
        if ($(id)) {
            $(id).textContent = value ?? "—";
        }
    });

    renderCriteria(compliance);
    renderFindings(results);

    console.log(
        "CONTENT ANALYSIS FROM FIRESTORE:",
        data.contentAnalysis
    );

    renderAI(
        data.contentAnalysis,
        data.contentAnalysisError
    );
}

// ============================================================
// معالجة أخطاء تحميل التقرير
// ============================================================

function showPageError(message) {
    renderFindings([]);
    renderAI(null, message);

    renderCriteria({});

    if ($("filename")) {
        $("filename").textContent =
            "تعذر تحميل التقرير";
    }
}

// ============================================================
// تحميل التقرير من Firestore
// ============================================================

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const auditId = new URLSearchParams(
            window.location.search
        ).get("audit_id");

        if (!auditId) {
            showPageError(
                "لم يتم تحديد تقرير. ارفعي ملفًا جديدًا أو افتحي تقريرًا من سجل التدقيق."
            );

            return;
        }

        const snapshot = await getDoc(
            doc(db, "audits", auditId)
        );

        if (!snapshot.exists()) {
            showPageError(
                "التقرير غير موجود أو لم يتم حفظه."
            );

            return;
        }

        const data = snapshot.data();

        if (data.uid !== user.uid) {
            showPageError(
                "ليس لديكِ صلاحية لعرض هذا التقرير."
            );

            return;
        }

        renderAudit(data);

    } catch (error) {
        console.error(
            "Results load error:",
            error
        );

        showPageError(
            "تعذر تحميل التقرير. تحققي من اتصال Firebase وصلاحيات Firestore."
        );
    }
});
