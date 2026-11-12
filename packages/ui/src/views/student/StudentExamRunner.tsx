"use client";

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
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    if (examQ.data && timeLeftSec === null) {
      setTimeLeftSec(examQ.data.durationMinutes * 60);
    }
  }, [examQ.data, timeLeftSec]);

  async function handleSubmit() {
    if (submitMut.isPending || result) return;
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
        void handleSubmit();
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
          {exam.questions.map((q, idx) => {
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

  return (
    <div className="max-w-3xl mx-auto space-y-6 p-4 sm:p-6">
      <div className="sticky top-0 z-10 rounded-2xl border border-border-subtle bg-surface/95 backdrop-blur px-5 py-3.5 flex items-center justify-between gap-4 shadow-sm">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-fg truncate">
            {exam.title}
          </h2>
          <p className="text-xs text-fg-muted">
            {exam.questions.length} {en ? "questions" : "câu hỏi"}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`font-mono text-sm font-bold px-3 py-1.5 rounded-xl ${
              (timeLeftSec ?? 999) < 60
                ? "bg-red-500/15 text-red-600"
                : "bg-elevated text-fg"
            }`}
          >
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded-xl border border-border-subtle text-xs font-semibold text-fg-muted hover:text-fg"
          >
            {en ? "Exit" : "Thoát"}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {exam.questions.map((q, idx) => (
          <div
            key={q.id}
            className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-3"
          >
            <p className="text-sm font-semibold text-fg">
              <span className="text-fg-accent mr-1.5">
                {en ? `Q${idx + 1}.` : `Câu ${idx + 1}.`}
              </span>
              {q.question}
            </p>
            {q.type === "mcq" && Array.isArray(q.options) ? (
              <div className="space-y-2">
                {q.options.map((opt, oIdx) => {
                  const chosen = answers[q.id] === oIdx;
                  return (
                    <label
                      key={oIdx}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                        chosen
                          ? "border-emerald-500 bg-emerald-500/10 text-fg font-medium"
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
                        className="accent-emerald-600"
                      />
                      <span>
                        <strong className="mr-1.5">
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
                rows={4}
                value={String(answers[q.id] ?? "")}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder={
                  en
                    ? "Write your answer here..."
                    : "Nhập câu trả lời tự luận của bạn..."
                }
                className="w-full text-sm p-3 rounded-xl bg-elevated border border-border-subtle text-fg resize-y"
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end gap-3 pt-2 pb-10">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitMut.isPending}
          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
        >
          {submitMut.isPending
            ? en
              ? "Grading with AI..."
              : "Đang nộp & chấm điểm..."
            : en
              ? "Submit Exam"
              : "Nộp bài kiểm tra"}
        </button>
      </div>
    </div>
  );
}
