"use client";

import {
  HARD_CASE_REASON_LABELS_EN,
  HARD_CASE_REASON_LABELS_VI,
  type HardCaseReason,
  QUESTION_CATEGORY_LABELS_EN,
  QUESTION_CATEGORY_LABELS_VI,
  type QuestionCategory,
  SCORE_BAND_LABELS_EN,
  SCORE_BAND_LABELS_VI,
  type ScoreBand,
} from "@notebooklm/core/rubric-grading";
import type { AppRouter } from "@notebooklm/server";
import type { inferRouterOutputs } from "@trpc/server";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast } from "../../components/notebook/Toast";

type Props = {
  examId: string;
  notebookId: string;
  onSubmitted: () => void;
  onCancel: () => void;
};

type SubmitResult = inferRouterOutputs<AppRouter>["questionBank"]["submitExam"];

export function StudentExamRunner({
  examId,
  notebookId,
  onSubmitted,
  onCancel,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();

  const examQ = trpc.questionBank.examById.useQuery({ id: examId });
  const submitMut = trpc.questionBank.submitExam.useMutation();

  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState<"single" | "all">("single");
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (examQ.data && timeLeftSec === null) {
      setTimeLeftSec(examQ.data.durationMinutes * 60);
    }
  }, [examQ.data, timeLeftSec]);

  async function handleSubmit(skipConfirm = false) {
    if (submitMut.isPending || result || !examQ.data) return;
    const questions = examQ.data.questions;
    const answeredCount = questions.filter(
      (q) => answers[q.id] !== undefined && answers[q.id] !== "",
    ).length;
    const unanswered = questions.length - answeredCount;

    if (!skipConfirm && unanswered > 0) {
      const ok = confirm(
        en
          ? `You have ${unanswered} unanswered question(s). Are you sure you want to submit?`
          : `Bạn còn ${unanswered} câu chưa trả lời. Bạn có chắc chắn muốn nộp bài?`,
      );
      if (!ok) return;
    }

    try {
      const res = await submitMut.mutateAsync({ examId, answers });
      setResult(res);
      utils.questionBank.listAttempts.invalidate({ notebookId });
      utils.classroom.studentDashboardSummary.invalidate();
      onSubmitted();
      showToast(
        en
          ? `Submitted! Score: ${res.score}/${res.maxScore} (${res.percent}%)`
          : `Đã nộp bài! Điểm: ${res.score}/${res.maxScore} (${res.percent}%)`,
      );
    } catch (e) {
      showToast((e as Error).message);
    }
  }

  useEffect(() => {
    if (timeLeftSec === null || result) return;
    if (timeLeftSec <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmit(true);
      }
      return;
    }
    const t = setInterval(() => {
      setTimeLeftSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeftSec, result]);

  if (examQ.isPending) {
    return (
      <div className="p-8 text-center text-sm text-fg-muted">
        {en ? "Loading exam questions..." : "Đang tải đề thi..."}
      </div>
    );
  }

  if (examQ.isError || !examQ.data) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-red-500">
          {examQ.error?.message ||
            (en ? "Exam unavailable" : "Không thể mở đề thi")}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold"
        >
          {en ? "Back" : "Quay lại"}
        </button>
      </div>
    );
  }

  const exam = examQ.data;
  const questions = exam.questions;
  const totalQuestions = questions.length;
  const answeredCount = questions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== "",
  ).length;
  const currentQ = questions[currentIndex] ?? questions[0];

  const mins = Math.floor((timeLeftSec ?? 0) / 60);
  const secs = (timeLeftSec ?? 0) % 60;

  if (result) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 p-4 sm:p-6">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            {en ? "Exam Graded" : "Kết quả bài làm"}
          </p>
          <p className="text-4xl font-bold text-fg">
            {result.score}/{result.maxScore}{" "}
            <span className="text-xl text-emerald-600 dark:text-emerald-400">
              ({result.percent}%)
            </span>
          </p>
          {!result.showAnswersAfterSubmit && (
            <p className="text-xs text-fg-muted">
              {en
                ? "Your teacher disabled detailed answer reveal after submission."
                : "Giáo viên đã ẩn đáp án chi tiết cho đề thi này."}
            </p>
          )}
        </div>

        <div className="space-y-3">
          {questions.map((q, idx) => {
            const item = result.gradingDetails.find(
              (b) => b.questionId === q.id,
            );
            const score = typeof item?.score === "number" ? item.score : null;
            const maxScore =
              typeof item?.maxScore === "number" ? item.maxScore : null;
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-fg">
                    {en ? `Question ${idx + 1}: ` : `Câu ${idx + 1}: `}
                    {q.question}
                  </p>
                  {score !== null && maxScore !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                        score >= maxScore
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {score}/{maxScore}
                    </span>
                  )}
                </div>
                {(() => {
                  const category =
                    typeof item?.questionCategory === "string"
                      ? (item.questionCategory as QuestionCategory)
                      : null;
                  const band =
                    typeof item?.scoreBand === "string"
                      ? (item.scoreBand as ScoreBand)
                      : null;
                  const needsReview = item?.needsTeacherReview === true;
                  const reasons = Array.isArray(item?.hardCaseReasons)
                    ? (item.hardCaseReasons as HardCaseReason[])
                    : [];
                  const matched = Array.isArray(item?.matchedCriteria)
                    ? item.matchedCriteria.filter(
                        (s): s is string => typeof s === "string" && s.length > 0,
                      )
                    : [];
                  const missing = Array.isArray(item?.missingCriteria)
                    ? item.missingCriteria.filter(
                        (s): s is string => typeof s === "string" && s.length > 0,
                      )
                    : [];
                  const bandClass =
                    band === "high"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : band === "medium"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300";
                  if (
                    !category &&
                    !band &&
                    !needsReview &&
                    matched.length === 0 &&
                    missing.length === 0
                  ) {
                    return null;
                  }
                  return (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {category && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300">
                            {en
                              ? (QUESTION_CATEGORY_LABELS_EN[category] ??
                                category)
                              : (QUESTION_CATEGORY_LABELS_VI[category] ??
                                category)}
                          </span>
                        )}
                        {band && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${bandClass}`}
                          >
                            {en
                              ? `Band: ${SCORE_BAND_LABELS_EN[band] ?? band}`
                              : `Mức: ${SCORE_BAND_LABELS_VI[band] ?? band}`}
                          </span>
                        )}
                        {needsReview && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30"
                            title={reasons
                              .map((r) =>
                                en
                                  ? (HARD_CASE_REASON_LABELS_EN[r] ?? r)
                                  : (HARD_CASE_REASON_LABELS_VI[r] ?? r),
                              )
                              .join(" • ")}
                          >
                            {en
                              ? "Hard case • Teacher review"
                              : "Case khó • Cần GV rà soát"}
                          </span>
                        )}
                      </div>
                      {result.showAnswersAfterSubmit &&
                        (matched.length > 0 || missing.length > 0) && (
                          <div className="text-[11px] space-y-1 px-1">
                            {matched.length > 0 && (
                              <p className="text-emerald-700 dark:text-emerald-300">
                                <b>{en ? "Met:" : "Đạt:"}</b>{" "}
                                {matched.join("; ")}
                              </p>
                            )}
                            {missing.length > 0 && (
                              <p className="text-rose-700 dark:text-rose-300">
                                <b>{en ? "Missing:" : "Thiếu:"}</b>{" "}
                                {missing.join("; ")}
                              </p>
                            )}
                          </div>
                        )}
                    </div>
                  );
                })()}
                {typeof item?.feedback === "string" && item.feedback && (
                  <p className="text-xs text-fg-secondary bg-elevated rounded-xl p-3">
                    {item.feedback}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold"
          >
            {en ? "Back to Exams List" : "Quay lại danh sách bài kiểm tra"}
          </button>
        </div>
      </div>
    );
  }

  function renderQuestionCard(q: (typeof questions)[0], idx: number) {
    return (
      <div
        key={q.id}
        className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
              {en
                ? `Question ${idx + 1} of ${totalQuestions}`
                : `Câu ${idx + 1} / ${totalQuestions}`}
            </span>
            <span className="text-[11px] uppercase tracking-wider text-fg-muted font-semibold">
              {q.type === "mcq"
                ? en
                  ? "Multiple Choice"
                  : "Trắc nghiệm"
                : en
                  ? "Short Answer"
                  : "Tự luận"}
            </span>
          </div>
          {answers[q.id] !== undefined && answers[q.id] !== "" && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="material-symbols-outlined text-[14px]">
                check_circle
              </span>
              {en ? "Answered" : "Đã chọn"}
            </span>
          )}
        </div>

        <p className="text-sm sm:text-base font-semibold text-fg leading-relaxed">
          {q.question}
        </p>

        {q.type === "mcq" && Array.isArray(q.options) ? (
          <div className="space-y-2.5 pt-1">
            {q.options.map((opt, oIdx) => {
              const chosen = answers[q.id] === oIdx;
              return (
                <label
                  key={oIdx}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all ${
                    chosen
                      ? "border-emerald-500 bg-emerald-500/10 text-fg font-medium shadow-sm"
                      : "border-border-subtle bg-elevated/60 hover:bg-elevated text-fg-secondary"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${q.id}`}
                    checked={chosen}
                    onChange={() =>
                      setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                    }
                    className="mt-0.5 accent-emerald-600"
                  />
                  <span className="flex-1">
                    <strong className="mr-2 text-fg">
                      {["A", "B", "C", "D"][oIdx] ?? oIdx + 1}.
                    </strong>
                    {opt}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <textarea
            rows={5}
            value={String(answers[q.id] ?? "")}
            onChange={(e) =>
              setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
            }
            placeholder={
              en
                ? "Write your answer here..."
                : "Nhập câu trả lời tự luận của bạn..."
            }
            className="w-full text-sm p-3.5 rounded-xl bg-elevated border border-border-subtle text-fg resize-y"
          />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5 p-4 sm:p-6">
      {/* Header Sticky */}
      <div className="sticky top-0 z-20 rounded-2xl border border-border-subtle bg-surface/95 backdrop-blur px-5 py-3.5 flex items-center justify-between gap-4 shadow-md">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-fg truncate">
            {exam.title}
          </h2>
          <div className="flex items-center gap-2 text-xs text-fg-muted mt-0.5">
            <span>
              {totalQuestions} {en ? "question(s)" : "câu hỏi"}
            </span>
            <span>•</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              {en
                ? `Answered: ${answeredCount}/${totalQuestions}`
                : `Đã làm: ${answeredCount}/${totalQuestions} câu`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={`font-mono text-sm sm:text-base font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 ${
              (timeLeftSec ?? 999) < 60
                ? "bg-red-500/15 text-red-600 animate-pulse"
                : "bg-elevated text-fg border border-border-subtle"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">timer</span>
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </span>

          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-xl border border-border-subtle text-xs font-semibold text-fg-muted hover:text-fg hover:bg-elevated transition-colors"
          >
            {en ? "Exit" : "Thoát"}
          </button>
        </div>
      </div>

      {/* Question Palette / Navigation Grid */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {en ? "Question Navigator" : "Danh sách câu hỏi"}
          </span>
          {totalQuestions > 1 && (
            <div className="flex items-center gap-1 bg-elevated p-0.5 rounded-lg border border-border-subtle text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode("single")}
                className={`px-2 py-1 rounded font-medium transition-colors ${
                  viewMode === "single"
                    ? "bg-emerald-600 text-white font-semibold shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {en ? "One by one" : "Từng câu"}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("all")}
                className={`px-2 py-1 rounded font-medium transition-colors ${
                  viewMode === "all"
                    ? "bg-emerald-600 text-white font-semibold shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {en ? "All questions" : "Tất cả câu"}
              </button>
            </div>
          )}
        </div>

        {/* Buttons 1, 2, 3... */}
        <div className="flex flex-wrap gap-2">
          {questions.map((q, i) => {
            const hasAnswer =
              answers[q.id] !== undefined && answers[q.id] !== "";
            const isCurrent = viewMode === "single" && i === currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setCurrentIndex(i);
                  if (viewMode === "all") {
                    const el = document.getElementById(`question-card-${i}`);
                    el?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }}
                className={`w-9 h-9 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${
                  isCurrent
                    ? "ring-2 ring-emerald-500 bg-emerald-600 text-white shadow-sm"
                    : hasAnswer
                      ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/40"
                      : "bg-elevated hover:bg-accent-soft text-fg-secondary border border-border-subtle"
                }`}
                title={en ? `Question ${i + 1}` : `Câu ${i + 1}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Question Display */}
      {viewMode === "single" ? (
        <div className="space-y-4">
          {renderQuestionCard(currentQ, currentIndex)}

          {/* Previous / Next Buttons */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              className="px-4 py-2.5 rounded-xl border border-border-subtle bg-surface hover:bg-elevated disabled:opacity-40 text-xs font-semibold text-fg flex items-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">
                arrow_back
              </span>
              {en ? "Previous Question" : "Câu trước"}
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIndex((prev) =>
                    Math.min(totalQuestions - 1, prev + 1),
                  )
                }
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                {en ? "Next Question" : "Câu tiếp theo"}
                <span className="material-symbols-outlined text-[16px]">
                  arrow_forward
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                disabled={submitMut.isPending}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">
                  check_circle
                </span>
                {submitMut.isPending
                  ? en
                    ? "Submitting..."
                    : "Đang nộp..."
                  : en
                    ? "Submit Exam"
                    : "Nộp bài kiểm tra"}
              </button>
            )}
          </div>
        </div>
      ) : (
        /* All Questions mode */
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <div key={q.id} id={`question-card-${idx}`}>
              {renderQuestionCard(q, idx)}
            </div>
          ))}
          <div className="flex justify-end pt-4 pb-10">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={submitMut.isPending}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {submitMut.isPending
                ? en
                  ? "Submitting..."
                  : "Đang nộp..."
                : en
                  ? "Submit Exam"
                  : "Nộp bài kiểm tra"}
            </button>
          </div>
        </div>
      )}

      {/* Floating Submit when in single mode and not at last question */}
      {viewMode === "single" && currentIndex < totalQuestions - 1 && (
        <div className="flex justify-end pt-2 pb-8 border-t border-border-subtle/50">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={submitMut.isPending}
            className="text-xs text-fg-muted hover:text-emerald-600 font-semibold underline flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[15px]">send</span>
            {en ? "Submit exam now" : "Nộp bài thi ngay"}
          </button>
        </div>
      )}
    </div>
  );
}
