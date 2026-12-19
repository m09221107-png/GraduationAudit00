
import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import {
    doc,
    getDoc,
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";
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

// ============================================================
// تمييز جميع مواضع النص المخالف داخل الفقرة
// ============================================================

function highlightOffendingText(paragraphBox, paragraphText, offendingParts) {
    if (!paragraphText) return;

    const parts = Array.isArray(offendingParts)
        ? offendingParts
        : offendingParts
            ? [offendingParts]
            : [];

    const ranges = [];

    // استخراج جميع مواضع العبارات المخالفة
    parts
        .filter(part => typeof part === "string" && part.length > 0)
        .forEach(part => {
            let start = 0;

            while (start < paragraphText.length) {
                const index = paragraphText.indexOf(part, start);

                if (index === -1) break;

                ranges.push({
                    start: index,
                    end: index + part.length
                });

                start = index + part.length;
            }
        });

    // ترتيب المواضع ودمج المتداخل منها
    ranges.sort((a, b) => a.start - b.start);

    const mergedRanges = [];

    ranges.forEach(range => {
        const last = mergedRanges[mergedRanges.length - 1];

        if (last && range.start <= last.end) {
            last.end = Math.max(last.end, range.end);
        } else {
            mergedRanges.push({ ...range });
        }
    });

    // عرض الفقرة مع تمييز جميع المواضع
    let currentPosition = 0;

    mergedRanges.forEach(range => {
        paragraphBox.appendChild(
            document.createTextNode(
                paragraphText.slice(currentPosition, range.start)
            )
        );

        paragraphBox.appendChild(
            el(
                "mark",
                "finding-highlight",
                paragraphText.slice(range.start, range.end)
            )
        );

        currentPosition = range.end;
    });

    paragraphBox.appendChild(
        document.createTextNode(
            paragraphText.slice(currentPosition)
        )
    );
}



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

        // ----------------------------------------------------
        // تحديد المعايير التي نريد عرض الفقرة المرتبطة بها
        // ----------------------------------------------------

        const checkType = String(
            item.check || item.checkType || ""
        ).toLowerCase();

        const isTargetCriterion = [
            "font_size",
            "font_name",
            "line_spacing",
            "font_color"
        ].includes(checkType);

        // ----------------------------------------------------
        // عرض الصفحة والفقرة والنص المخالف للمعايير المحددة
        // ----------------------------------------------------

        if (isTargetCriterion) {
            const location = el("div", "finding-location");

           

            if (
                item.paragraph !== undefined &&
                item.paragraph !== null
            ) {
                location.appendChild(
                    el("span", "finding-location-item", `رقم الفقرة: ${item.paragraph}`)
                );
            }

            if (location.children.length > 0) {
                card.appendChild(location);
            }

            const paragraphText = item.paragraphText || "";

            const offendingParts = Array.isArray(item.offendingParts)
                ? item.offendingParts
                : item.offendingText
                    ? [item.offendingText]
                    : [];

            if (paragraphText) {
                const wrap = el("div", "finding-text-wrap");

                wrap.appendChild(
                    el(
                        "span",
                        "finding-text-label",
                        "الفقرة المرتبطة بالملاحظة"
                    )
                );

                const paragraphBox = el("div", "finding-text");

                // تباعد الأسطر مخالفة على مستوى الفقرة كاملة
                paragraphBox.textContent = paragraphText;

                wrap.appendChild(paragraphBox);

                // عرض الكلمات أو العبارات المخالفة
                if (offendingParts.length > 0) {
                    wrap.appendChild(
                        el(
                            "span",
                            "finding-text-label",
                            "الكلمة أو العبارة التي تحتاج إلى مراجعة"
                        )
                    );

                    const offendingBox = el(
                        "div",
                        "finding-offending-text"
                    );

                    offendingParts.forEach(part => {
                        if (typeof part === "string" && part.trim()) {
                            offendingBox.appendChild(
                                el("span", "", part)
                            );
                        }
                    });

                    if (offendingBox.children.length > 0) {
                        wrap.appendChild(offendingBox);
                    }
                }

                card.appendChild(wrap);
            }
        }

        // ----------------------------------------------------
        // عرض القيم المطلوبة والفعلية
        // ----------------------------------------------------

        const values = el("div", "finding-values");

        if (
            item.expected !== undefined &&
            item.expected !== null &&
            item.expected !== ""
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
            item.actual !== null &&
            item.actual !== ""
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

        // ----------------------------------------------------
        // التوصية
        // ----------------------------------------------------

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

    // حذف الأقسام التي لا تحتوي على ملاحظات
    const emptySections = [
        /(?:^|\n)أخطاء علامات الترقيم والمسافات:\s*\n\s*لم تُسجل ملاحظات في هذا القسم\.?/g,
        /(?:^|\n)ملاحظات المصطلحات وتوحيد كتابتها:\s*\n\s*لم تُسجل ملاحظات على المصطلحات\.?/g,
        /(?:^|\n)اقتراحات تحسين الصياغة الأكاديمية \(اختيارية\):\s*\n\s*لا توجد اقتراحات إضافية لتحسين الصياغة\.?/g
    ];

    emptySections.forEach(pattern => {
        text = text.replace(pattern, "");
    });

    // تقسيم النتائج إلى ملاحظات منفصلة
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

    // حذف التصحيحات التي تطابق النص الأصلي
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

    // تنظيف الأقسام الفارغة والتصحيحات المتطابقة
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

        // بداية ملاحظة جديدة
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

        // عرض التصحيح المقترح
        if (/^(التصحيح المقترح|التعديل المقترح|الصياغة المقترحة)\s*:/.test(trimmed)) {
            currentBlock.appendChild(
                el("p", "ai-correction-text", trimmed)
            );
            return;
        }

        // عرض السبب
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
// التحقق من مكونات المشروع بواسطة Gemini
// ============================================================

function normalizeComponentStatus(component) {
    const validStatuses = [
        "موجود",
        "غير موجود",
        "غير مؤكد",
        "غير مطلوب"
    ];

    let status = component.status;

    // إذا كان المكون اختياريًا ولم يجده Gemini،
    // فلا يُعتبر ذلك مخالفة.
    if (
        component.required === false &&
        status === "غير موجود"
    ) {
        status = "غير مطلوب";
    }

    // أي حالة غير معروفة تعرض باعتبارها غير مؤكدة.
    if (!validStatuses.includes(status)) {
        status = "غير مؤكد";
    }

    return status;
}

function renderProjectComponents(analysis, error) {
    const container = $("components-analysis-content");

    if (!container) return;

    container.replaceChildren();

    if (
        !analysis ||
        analysis.success !== true ||
        !Array.isArray(analysis.components)
    ) {
        showEmpty(
            container,
            "تعذر التحقق من مكونات المشروع",
            error ||
            analysis?.message ||
            "لم تتوفر نتيجة فحص مكونات المشروع بواسطة Gemini."
        );

        return;
    }

    const components = analysis.components.filter(
        component =>
            component &&
            typeof component === "object"
    );

    if (components.length === 0) {
        showEmpty(
            container,
            "لا توجد تفاصيل للمكونات",
            "لم يُرجع Gemini تفاصيل مكونات المشروع."
        );

        return;
    }

    const statusConfig = {
        "موجود": {
            label: "موجود",
            className: "component-status-present",
            icon: "check_circle"
        },

        "غير موجود": {
            label: "غير موجود",
            className: "component-status-missing",
            icon: "cancel"
        },

        "غير مؤكد": {
            label: "غير مؤكد",
            className: "component-status-uncertain",
            icon: "help"
        },

        "غير مطلوب": {
            label: "غير مطلوب",
            className: "component-status-optional",
            icon: "remove_circle"
        }
    };

    // --------------------------------------------------------
    // حساب أعداد حالات المكونات
    // --------------------------------------------------------

    const summary = el("div", "components-summary");

    const counts = {
        "موجود": 0,
        "غير موجود": 0,
        "غير مؤكد": 0,
        "غير مطلوب": 0
    };

    components.forEach(component => {
        const status = normalizeComponentStatus(component);
        counts[status]++;
    });

    const summaryItems = [
        ["موجود", "components-summary-present"],
        ["غير موجود", "components-summary-missing"],
        ["غير مؤكد", "components-summary-uncertain"],
        ["غير مطلوب", "components-summary-optional"]
    ];

    summaryItems.forEach(([status, className]) => {
        const item = el(
            "div",
            `components-summary-item ${className}`
        );

        item.append(
            el("span", "", status),
            el("strong", "", counts[status])
        );

        summary.appendChild(item);
    });

    container.appendChild(summary);

    // --------------------------------------------------------
    // عرض تفاصيل المكونات
    // --------------------------------------------------------

    const list = el("div", "project-components-list");

    components.forEach((component, index) => {
        const status = normalizeComponentStatus(component);
        const config = statusConfig[status];

        const card = el(
            "article",
            "project-component-card"
        );

        const heading = el(
            "div",
            "project-component-heading"
        );

        const titleWrap = el(
            "div",
            "project-component-title-wrap"
        );

        titleWrap.append(
            el(
                "span",
                "project-component-number",
                index + 1
            ),

            el(
                "h3",
                "project-component-name",
                component.name || "مكوّن بدون اسم"
            )
        );

        const statusBadge = el(
            "span",
            `component-status ${config.className}`
        );

        statusBadge.append(
            el(
                "span",
                "material-symbols-outlined",
                config.icon
            ),

            document.createTextNode(config.label)
        );

        heading.append(titleWrap, statusBadge);
        card.appendChild(heading);

        // نوع المكون: مطلوب أو اختياري
        const requirement =
            component.required === false
                ? "مكوّن اختياري"
                : "مكوّن مطلوب";

        card.appendChild(
            el(
                "div",
                "project-component-requirement",
                requirement
            )
        );

        // الدليل الذي استند إليه Gemini
        if (component.evidence) {
            const evidence = el(
                "div",
                "project-component-detail"
            );

            evidence.append(
                el("strong", "", "الدليل"),
                el("p", "", component.evidence)
            );

            card.appendChild(evidence);
        }

        // ملاحظة Gemini
        if (component.note) {
            const note = el(
                "div",
                "project-component-note"
            );

            note.append(
                el("strong", "", "ملاحظة Gemini"),
                el("p", "", component.note)
            );

            card.appendChild(note);
        }

        list.appendChild(card);
    });

    container.appendChild(list);
}

// ============================================================
// عرض تقرير التدقيق بالكامل
// ============================================================

function renderAudit(data) {
    // تحديث حالة التدقيق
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
            item.type !== "عدد صفحات المشروع" &&
            item.check !== "project_structure"
        )
        : [];

    const warnings = results.filter(item =>
        item &&
        ["warning", "review"].includes(item.status)
    ).length;

    // تحديث عدد الملاحظات والتحذيرات فقط
    if ($("warning-count")) {
        $("warning-count").textContent = warnings;
    }

    // عدد نتائج التدقيق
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

    // نسبة الالتزام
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

    // أعداد معايير التنسيق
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

    // عرض أسماء معايير التنسيق وحالة كل معيار
    renderCriteria(compliance);

    // عرض نتائج التدقيق
    renderFindings(results);

    // عرض تحليل Gemini للمحتوى الأكاديمي واللغوي
// فحص البيانات المحفوظة لتحليل Gemini
console.log(
    "CONTENT ANALYSIS FROM FIRESTORE:",
     data.contentAnalysis
);

// عرض تحليل Gemini
renderAI(
    data.contentAnalysis,
    data.contentAnalysisError
);

    // عرض التحقق المستقل من مكونات المشروع بواسطة Gemini
    renderProjectComponents(
        data.componentsAnalysis,
        data.componentsAnalysisError
    );
}

// ============================================================
// معالجة أخطاء تحميل التقرير
// ============================================================

function showPageError(message) {
    renderFindings([]);
    renderAI(null, message);

    renderCriteria({});
    renderProjectComponents(null, message);

    if ($("filename")) {
        $("filename").textContent =
            "تعذر تحميل التقرير";
    }
}

// ============================================================
// تحميل جميع نتائج التدقيق من Firestore
// ============================================================

async function loadAuditResults(auditRef, data) {

    // دعم التقارير القديمة التي تحفظ النتائج داخل المستند الرئيسي.
    if (data.resultsStorage !== "chunks") {

        return Array.isArray(data.results)
            ? data.results
            : [];
    }

    const expectedChunkCount = Number(
        data.resultsChunkCount
    );

    if (
        !Number.isInteger(expectedChunkCount) ||
        expectedChunkCount < 0
    ) {
        throw new Error(
            "عدد أجزاء نتائج التدقيق غير صالح."
        );
    }

    const chunksSnapshot = await getDocs(
        collection(auditRef, "resultChunks")
    );

    const chunks = chunksSnapshot.docs.map(
        chunkDoc => chunkDoc.data()
    );

    // التأكد من وجود جميع الأجزاء المحفوظة.
    if (chunks.length !== expectedChunkCount) {
        throw new Error(
            `نتائج التدقيق غير مكتملة: المتوقع ${expectedChunkCount} جزء، والموجود ${chunks.length} جزء.`
        );
    }

    // ترتيب الأجزاء حسب رقمها.
    chunks.sort(
        (a, b) => a.chunkIndex - b.chunkIndex
    );

    const allResults = [];

    for (let index = 0; index < chunks.length; index++) {

        const chunk = chunks[index];

        // التأكد من عدم فقدان أي جزء أو تكرار ترتيبه.
        if (chunk.chunkIndex !== index) {
            throw new Error(
                `ترتيب أجزاء نتائج التدقيق غير صحيح عند الجزء ${index}.`
            );
        }

        if (!Array.isArray(chunk.results)) {
            throw new Error(
                `بيانات الجزء رقم ${index + 1} غير صالحة.`
            );
        }

        if (
            Number.isInteger(chunk.resultCount) &&
            chunk.results.length !== chunk.resultCount
        ) {
            throw new Error(
                `عدد النتائج في الجزء رقم ${index + 1} غير مكتمل.`
            );
        }

        // إضافة جميع نتائج الجزء دون حذف أو تصفية.
        allResults.push(...chunk.results);
    }

    // التحقق من العدد الإجمالي للنتائج.
    if (allResults.length !== data.issueCount) {
        throw new Error(
            `عدد نتائج التدقيق غير متطابق: المتوقع ${data.issueCount}، والمحمّل ${allResults.length}.`
        );
    }

    return allResults;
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
        // تحميل جميع نتائج التدقيق قبل عرض التقرير.
        const auditRef = doc(db, "audits", auditId);

        data.results = await loadAuditResults(
            auditRef,
            data
        );
            
        
        // عرض التقرير بعد اكتمال تحميل جميع النتائج.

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
