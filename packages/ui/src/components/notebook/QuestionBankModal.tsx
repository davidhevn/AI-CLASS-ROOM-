"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BLOOM_LABELS_VI,
  BLOOM_LEVELS,
  type BloomLevel,
  splitPlanIntoBatches,
} from "@notebooklm/core/question-bank";
import {
  buildWatermark,
  exportToGift,
  exportToMoodleXml,
  type ExportableQuestion,
} from "@notebooklm/core/moodle-export";
import { trpc } from "../../trpc/client";
import { showToast } from "./Toast";

type Props = {
  open: boolean;
  onClose: () => void;
  notebookId: string;
};

type ActiveTab = "generate" | "bank" | "stats" | "exams" | "history";

const BLOOM_COLORS: Record<BloomLevel, string> = {
  remember: "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300 border-purple-200 dark:border-purple-800",
  understand: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  apply: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  analyze: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  evaluate: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border-orange-200 dark:border-orange-800",
  create: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border-rose-200 dark:border-rose-800",
};

interface GradeDetailItem {
  questionId: string;
  type: string;
  question: string;
  bloomLevel: string;
  options?: string[];
  studentAnswerIndex?: number | null;
  correctAnswerIndex?: number | null;
  studentAnswer?: string;
  score: number;
  maxScore: number;
  isCorrect: boolean;
  feedback: string;
  modelAnswer?: string;
  rubric?: string;
  explanation?: string;
}

interface ExamSubmission {
  id: string;
  score: number;
  maxScore: number;
  percent: number;
  gradingDetails: GradeDetailItem[];
}

export function QuestionBankModal({ open, onClose, notebookId }: Props) {
  const [tab, setTab] = useState<ActiveTab>("bank");
  const utils = trpc.useUtils();

  // Queries
  const statsQuery = trpc.questionBank.stats.useQuery(
    { notebookId },
    { enabled: open },
  );
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterBloom, setFilterBloom] = useState<string>("all");

  const listQuery = trpc.questionBank.list.useQuery(
    {
      notebookId,
      status: filterStatus as "all" | "pending" | "approved" | "edited" | "rejected",
      bloom: filterBloom !== "all" ? (filterBloom as BloomLevel) : undefined,
    },
    { enabled: open },
  );

  const examsQuery = trpc.questionBank.listExams.useQuery(
    { notebookId },
    { enabled: open && (tab === "exams" || tab === "history") },
  );

  const attemptsQuery = trpc.questionBank.listAttempts.useQuery(
    { notebookId },
    { enabled: open && (tab === "exams" || tab === "history") },
  );

  // Mutations
  const generateMutation = trpc.questionBank.generate.useMutation();
  const reviewMutation = trpc.questionBank.review.useMutation({
    onSuccess: () => {
      utils.questionBank.list.invalidate({ notebookId });
      utils.questionBank.stats.invalidate({ notebookId });
    },
  });
  const updateMutation = trpc.questionBank.update.useMutation({
    onSuccess: () => {
      utils.questionBank.list.invalidate({ notebookId });
      utils.questionBank.stats.invalidate({ notebookId });
      setEditingQuestion(null);
      showToast("Đã cập nhật câu hỏi thành công");
    },
  });
  const deleteMutation = trpc.questionBank.remove.useMutation({
    onSuccess: () => {
      utils.questionBank.list.invalidate({ notebookId });
      utils.questionBank.stats.invalidate({ notebookId });
      showToast("Đã xoá câu hỏi");
    },
  });
  const createExamMutation = trpc.questionBank.createExam.useMutation({
    onSuccess: () => {
      utils.questionBank.listExams.invalidate({ notebookId });
      utils.questionBank.stats.invalidate({ notebookId });
      setIsCreatingExam(false);
      showToast("Đã tạo đề thi 15 phút thành công");
    },
  });
  const deleteExamMutation = trpc.questionBank.removeExam.useMutation({
    onSuccess: () => {
      utils.questionBank.listExams.invalidate({ notebookId });
      showToast("Đã xoá đề thi");
    },
  });
  const submitExamMutation = trpc.questionBank.submitExam.useMutation();

  // State for Generation Form
  const [genPlan, setGenPlan] = useState<Record<BloomLevel, number>>({
    remember: 2,
    understand: 2,
    apply: 2,
    analyze: 1,
    evaluate: 1,
    create: 0,
  });
  const [genType, setGenType] = useState<"mixed" | "mcq" | "short">("mixed");
  const [genLang, setGenLang] = useState<"vi" | "en">("vi");
  const [isGenerating, setIsGenerating] = useState(false);
  const [genProgressText, setGenProgressText] = useState("");

  const totalToGenerate = useMemo(
    () => BLOOM_LEVELS.reduce((sum, b) => sum + (genPlan[b] || 0), 0),
    [genPlan],
  );

  // State for Edit Question Modal
  const [editingQuestion, setEditingQuestion] = useState<{
    id: string;
    question: string;
    type: string;
    options: string[];
    answerIndex: number;
    modelAnswer: string;
    rubric: string;
    reviewedBloom: BloomLevel;
    difficulty: "easy" | "medium" | "hard";
    note: string;
  } | null>(null);

  // State for Exam Creation
  const [isCreatingExam, setIsCreatingExam] = useState(false);
  const [examTitle, setExamTitle] = useState("Bài kiểm tra 15 phút");
  const [examDuration, setExamDuration] = useState(15);
  const [examMatrix, setExamMatrix] = useState<Record<BloomLevel, number>>({
    remember: 2,
    understand: 2,
    apply: 2,
    analyze: 1,
    evaluate: 0,
    create: 0,
  });

  // State for Taking Exam
  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const activeExamQuery = trpc.questionBank.examById.useQuery(
    { id: activeExamId! },
    { enabled: !!activeExamId },
  );
  const [userExamAnswers, setUserExamAnswers] = useState<Record<string, number | string>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<ExamSubmission | null>(null);
  const [isGradingWithAi, setIsGradingWithAi] = useState(false);
  const [timeLeftSec, setTimeLeftSec] = useState(15 * 60);

  // Timer countdown for exam
  useEffect(() => {
    if (!activeExamId || examSubmitted) return;
    const interval = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeExamId, examSubmitted]);

  // Handler for Generation
  const handleStartGenerate = async () => {
    if (totalToGenerate < 1) {
      showToast("Vui lòng chọn ít nhất 1 câu hỏi để sinh.");
      return;
    }
    const batches = splitPlanIntoBatches(genPlan, 8);
    setIsGenerating(true);
    let totalInserted = 0;
    let totalDuplicates = 0;

    try {
      for (let i = 0; i < batches.length; i++) {
        setGenProgressText(`Đang sinh mẻ ${i + 1}/${batches.length}...`);
        const res = await generateMutation.mutateAsync({
          notebookId,
          plan: batches[i],
          type: genType,
          language: genLang,
        });
        totalInserted += res.inserted;
        totalDuplicates += res.duplicates;
      }
      showToast(`Hoàn tất! Đã thêm ${totalInserted} câu hỏi mới (${totalDuplicates} câu trùng đã lọc).`);
      utils.questionBank.list.invalidate({ notebookId });
      utils.questionBank.stats.invalidate({ notebookId });
      setTab("bank");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi sinh câu hỏi";
      showToast(msg);
    } finally {
      setIsGenerating(false);
      setGenProgressText("");
    }
  };

  // Handler for Submitting Exam with AI Grading
  const handleSubmitExam = async () => {
    if (!activeExamId) return;
    setIsGradingWithAi(true);
    try {
      const res = await submitExamMutation.mutateAsync({
        examId: activeExamId,
        answers: userExamAnswers,
      });
      setSubmissionResult(res as unknown as ExamSubmission);
      setExamSubmitted(true);
      utils.questionBank.listAttempts.invalidate({ notebookId });
      showToast(`AI đã chấm xong! Điểm số: ${res.score}/${res.maxScore} (${res.percent}%)`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi chấm bài thi";
      showToast(msg);
    } finally {
      setIsGradingWithAi(false);
    }
  };

  // Handler for Export Moodle XML
  const handleExportMoodleXml = () => {
    const questions = listQuery.data || [];
    if (questions.length === 0) {
      showToast("Không có câu hỏi để xuất Moodle XML");
      return;
    }
    const xml = exportToMoodleXml(
      questions as unknown as ExportableQuestion[],
      `AI Class Room — ${notebookId.slice(0, 8)}`,
    );
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `moodle_quiz_${notebookId.slice(0, 8)}.xml`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Đã xuất bộ đề chuẩn Moodle XML sẵn sàng nạp vào LMS ICTU!");
  };

  // Handler for Export GIFT Format
  const handleExportGift = () => {
    const questions = listQuery.data || [];
    if (questions.length === 0) {
      showToast("Không có câu hỏi để xuất GIFT");
      return;
    }
    const gift = exportToGift(
      questions as unknown as ExportableQuestion[],
      `AI Class Room — ${notebookId.slice(0, 8)}`,
    );
    const blob = new Blob([gift], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `moodle_gift_${notebookId.slice(0, 8)}.gift.txt`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Đã xuất bộ đề định dạng GIFT cho Moodle!");
  };

  // Handler for Export CSV with Watermark
  const handleExportCsv = () => {
    const questions = listQuery.data || [];
    if (questions.length === 0) {
      showToast("Không có câu hỏi để xuất CSV");
      return;
    }
    const wm = buildWatermark(notebookId);
    const watermarkHeaders = [
      `# ${wm.systemName} — ${wm.institution}`,
      `# ${wm.notice}`,
      `# Document ID: ${wm.documentId} | Generated At: ${wm.generatedAt}`,
      `# ------------------------------------------------------------`,
    ];
    const headers = [
      "ID",
      "Loại câu",
      "Mức Bloom",
      "Độ khó",
      "Trạng thái duyệt",
      "Bloom GV xác nhận",
      "Nội dung câu hỏi",
      "Phương án A",
      "Phương án B",
      "Phương án C",
      "Phương án D",
      "Đáp án đúng",
      "Đáp án mẫu / Rubric",
      "Giải thích",
      "Trích dẫn nguồn",
    ];
    const rows = questions.map((q) => {
      const opts = q.options || [];
      return [
        `"${q.id}"`,
        `"${q.type}"`,
        `"${q.bloomLevel}"`,
        `"${q.difficulty}"`,
        `"${q.reviewStatus}"`,
        `"${q.reviewedBloom || ""}"`,
        `"${q.question.replace(/"/g, '""')}"`,
        `"${(opts[0] || "").replace(/"/g, '""')}"`,
        `"${(opts[1] || "").replace(/"/g, '""')}"`,
        `"${(opts[2] || "").replace(/"/g, '""')}"`,
        `"${(opts[3] || "").replace(/"/g, '""')}"`,
        `"${q.answerIndex !== null ? ["A", "B", "C", "D"][q.answerIndex] : ""}"`,
        `"${((q.modelAnswer || "") + (q.rubric ? " | " + q.rubric : "")).replace(/"/g, '""')}"`,
        `"${(q.explanation || "").replace(/"/g, '""')}"`,
        `"${(q.sourceExcerpt || "").replace(/"/g, '""')}"`,
      ].join(",");
    });
    const csvContent =
      "\uFEFF" + [...watermarkHeaders, headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ngan_hang_cau_hoi_bloom_${notebookId.slice(0, 8)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Đã tải xuống file CSV ngân hàng câu hỏi (đã đóng dấu bản quyền)");
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-canvas/70 backdrop-blur-md">
      <div className="relative w-full max-w-5xl h-[92vh] max-h-[850px] bg-surface rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-border-subtle/70">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle shrink-0 bg-elevated/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white">
              <span className="material-symbols-outlined text-2xl">
                school
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-fg">
                  AI Class Room — Ngân hàng câu hỏi & Đề thi
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                  Bloom 85%+ • Moodle LMS
                </span>
              </div>
              <p className="text-xs text-fg-muted">
                Thang 6 bậc Bloom, chống trùng qua embedding, chấm tự động có nhận xét AI & tích hợp LMS ICTU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface text-fg-muted hover:text-fg transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-6 border-b border-border-subtle bg-surface/50 text-xs font-medium shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => { setTab("bank"); setActiveExamId(null); }}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition-colors shrink-0 ${
              tab === "bank" && !activeExamId
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-semibold"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">inventory_2</span>
            Ngân hàng & Duyệt
            {statsQuery.data && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-surface border border-border-subtle text-[10px]">
                {statsQuery.data.total}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => { setTab("generate"); setActiveExamId(null); }}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition-colors shrink-0 ${
              tab === "generate" && !activeExamId
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-semibold"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">auto_awesome</span>
            Sinh câu hỏi mới
          </button>

          <button
            type="button"
            onClick={() => { setTab("stats"); setActiveExamId(null); }}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition-colors shrink-0 ${
              tab === "stats" && !activeExamId
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-semibold"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">analytics</span>
            Đo lường & Nghiệm thu
          </button>

          <button
            type="button"
            onClick={() => { setTab("exams"); }}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition-colors shrink-0 ${
              tab === "exams"
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-semibold"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">timer</span>
            Đề thi 15 phút
            {examsQuery.data && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-surface border border-border-subtle text-[10px]">
                {examsQuery.data.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => { setTab("history"); setActiveExamId(null); }}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 transition-colors shrink-0 ${
              tab === "history"
                ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-semibold"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">history</span>
            Lịch sử làm bài
            {attemptsQuery.data && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-surface border border-border-subtle text-[10px]">
                {attemptsQuery.data.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-canvas/30">
          {/* TAB 1: GENERATE */}
          {tab === "generate" && !activeExamId && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="p-4 rounded-xl bg-elevated border border-border-subtle">
                <h3 className="text-sm font-bold text-fg mb-1">
                  Thiết lập số lượng câu hỏi theo thang Bloom
                </h3>
                <p className="text-xs text-fg-muted mb-4">
                  Hệ thống sẽ lấy các đoạn chunk từ tài liệu, sinh câu hỏi và tự động khử trùng lặp qua vector embedding.
                </p>

                <div className="space-y-3">
                  {BLOOM_LEVELS.map((level) => (
                    <div
                      key={level}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border-subtle"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded border uppercase ${BLOOM_COLORS[level]}`}>
                          {BLOOM_LABELS_VI[level]}
                        </span>
                        <span className="text-xs text-fg-secondary">
                          {level === "remember" && "Định nghĩa, sự kiện, công thức"}
                          {level === "understand" && "Giải thích, so sánh, phân loại"}
                          {level === "apply" && "Giải quyết bài toán, vận dụng tình huống"}
                          {level === "analyze" && "Phân rã thành phần, quan hệ nguyên nhân"}
                          {level === "evaluate" && "Phán đoán, bảo vệ quan điểm theo tiêu chí"}
                          {level === "create" && "Đề xuất giải pháp mới, thiết kế mô hình"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setGenPlan((p) => ({
                              ...p,
                              [level]: Math.max(0, (p[level] || 0) - 1),
                            }))
                          }
                          className="w-7 h-7 rounded border border-border-subtle hover:bg-elevated flex items-center justify-center text-sm font-bold text-fg-secondary"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-sm font-bold text-fg">
                          {genPlan[level] || 0}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setGenPlan((p) => ({
                              ...p,
                              [level]: Math.min(10, (p[level] || 0) + 1),
                            }))
                          }
                          className="w-7 h-7 rounded border border-border-subtle hover:bg-elevated flex items-center justify-center text-sm font-bold text-fg-secondary"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-elevated border border-border-subtle">
                  <label className="text-xs font-semibold text-fg block mb-2">
                    Loại câu hỏi
                  </label>
                  <select
                    value={genType}
                    onChange={(e) => setGenType(e.target.value as "mixed" | "mcq" | "short")}
                    className="w-full text-xs p-2.5 rounded-lg bg-surface border border-border-subtle text-fg focus:outline-none focus:border-emerald-500"
                  >
                    <option value="mixed">Trộn cả hai (70% Trắc nghiệm / 30% Câu ngắn)</option>
                    <option value="mcq">Chỉ trắc nghiệm 4 lựa chọn (MCQ)</option>
                    <option value="short">Chỉ câu trả lời ngắn (Kèm rubric)</option>
                  </select>
                </div>

                <div className="p-4 rounded-xl bg-elevated border border-border-subtle">
                  <label className="text-xs font-semibold text-fg block mb-2">
                    Ngôn ngữ câu hỏi
                  </label>
                  <select
                    value={genLang}
                    onChange={(e) => setGenLang(e.target.value as "vi" | "en")}
                    className="w-full text-xs p-2.5 rounded-lg bg-surface border border-border-subtle text-fg focus:outline-none focus:border-emerald-500"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    Tổng số câu cần sinh: {totalToGenerate} câu
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Sẽ được chia thành {Math.ceil(totalToGenerate / 8)} mẻ gọi AI để tránh serverless timeout.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isGenerating || totalToGenerate === 0}
                  onClick={handleStartGenerate}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50 flex items-center gap-2"
                >
                  {isGenerating ? (
                    <>
                      <span className="material-symbols-outlined text-[16px] animate-spin">
                        progress_activity
                      </span>
                      {genProgressText || "Đang xử lý..."}
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px]">
                        bolt
                      </span>
                      Bắt đầu sinh câu hỏi
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: BANK & REVIEW */}
          {tab === "bank" && !activeExamId && (
            <div className="space-y-4">
              {/* Filter Bar with Export Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-elevated border border-border-subtle">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-fg-muted mr-1">Lọc:</span>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="text-xs p-1.5 rounded-lg bg-surface border border-border-subtle text-fg"
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="pending">⏳ Chờ duyệt (Pending)</option>
                    <option value="approved">✅ Đã duyệt (Approved)</option>
                    <option value="edited">✏️ Đã sửa (Edited)</option>
                    <option value="rejected">❌ Bị loại (Rejected)</option>
                  </select>

                  <select
                    value={filterBloom}
                    onChange={(e) => setFilterBloom(e.target.value)}
                    className="text-xs p-1.5 rounded-lg bg-surface border border-border-subtle text-fg"
                  >
                    <option value="all">Tất cả mức Bloom</option>
                    {BLOOM_LEVELS.map((b) => (
                      <option key={b} value={b}>
                        {BLOOM_LABELS_VI[b]} ({b})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Moodle LMS Export Buttons */}
                  <button
                    type="button"
                    onClick={handleExportMoodleXml}
                    title="Xuất file Moodle XML để import vào Question Bank của Moodle LMS"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 border border-orange-500/30 text-xs font-semibold"
                  >
                    <span className="material-symbols-outlined text-[15px]">extension</span>
                    Moodle XML
                  </button>

                  <button
                    type="button"
                    onClick={handleExportGift}
                    title="Xuất định dạng Moodle GIFT format"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border-subtle hover:bg-surface/80 text-xs font-medium text-fg-secondary"
                  >
                    <span className="material-symbols-outlined text-[15px]">code</span>
                    GIFT
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    title="Xuất CSV kèm watermark bản quyền"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border-subtle hover:bg-surface/80 text-xs font-medium text-fg-secondary"
                  >
                    <span className="material-symbols-outlined text-[15px]">download</span>
                    CSV
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab("generate")}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <span className="material-symbols-outlined text-[15px]">add</span>
                    Sinh thêm
                  </button>
                </div>
              </div>

              {/* Questions List */}
              {listQuery.isLoading ? (
                <div className="p-12 text-center text-fg-muted">
                  <span className="material-symbols-outlined text-3xl animate-spin mb-2">progress_activity</span>
                  <p className="text-xs">Đang tải ngân hàng câu hỏi...</p>
                </div>
              ) : (listQuery.data || []).length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-dashed border-border-subtle bg-surface/30">
                  <span className="material-symbols-outlined text-4xl text-fg-muted mb-2">quiz</span>
                  <p className="text-sm font-semibold text-fg">Chưa có câu hỏi nào</p>
                  <p className="text-xs text-fg-muted mt-1 mb-4">
                    Nhấn nút "Sinh câu hỏi mới" để AI tạo ngân hàng câu hỏi chuẩn Bloom từ tài liệu của anh.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("generate")}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    Sinh câu hỏi ngay
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {(listQuery.data || []).map((q, idx) => (
                    <div
                      key={q.id}
                      className={`p-4 rounded-xl bg-surface border transition-all ${
                        q.reviewStatus === "approved"
                          ? "border-emerald-500/40 shadow-sm"
                          : q.reviewStatus === "edited"
                          ? "border-blue-500/40 shadow-sm"
                          : q.reviewStatus === "rejected"
                          ? "border-red-500/30 opacity-60"
                          : "border-border-subtle hover:border-border-strong"
                      }`}
                    >
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-fg-muted">
                            #{idx + 1}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-surface border border-border-subtle text-fg-secondary">
                            {q.type === "mcq" ? "Trắc nghiệm 4 lựa chọn" : "Câu trả lời ngắn"}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${BLOOM_COLORS[q.bloomLevel as BloomLevel] || ""}`}>
                            {BLOOM_LABELS_VI[q.bloomLevel as BloomLevel] || q.bloomLevel}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-surface border border-border-subtle text-fg-muted">
                            Độ khó: {q.difficulty === "easy" ? "Dễ" : q.difficulty === "hard" ? "Khó" : "Vừa"}
                          </span>
                          {q.usedCount > 0 && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300">
                              Đã dùng {q.usedCount} lần
                            </span>
                          )}
                        </div>

                        {/* Status Badge */}
                        <div>
                          {q.reviewStatus === "approved" && (
                            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[15px]">check_circle</span>
                              Đã duyệt Đạt
                            </span>
                          )}
                          {q.reviewStatus === "edited" && (
                            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[15px]">edit_note</span>
                              Đã chỉnh sửa
                            </span>
                          )}
                          {q.reviewStatus === "rejected" && (
                            <span className="text-[11px] font-bold text-red-500 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[15px]">cancel</span>
                              Bị loại
                            </span>
                          )}
                          {q.reviewStatus === "pending" && (
                            <span className="text-[11px] font-bold text-amber-500 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[15px]">hourglass_empty</span>
                              Chờ duyệt
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Question Text */}
                      <p className="text-sm font-semibold text-fg mb-3 leading-relaxed">
                        {q.question}
                      </p>

                      {/* Options or Model Answer */}
                      {q.type === "mcq" && q.options && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = q.answerIndex === optIdx;
                            return (
                              <div
                                key={optIdx}
                                className={`p-2.5 rounded-lg text-xs flex items-start gap-2 border ${
                                  isCorrect
                                    ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold"
                                    : "bg-surface border-border-subtle text-fg-secondary"
                                }`}
                              >
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                  isCorrect ? "bg-emerald-500 text-white" : "bg-elevated text-fg-muted"
                                }`}>
                                  {["A", "B", "C", "D"][optIdx]}
                                </span>
                                <span className="flex-1">{opt}</span>
                                {isCorrect && (
                                  <span className="material-symbols-outlined text-[16px] text-emerald-600">check</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {q.type === "short" && (
                        <div className="p-3 rounded-lg bg-surface border border-border-subtle mb-3 space-y-1.5 text-xs">
                          <div>
                            <span className="font-bold text-fg-secondary">Đáp án mẫu: </span>
                            <span className="text-fg">{q.modelAnswer}</span>
                          </div>
                          {q.rubric && (
                            <div>
                              <span className="font-bold text-fg-secondary">Rubric chấm điểm: </span>
                              <span className="text-fg-muted whitespace-pre-line">{q.rubric}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Source Excerpt */}
                      {q.sourceExcerpt && (
                        <details className="text-xs text-fg-muted mb-3 cursor-pointer">
                          <summary className="hover:text-fg font-medium flex items-center gap-1 select-none">
                            <span className="material-symbols-outlined text-[14px]">format_quote</span>
                            Xem trích dẫn nguồn tài liệu
                          </summary>
                          <div className="mt-1.5 p-2 rounded bg-surface/80 border border-border-subtle italic text-[11px] leading-relaxed">
                            "{q.sourceExcerpt}"
                          </div>
                        </details>
                      )}

                      {/* Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle/60 text-xs">
                        <div className="flex items-center gap-1.5">
                          {/* Approve Button */}
                          <button
                            type="button"
                            onClick={() =>
                              reviewMutation.mutate({
                                id: q.id,
                                status: "approved",
                                reviewedBloom: (q.reviewedBloom || q.bloomLevel) as BloomLevel,
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-all ${
                              q.reviewStatus === "approved"
                                ? "bg-emerald-600 text-white shadow-sm"
                                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[15px]">check</span>
                            Đạt
                          </button>

                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() =>
                              setEditingQuestion({
                                id: q.id,
                                question: q.question,
                                type: q.type,
                                options: q.options || ["", "", "", ""],
                                answerIndex: q.answerIndex ?? 0,
                                modelAnswer: q.modelAnswer || "",
                                rubric: q.rubric || "",
                                reviewedBloom: (q.reviewedBloom || q.bloomLevel) as BloomLevel,
                                difficulty: (q.difficulty as "easy" | "medium" | "hard") || "medium",
                                note: q.reviewNote || "",
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-surface border border-border-subtle hover:bg-elevated text-fg-secondary flex items-center gap-1"
                          >
                            <span className="material-symbols-outlined text-[15px]">edit</span>
                            Sửa
                          </button>

                          {/* Reject Button */}
                          <button
                            type="button"
                            onClick={() =>
                              reviewMutation.mutate({
                                id: q.id,
                                status: "rejected",
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-all ${
                              q.reviewStatus === "rejected"
                                ? "bg-red-600 text-white"
                                : "text-red-500 hover:bg-red-500/10"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[15px]">close</span>
                            Loại
                          </button>
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm("Anh có chắc muốn xoá câu hỏi này khỏi ngân hàng?")) {
                              deleteMutation.mutate({ id: q.id });
                            }
                          }}
                          className="p-1 rounded text-fg-muted hover:text-red-500 transition-colors"
                          title="Xoá vĩnh viễn"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: STATS & METRICS */}
          {tab === "stats" && !activeExamId && (
            <div className="max-w-3xl mx-auto space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-elevated border border-border-subtle">
                  <p className="text-[11px] font-medium text-fg-muted">Tổng số câu trong kho</p>
                  <p className="text-2xl font-bold text-fg mt-1">
                    {statsQuery.data?.total || 0}
                  </p>
                  <p className="text-[10px] text-fg-muted mt-1">
                    {statsQuery.data?.pending || 0} câu chờ duyệt
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                    Tỷ lệ Đạt nghiệm thu
                  </p>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {statsQuery.data?.passRate !== null && statsQuery.data?.passRate !== undefined
                      ? `${(statsQuery.data.passRate * 100).toFixed(1)}%`
                      : "Chưa đủ"}
                  </p>
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1">
                    Mục tiêu đề tài: ≥ 85%
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30">
                  <p className="text-[11px] font-medium text-blue-800 dark:text-blue-300">
                    Bloom chính xác
                  </p>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                    {statsQuery.data?.bloomAccuracy !== null && statsQuery.data?.bloomAccuracy !== undefined
                      ? `${(statsQuery.data.bloomAccuracy * 100).toFixed(1)}%`
                      : "Chưa đủ"}
                  </p>
                  <p className="text-[10px] text-blue-700 dark:text-blue-400 mt-1">
                    Độ khớp phân loại
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30">
                  <p className="text-[11px] font-medium text-purple-800 dark:text-purple-300">
                    Câu hỏi khả dụng
                  </p>
                  <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                    {(statsQuery.data?.approved || 0) + (statsQuery.data?.edited || 0)}
                  </p>
                  <p className="text-[10px] text-purple-700 dark:text-purple-400 mt-1">
                    Sẵn sàng ra đề thi
                  </p>
                </div>
              </div>

              {/* Bloom Distribution Table */}
              <div className="p-5 rounded-xl bg-elevated border border-border-subtle">
                <h3 className="text-sm font-bold text-fg mb-3">
                  Phân bổ câu hỏi theo 6 bậc nhận thức Bloom
                </h3>

                <div className="space-y-3">
                  {BLOOM_LEVELS.map((level) => {
                    const info = statsQuery.data?.byBloom?.[level] || { total: 0, usable: 0 };
                    const percent = statsQuery.data?.total
                      ? Math.round((info.total / statsQuery.data.total) * 100)
                      : 0;
                    return (
                      <div key={level} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-fg flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${BLOOM_COLORS[level].split(" ")[0]}`} />
                            {BLOOM_LABELS_VI[level]} ({level})
                          </span>
                          <span className="text-fg-muted">
                            <b className="text-fg">{info.usable}</b> khả dụng / {info.total} tổng ({percent}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface overflow-hidden border border-border-subtle">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Export for Report & LMS */}
              <div className="p-5 rounded-xl bg-surface border border-border-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-fg">Tích hợp LMS & Xuất phụ lục báo cáo</h4>
                  <p className="text-xs text-fg-muted mt-0.5">
                    Xuất câu hỏi chuẩn Moodle XML/GIFT cho hệ thống E-Learning ICTU hoặc tải CSV có Watermark bảo mật.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportMoodleXml}
                    className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">extension</span>
                    Moodle XML
                  </button>
                  <button
                    type="button"
                    onClick={handleExportGift}
                    className="px-3.5 py-2 rounded-xl bg-surface border border-border-subtle hover:bg-elevated text-fg font-semibold text-xs flex items-center gap-1.5 shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">code</span>
                    GIFT
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">download</span>
                    CSV có Watermark
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EXAMS */}
          {tab === "exams" && !activeExamId && (
            <div className="space-y-6">
              {/* Header Actions */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-elevated border border-border-subtle">
                <div>
                  <h3 className="text-sm font-bold text-fg">Quản lý Đề kiểm tra 15 phút</h3>
                  <p className="text-xs text-fg-muted">
                    Tạo đề tự động từ các câu hỏi đã duyệt Đạt theo ma trận Bloom, không trùng lặp và có AI chấm điểm.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreatingExam(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[17px]">add_task</span>
                  Tạo đề thi mới
                </button>
              </div>

              {/* Create Exam Dialog */}
              {isCreatingExam && (
                <div className="p-5 rounded-2xl bg-surface border border-emerald-500/50 shadow-xl space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                    <h4 className="text-sm font-bold text-fg">Tạo đề thi mới theo ma trận Bloom</h4>
                    <button
                      type="button"
                      onClick={() => setIsCreatingExam(false)}
                      className="text-fg-muted hover:text-fg text-sm"
                    >
                      Huỷ
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-fg block mb-1">Tên đề thi</label>
                      <input
                        type="text"
                        value={examTitle}
                        onChange={(e) => setExamTitle(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-lg bg-elevated border border-border-subtle text-fg"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-fg block mb-1">Thời gian làm bài (phút)</label>
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={examDuration}
                        onChange={(e) => setExamDuration(Number(e.target.value))}
                        className="w-full text-xs p-2.5 rounded-lg bg-elevated border border-border-subtle text-fg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-fg block mb-2">
                      Ma trận Bloom (chọn số câu cần lấy từ kho câu đã duyệt)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {BLOOM_LEVELS.map((level) => {
                        const usable = statsQuery.data?.byBloom?.[level]?.usable || 0;
                        return (
                          <div
                            key={level}
                            className="p-2.5 rounded-lg bg-elevated border border-border-subtle flex items-center justify-between"
                          >
                            <div>
                              <span className="text-xs font-semibold text-fg block">
                                {BLOOM_LABELS_VI[level]}
                              </span>
                              <span className="text-[10px] text-fg-muted">
                                Có sẵn: {usable} câu
                              </span>
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={usable}
                              value={examMatrix[level] || 0}
                              onChange={(e) =>
                                setExamMatrix((m) => ({
                                  ...m,
                                  [level]: Math.max(0, Number(e.target.value)),
                                }))
                              }
                              className="w-12 text-center text-xs p-1 rounded bg-surface border border-border-subtle text-fg font-bold"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreatingExam(false)}
                      className="px-3 py-1.5 rounded-lg border border-border-subtle text-xs text-fg-secondary"
                    >
                      Huỷ bỏ
                    </button>
                    <button
                      type="button"
                      disabled={createExamMutation.isPending}
                      onClick={() =>
                        createExamMutation.mutate({
                          notebookId,
                          title: examTitle,
                          durationMinutes: examDuration,
                          matrix: examMatrix,
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm"
                    >
                      {createExamMutation.isPending ? "Đang chọn câu..." : "Xác nhận tạo đề"}
                    </button>
                  </div>
                </div>
              )}

              {/* Exams List */}
              {examsQuery.isLoading ? (
                <div className="p-8 text-center text-fg-muted">Đang tải danh sách đề thi...</div>
              ) : (examsQuery.data || []).length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-border-subtle bg-surface/30">
                  <p className="text-xs text-fg-muted">Chưa có đề thi nào được tạo. Hãy nhấn "Tạo đề thi mới" ở trên!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(examsQuery.data || []).map((exam) => (
                    <div
                      key={exam.id}
                      className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-emerald-500/50 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <h4 className="text-sm font-bold text-fg truncate pr-2">
                            {exam.title}
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 font-semibold shrink-0">
                            {exam.durationMinutes} phút
                          </span>
                        </div>
                        <p className="text-xs text-fg-muted mb-3">
                          Gồm {exam.questionCount} câu hỏi chuẩn Bloom
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-border-subtle/60">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveExamId(exam.id);
                            setTimeLeftSec(exam.durationMinutes * 60);
                            setUserExamAnswers({});
                            setExamSubmitted(false);
                            setSubmissionResult(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                        >
                          <span className="material-symbols-outlined text-[15px]">play_arrow</span>
                          Làm bài thi
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (confirm("Anh có chắc muốn xoá đề thi này?")) {
                              deleteExamMutation.mutate({ id: exam.id });
                            }
                          }}
                          className="p-1.5 text-fg-muted hover:text-red-500 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: HISTORY OF ATTEMPTS */}
          {tab === "history" && !activeExamId && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="p-4 rounded-xl bg-elevated border border-border-subtle flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-fg">Lịch sử bài thi & Kết quả chấm</h3>
                  <p className="text-xs text-fg-muted">
                    Lưu trữ toàn bộ các lần sinh viên làm bài thi, điểm số và nhận xét chi tiết của AI.
                  </p>
                </div>
              </div>

              {attemptsQuery.isLoading ? (
                <div className="p-12 text-center text-fg-muted">Đang tải lịch sử làm bài...</div>
              ) : (attemptsQuery.data || []).length === 0 ? (
                <div className="p-12 text-center rounded-2xl border border-dashed border-border-subtle bg-surface/30">
                  <span className="material-symbols-outlined text-4xl text-fg-muted mb-2">history_edu</span>
                  <p className="text-sm font-semibold text-fg">Chưa có lượt nộp bài nào</p>
                  <p className="text-xs text-fg-muted mt-1">
                    Hãy vào tab "Đề thi 15 phút" và bấm "Làm bài thi" để trải nghiệm AI chấm điểm tự động.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(attemptsQuery.data || []).map((att, idx) => (
                    <div
                      key={att.id}
                      className="p-4 rounded-xl bg-surface border border-border-subtle hover:border-border-strong transition-all"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-fg-muted">#{idx + 1}</span>
                          <span className="text-xs font-bold text-fg">
                            Lượt nộp: {new Date(att.completedAt).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            att.percent >= 80
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                              : att.percent >= 50
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300"
                              : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
                          }`}>
                            {att.score}/{att.maxScore} điểm ({att.percent}%)
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 text-xs text-fg-muted flex items-center justify-between pt-2 border-t border-border-subtle/50">
                        <span className="font-mono text-[11px]">Mã bài: {att.id}</span>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          Đã chấm tự động bởi AI
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ACTIVE EXAM RUNNER (Taking the exam) */}
          {activeExamId && (
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Exam Header */}
              <div className="p-4 rounded-xl bg-elevated border border-border-subtle flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10 shadow-md">
                <div>
                  <h3 className="text-sm font-bold text-fg">
                    {activeExamQuery.data?.title}
                  </h3>
                  <p className="text-xs text-fg-muted">
                    {examSubmitted ? "Đã hoàn thành — Kết quả chấm bài" : "Thời gian còn lại:"}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {!examSubmitted && (
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 font-mono font-bold text-sm border border-orange-500/30">
                      <span className="material-symbols-outlined text-[17px]">timer</span>
                      {Math.floor(timeLeftSec / 60).toString().padStart(2, "0")}:
                      {(timeLeftSec % 60).toString().padStart(2, "0")}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveExamId(null);
                      setSubmissionResult(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-surface border border-border-subtle hover:bg-surface/80 text-xs font-semibold text-fg-secondary"
                  >
                    Quay lại danh sách
                  </button>

                  {!examSubmitted && (
                    <button
                      type="button"
                      disabled={isGradingWithAi}
                      onClick={handleSubmitExam}
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {isGradingWithAi ? (
                        <>
                          <span className="material-symbols-outlined text-[15px] animate-spin">
                            progress_activity
                          </span>
                          AI đang chấm bài...
                        </>
                      ) : (
                        "Nộp bài"
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Result Summary Banner (if submitted) */}
              {examSubmitted && submissionResult && (
                <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-teal-500/15 to-blue-500/15 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-base font-bold text-fg">Kết quả chấm thi tự động bởi AI</h4>
                      <p className="text-xs text-fg-muted mt-0.5">
                        Hệ thống đã chấm tự động trắc nghiệm khách quan và đánh giá câu trả lời ngắn theo Rubric.
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                        {submissionResult.score}/{submissionResult.maxScore}
                      </span>
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Đạt {submissionResult.percent}%
                      </p>
                    </div>
                  </div>

                  {/* Watermark certificate line */}
                  <div className="pt-2 border-t border-emerald-500/20 flex items-center justify-between text-[11px] text-fg-muted font-mono">
                    <span>🛡️ AI Class Room — ICTU • Mã xác thực bài thi: {submissionResult.id}</span>
                    <span>Bảo mật nội dung học liệu</span>
                  </div>
                </div>
              )}

              {/* Questions List for Exam */}
              <div className="space-y-4">
                {(activeExamQuery.data?.questions || []).map((q, idx) => {
                  const userAnswer = userExamAnswers[q.id];
                  const isMcq = q.type === "mcq";
                  const gradeInfo = submissionResult?.gradingDetails.find((g) => g.questionId === q.id);

                  return (
                    <div
                      key={q.id}
                      className={`p-5 rounded-xl bg-surface border ${
                        examSubmitted
                          ? gradeInfo?.isCorrect
                            ? "border-emerald-500/50"
                            : "border-red-500/40"
                          : "border-border-subtle"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-fg-muted">
                            Câu {idx + 1}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${BLOOM_COLORS[q.bloomLevel as BloomLevel] || ""}`}>
                            {BLOOM_LABELS_VI[q.bloomLevel as BloomLevel] || q.bloomLevel}
                          </span>
                          <span className="text-[10px] text-fg-muted">
                            ({isMcq ? "Trắc nghiệm" : "Tự luận ngắn"})
                          </span>
                        </div>

                        {/* Grade badge if submitted */}
                        {examSubmitted && gradeInfo && (
                          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            gradeInfo.isCorrect
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                              : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
                          }`}>
                            +{gradeInfo.score}/{gradeInfo.maxScore} điểm
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-fg mb-4 leading-relaxed">
                        {q.question}
                      </p>

                      {/* MCQ Options */}
                      {isMcq && q.options && (
                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isSelected = userAnswer === optIdx;
                            const isAnswer = q.answerIndex === optIdx;
                            let style = "bg-surface border-border-subtle text-fg-secondary hover:border-emerald-500/50";
                            if (examSubmitted) {
                              if (isAnswer) {
                                style = "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold";
                              } else if (isSelected && !isAnswer) {
                                style = "bg-red-50 dark:bg-red-500/15 border-red-500 text-red-900 dark:text-red-200";
                              }
                            } else if (isSelected) {
                              style = "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold";
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={examSubmitted}
                                onClick={() =>
                                  setUserExamAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: optIdx,
                                  }))
                                }
                                className={`w-full p-3 rounded-lg text-xs flex items-center gap-2.5 border text-left transition-all ${style}`}
                              >
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                                  isSelected ? "bg-emerald-500 text-white" : "bg-elevated text-fg-muted"
                                }`}>
                                  {["A", "B", "C", "D"][optIdx]}
                                </span>
                                <span className="flex-1">{opt}</span>
                                {examSubmitted && isAnswer && (
                                  <span className="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Short Answer Input */}
                      {!isMcq && (
                        <div className="space-y-2">
                          <textarea
                            disabled={examSubmitted}
                            rows={3}
                            value={(userAnswer as string) || ""}
                            onChange={(e) =>
                              setUserExamAnswers((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder="Nhập câu trả lời ngắn của anh..."
                            className="w-full text-xs p-3 rounded-lg bg-surface border border-border-subtle text-fg focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      )}

                      {/* AI Teacher Feedback & Grading for this question */}
                      {examSubmitted && gradeInfo && (
                        <div className="mt-3 p-3 rounded-lg bg-elevated border border-border-subtle text-xs space-y-1.5">
                          <div className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                            <span className="material-symbols-outlined text-[16px]">psychology</span>
                            <span>Nhận xét của Giảng viên AI:</span>
                          </div>
                          <p className="text-fg leading-relaxed">
                            {gradeInfo.feedback}
                          </p>
                          {q.modelAnswer && (
                            <div className="pt-2 border-t border-border-subtle/50 text-fg-muted">
                              <b>Đáp án mẫu chuẩn:</b> {q.modelAnswer}
                            </div>
                          )}
                          {q.rubric && (
                            <div className="text-fg-muted whitespace-pre-line">
                              <b>Rubric tham chiếu:</b> {q.rubric}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* EDIT QUESTION MODAL OVERLAY */}
        {editingQuestion && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-canvas/80 backdrop-blur-sm">
            <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto p-5 rounded-2xl bg-surface border border-border-subtle shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                <h4 className="text-sm font-bold text-fg">Chỉnh sửa câu hỏi & Mức Bloom</h4>
                <button
                  type="button"
                  onClick={() => setEditingQuestion(null)}
                  className="text-fg-muted hover:text-fg text-sm"
                >
                  Huỷ
                </button>
              </div>

              <div>
                <label className="text-xs font-semibold text-fg block mb-1">Nội dung câu hỏi</label>
                <textarea
                  rows={3}
                  value={editingQuestion.question}
                  onChange={(e) =>
                    setEditingQuestion((p) => p && { ...p, question: e.target.value })
                  }
                  className="w-full text-xs p-2.5 rounded-lg bg-elevated border border-border-subtle text-fg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-fg block mb-1">Xác nhận mức Bloom</label>
                  <select
                    value={editingQuestion.reviewedBloom}
                    onChange={(e) =>
                      setEditingQuestion((p) => p && { ...p, reviewedBloom: e.target.value as BloomLevel })
                    }
                    className="w-full text-xs p-2 rounded-lg bg-elevated border border-border-subtle text-fg"
                  >
                    {BLOOM_LEVELS.map((b) => (
                      <option key={b} value={b}>
                        {BLOOM_LABELS_VI[b]} ({b})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-fg block mb-1">Độ khó</label>
                  <select
                    value={editingQuestion.difficulty}
                    onChange={(e) =>
                      setEditingQuestion((p) => p && { ...p, difficulty: e.target.value as "easy" | "medium" | "hard" })
                    }
                    className="w-full text-xs p-2 rounded-lg bg-elevated border border-border-subtle text-fg"
                  >
                    <option value="easy">Dễ</option>
                    <option value="medium">Vừa</option>
                    <option value="hard">Khó</option>
                  </select>
                </div>
              </div>

              {/* Options for MCQ */}
              {editingQuestion.type === "mcq" && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-fg block">
                    4 Phương án (Chọn nút tròn để đặt đáp án đúng)
                  </label>
                  {editingQuestion.options.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correctAnswer"
                        checked={editingQuestion.answerIndex === i}
                        onChange={() =>
                          setEditingQuestion((p) => p && { ...p, answerIndex: i })
                        }
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const newOpts = [...editingQuestion.options];
                          newOpts[i] = e.target.value;
                          setEditingQuestion((p) => p && { ...p, options: newOpts });
                        }}
                        className="flex-1 text-xs p-2 rounded-lg bg-elevated border border-border-subtle text-fg"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Model answer for short */}
              {editingQuestion.type === "short" && (
                <div className="space-y-2">
                  <div>
                    <label className="text-xs font-semibold text-fg block mb-1">Đáp án mẫu</label>
                    <textarea
                      rows={2}
                      value={editingQuestion.modelAnswer}
                      onChange={(e) =>
                        setEditingQuestion((p) => p && { ...p, modelAnswer: e.target.value })
                      }
                      className="w-full text-xs p-2 rounded-lg bg-elevated border border-border-subtle text-fg"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-fg block mb-1">Rubric chấm điểm</label>
                    <textarea
                      rows={2}
                      value={editingQuestion.rubric}
                      onChange={(e) =>
                        setEditingQuestion((p) => p && { ...p, rubric: e.target.value })
                      }
                      className="w-full text-xs p-2 rounded-lg bg-elevated border border-border-subtle text-fg"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setEditingQuestion(null)}
                  className="px-3 py-1.5 rounded-lg border border-border-subtle text-xs text-fg-secondary"
                >
                  Huỷ
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateMutation.mutate({
                      id: editingQuestion.id,
                      question: editingQuestion.question,
                      options: editingQuestion.type === "mcq" ? editingQuestion.options : null,
                      answerIndex: editingQuestion.type === "mcq" ? editingQuestion.answerIndex : null,
                      modelAnswer: editingQuestion.type === "short" ? editingQuestion.modelAnswer : null,
                      rubric: editingQuestion.type === "short" ? editingQuestion.rubric : null,
                      reviewedBloom: editingQuestion.reviewedBloom,
                      difficulty: editingQuestion.difficulty,
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm"
                >
                  Lưu thay đổi (Đánh dấu Đã sửa)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
