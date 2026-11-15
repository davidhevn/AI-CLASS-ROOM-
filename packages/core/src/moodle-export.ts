/**
 * Module xuất dữ liệu chuẩn LMS Moodle (Moodle XML & GIFT Format)
 * kèm nhãn nguồn học liệu (nhãn này không phải cơ chế bảo mật).
 */

import { BLOOM_LABELS_VI, type BloomLevel } from "./question-bank";

export interface ExportableQuestion {
  id: string;
  type: string; // "mcq" | "short"
  question: string;
  options: string[] | null;
  answerIndex: number | null;
  modelAnswer: string | null;
  rubric: string | null;
  bloomLevel: string;
  difficulty: string;
  explanation: string | null;
  sourceExcerpt?: string | null;
}

export interface WatermarkMeta {
  systemName: string;
  institution: string;
  generatedAt: string;
  documentId: string;
  notice: string;
}

export function buildWatermark(documentId = ""): WatermarkMeta {
  return {
    systemName: "AI Class Room",
    institution: "Trường Đại học Công nghệ Thông tin & Truyền thông (ICTU)",
    generatedAt: new Date().toISOString(),
    documentId: documentId || `AICR-${Date.now()}`,
    notice: "Bản quyền nội dung học liệu sinh bởi Trí tuệ Nhân tạo — AI Class Room ICTU 2026",
  };
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeGift(text: string): string {
  // GIFT đặc biệt cần escape các ký tự: ~ = # { } :
  return text
    .replace(/\\/g, "\\\\")
    .replace(/~/g, "\\~")
    .replace(/=/g, "\\=")
    .replace(/#/g, "\\#")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/:/g, "\\:")
    .trim();
}

// Moodle shortanswer matches text; it cannot reproduce rubric-based AI grading.
// Keep rubric questions as teacher-graded essays instead of marking paraphrases wrong.
export function requiresMoodleManualGrading(q: ExportableQuestion): boolean {
  return q.type === "short" && !!q.rubric?.trim();
}

function xmlComment(text: string): string {
  return text.replace(/--/g, "—").replace(/-$/, "—");
}

/**
 * Xuất danh sách câu hỏi ra định dạng trao đổi Moodle XML.
 * Giáo viên có thể nhập trực tiếp vào Moodle qua menu "Question Bank -> Import -> Moodle XML format".
 */
export function exportToMoodleXml(
  questions: ExportableQuestion[],
  categoryName = "AI Class Room",
  watermark?: WatermarkMeta,
): string {
  const wm = watermark || buildWatermark();
  const lines: string[] = [];

  lines.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  lines.push(`<quiz>`);
  lines.push(`  <!-- ======================================================== -->`);
  lines.push(`  <!-- ${xmlComment(`${wm.systemName} — ${wm.institution}`)} -->`);
  lines.push(`  <!-- ${xmlComment(wm.notice)} -->`);
  lines.push(`  <!-- ${xmlComment(`Document ID: ${wm.documentId} | Generated: ${wm.generatedAt}`)} -->`);
  lines.push(`  <!-- ======================================================== -->`);
  lines.push(``);

  // Category header
  lines.push(`  <question type="category">`);
  lines.push(`    <category>`);
  lines.push(`      <text>$course$/${escapeXml(categoryName)}</text>`);
  lines.push(`    </category>`);
  lines.push(`    <info format="html">`);
  lines.push(`      <text><![CDATA[<p>${escapeXml(wm.notice)}</p>]]></text>`);
  lines.push(`    </info>`);
  lines.push(`  </question>`);
  lines.push(``);

  questions.forEach((q, idx) => {
    const qName = `Câu ${idx + 1} [${q.bloomLevel}]`;
    const bloomVi = BLOOM_LABELS_VI[q.bloomLevel as BloomLevel] || q.bloomLevel;
    const watermarkFooter = `<hr/><p><small><em>${escapeXml(wm.systemName)} ICTU | Bloom: ${escapeXml(bloomVi)} | ID: ${escapeXml(q.id)}</em></small></p>`;

    if (q.type === "mcq" && q.options && q.options.length === 4) {
      lines.push(`  <question type="multichoice">`);
      lines.push(`    <name><text>${escapeXml(qName)}</text></name>`);
      lines.push(`    <questiontext format="html">`);
      lines.push(`      <text><![CDATA[<p>${escapeXml(q.question)}</p>]]></text>`);
      lines.push(`    </questiontext>`);
      lines.push(`    <generalfeedback format="html">`);
      lines.push(`      <text><![CDATA[<p>${escapeXml(q.explanation || "")}</p>${watermarkFooter}]]></text>`);
      lines.push(`    </generalfeedback>`);
      lines.push(`    <defaultgrade>1.0000000</defaultgrade>`);
      lines.push(`    <penalty>0.3333333</penalty>`);
      lines.push(`    <hidden>0</hidden>`);
      lines.push(`    <single>true</single>`);
      lines.push(`    <shuffleanswers>true</shuffleanswers>`);
      lines.push(`    <answernumbering>abc</answernumbering>`);

      q.options.forEach((opt, optIdx) => {
        const isCorrect = q.answerIndex === optIdx;
        const fraction = isCorrect ? "100" : "0";
        lines.push(`    <answer fraction="${fraction}" format="html">`);
        lines.push(`      <text><![CDATA[<p>${escapeXml(opt)}</p>]]></text>`);
        lines.push(`      <feedback format="html">`);
        lines.push(`        <text><![CDATA[<p>${isCorrect ? "Đúng!" : "Chưa chính xác."}</p>]]></text>`);
        lines.push(`      </feedback>`);
        lines.push(`    </answer>`);
      });

      lines.push(`    <tags>`);
      lines.push(`      <tag><text>Bloom:${escapeXml(q.bloomLevel)}</text></tag>`);
      lines.push(`      <tag><text>Difficulty:${escapeXml(q.difficulty)}</text></tag>`);
      lines.push(`      <tag><text>AIClassRoom</text></tag>`);
      lines.push(`    </tags>`);
      lines.push(`  </question>`);
      lines.push(``);
    } else {
      const manualGrading = requiresMoodleManualGrading(q);
      lines.push(`  <question type="${manualGrading ? "essay" : "shortanswer"}">`);
      lines.push(`    <name><text>${escapeXml(qName)}</text></name>`);
      lines.push(`    <questiontext format="html">`);
      lines.push(`      <text><![CDATA[<p>${escapeXml(q.question)}</p>]]></text>`);
      lines.push(`    </questiontext>`);
      lines.push(`    <generalfeedback format="html">`);
      lines.push(`      <text><![CDATA[<p><strong>Đáp án mẫu:</strong> ${escapeXml(q.modelAnswer || "")}</p>${q.rubric ? `<p><strong>Rubric:</strong> ${escapeXml(q.rubric)}</p>` : ""}${watermarkFooter}]]></text>`);
      lines.push(`    </generalfeedback>`);
      lines.push(`    <defaultgrade>1.0000000</defaultgrade>`);
      if (manualGrading) {
        lines.push(`    <responseformat>editor</responseformat>`);
        lines.push(`    <responserequired>1</responserequired>`);
        lines.push(`    <responsefieldlines>10</responsefieldlines>`);
        lines.push(`    <attachments>0</attachments>`);
        lines.push(`    <attachmentsrequired>0</attachmentsrequired>`);
        lines.push(`    <graderinfo format="html"><text><![CDATA[<p><strong>Rubric:</strong> ${escapeXml(q.rubric || "")}</p><p><strong>Đáp án mẫu:</strong> ${escapeXml(q.modelAnswer || "")}</p><p>Giảng viên chấm trên Moodle; tệp này không tích hợp bộ chấm AI của AI Class Room.</p>]]></text></graderinfo>`);
      } else {
        lines.push(`    <usecase>0</usecase>`);
      }
      if (!manualGrading && q.modelAnswer) {
        lines.push(`    <answer fraction="100" format="plain_text">`);
        lines.push(`      <text>${escapeXml(q.modelAnswer)}</text>`);
        lines.push(`      <feedback format="html"><text><![CDATA[<p>Chính xác theo đáp án mẫu.</p>]]></text></feedback>`);
        lines.push(`    </answer>`);
      }
      lines.push(`    <tags>`);
      lines.push(`      <tag><text>Bloom:${escapeXml(q.bloomLevel)}</text></tag>`);
      lines.push(`      <tag><text>Difficulty:${escapeXml(q.difficulty)}</text></tag>`);
      lines.push(`      <tag><text>AIClassRoom</text></tag>`);
      lines.push(`    </tags>`);
      lines.push(`  </question>`);
      lines.push(``);
    }
  });

  lines.push(`</quiz>`);
  return lines.join("\n");
}

/**
 * Xuất danh sách câu hỏi ra định dạng Moodle GIFT chuẩn (tệp text đơn giản, dễ đọc).
 */
export function exportToGift(
  questions: ExportableQuestion[],
  categoryName = "AI Class Room",
  watermark?: WatermarkMeta,
): string {
  const wm = watermark || buildWatermark();
  const lines: string[] = [];

  lines.push(`// ========================================================`);
  lines.push(`// ${wm.systemName} — ${wm.institution}`);
  lines.push(`// ${wm.notice}`);
  lines.push(`// Document ID: ${wm.documentId} | Ngày tạo: ${wm.generatedAt}`);
  lines.push(`// ========================================================`);
  lines.push(``);
  lines.push(`$CATEGORY: $course$/${categoryName}`);
  lines.push(``);

  questions.forEach((q, idx) => {
    const bloomVi = BLOOM_LABELS_VI[q.bloomLevel as BloomLevel] || q.bloomLevel;
    lines.push(`// Câu ${idx + 1} [Mức Bloom: ${bloomVi} (${q.bloomLevel}) | Độ khó: ${q.difficulty}]`);

    const qTitle = `Câu ${idx + 1}`;
    const cleanQuestion = escapeGift(q.question);

    if (q.type === "mcq" && q.options && q.options.length === 4) {
      lines.push(`::${qTitle}:: ${cleanQuestion} {`);
      q.options.forEach((opt, optIdx) => {
        const isCorrect = q.answerIndex === optIdx;
        const prefix = isCorrect ? "=" : "~";
        lines.push(`  ${prefix}${escapeGift(opt)}`);
      });
      if (q.explanation) {
        lines.push(`  #### ${escapeGift(q.explanation)}`);
      }
      lines.push(`}`);
      lines.push(``);
    } else if (requiresMoodleManualGrading(q)) {
      // GIFT essays must have an empty response block. Use XML to preserve grader info.
      lines.push(`// Rubric: ${escapeGift(q.rubric || "").replace(/\r?\n/g, " | ")}`);
      lines.push(`// Model answer: ${escapeGift(q.modelAnswer || "").replace(/\r?\n/g, " | ")}`);
      lines.push(`::${qTitle}:: ${cleanQuestion} {}`);
      lines.push(``);
    } else {
      // Short answer
      lines.push(`::${qTitle}:: ${cleanQuestion} {`);
      if (q.modelAnswer) {
        lines.push(`  =${escapeGift(q.modelAnswer)}`);
      }
      lines.push(`}`);
      lines.push(``);
    }
  });

  return lines.join("\n");
}
