"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocale } from "../../contexts";
import { MindMapRenderer } from "./MindMapRenderer";
import { VideoLecturePlayer } from "./VideoLecturePlayer";

type StudioOutput = {
  id: string;
  notebookId: string;
  kind: string;
  title: string;
  content?: unknown;
  assetUrl: string | null;
  status: string;
  createdAt: Date | string;
};

type Props = {
  output: StudioOutput;
  onNodeClick?: (nodeText: string) => void;
  onSaveSlideDeck?: (content: SlideDeckContent) => void;
  isSavingSlideDeck?: boolean;
  readOnly?: boolean;
};

type Slide = {
  id: string;
  title: string;
  bullets: string[];
  notes: string;
  layout: "title" | "content" | "two-column" | "summary";
};
type SlideDeckContent = {
  title: string;
  objectives: string[];
  slides: Slide[];
};

function SlideDeckReadOnlyViewer({
  deck,
  en,
}: {
  deck: SlideDeckContent;
  en: boolean;
}) {
  return (
    <div className="p-4 space-y-4">
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/30 dark:bg-indigo-500/10 p-4">
        <h3 className="text-base font-bold text-fg">{deck.title}</h3>
        {deck.objectives?.length ? (
          <ul className="mt-2 list-disc list-inside text-xs text-fg-secondary space-y-1">
            {deck.objectives.map((obj, idx) => (
              <li key={idx}>{obj}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="space-y-3">
        {deck.slides.map((slide, index) => (
          <div
            key={slide.id || index}
            className="rounded-xl border border-border-subtle bg-elevated p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-fg-accent">
                {en ? `Slide ${index + 1}` : `Slide ${index + 1}`} ·{" "}
                {slide.layout}
              </span>
            </div>
            <h4 className="text-sm font-semibold text-fg">{slide.title}</h4>
            {slide.bullets?.length ? (
              <ul className="list-disc list-inside text-xs text-fg-secondary space-y-1">
                {slide.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            ) : null}
            {slide.notes ? (
              <p className="text-[11px] text-fg-muted border-t border-border-subtle pt-2 mt-2 italic">
                {en ? "Speaker notes: " : "Ghi chú bài giảng: "}
                {slide.notes}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function SlideDeckEditor({
  initial,
  en,
  onSave,
  saving,
}: {
  initial: SlideDeckContent;
  en: boolean;
  onSave?: (content: SlideDeckContent) => void;
  saving?: boolean;
}) {
  const [deck, setDeck] = useState<SlideDeckContent>(() => ({
    ...initial,
    objectives: [...(initial.objectives ?? [])],
    slides: (initial.slides ?? []).map((slide) => ({
      ...slide,
      bullets: [...slide.bullets],
    })),
  }));
  const update = (index: number, patch: Partial<Slide>) =>
    setDeck((current) => ({
      ...current,
      slides: current.slides.map((slide, i) =>
        i === index ? { ...slide, ...patch } : slide,
      ),
    }));
  const move = (index: number, direction: -1 | 1) =>
    setDeck((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.slides.length) return current;
      const slides = [...current.slides];
      [slides[index], slides[target]] = [slides[target], slides[index]];
      return { ...current, slides };
    });
  return (
    <div className="p-4 space-y-4">
      <label className="block rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
        {en ? "Deck title" : "Tiêu đề bộ slide"}
        <input
          value={deck.title}
          onChange={(event) => setDeck({ ...deck, title: event.target.value })}
          className="mt-2 w-full rounded-lg border border-indigo-200 bg-canvas px-3 py-2 text-sm font-semibold normal-case text-fg outline-none focus:border-indigo-500"
        />
      </label>
      {deck.slides.map((slide, index) => (
        <div
          key={slide.id}
          className="rounded-xl border border-border-subtle p-3 space-y-2"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-indigo-600">
              {en ? "Slide" : "Slide"} {index + 1}
            </span>
            <div className="ml-auto flex gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                className="rounded p-1 hover:bg-elevated disabled:opacity-30"
                aria-label={en ? "Move up" : "Chuyển lên"}
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === deck.slides.length - 1}
                className="rounded p-1 hover:bg-elevated disabled:opacity-30"
                aria-label={en ? "Move down" : "Chuyển xuống"}
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeck({
                    ...deck,
                    slides: deck.slides.filter((_, i) => i !== index),
                  })
                }
                disabled={deck.slides.length <= 3}
                className="rounded p-1 text-red-600 hover:bg-red-500/10 disabled:opacity-30"
                aria-label={en ? "Remove slide" : "Xoá slide"}
              >
                ×
              </button>
            </div>
          </div>
          <input
            value={slide.title}
            onChange={(event) => update(index, { title: event.target.value })}
            className="w-full rounded-lg border border-border-subtle bg-canvas px-2 py-1.5 text-sm font-semibold outline-none focus:border-indigo-500"
          />
          {slide.bullets.map((bullet, bulletIndex) => (
            <input
              key={`${slide.id}-${bulletIndex}`}
              value={bullet}
              onChange={(event) =>
                update(index, {
                  bullets: slide.bullets.map((value, i) =>
                    i === bulletIndex ? event.target.value : value,
                  ),
                })
              }
              className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-xs outline-none focus:border-indigo-500"
            />
          ))}
          <textarea
            value={slide.notes}
            onChange={(event) => update(index, { notes: event.target.value })}
            rows={2}
            placeholder={en ? "Speaker notes" : "Ghi chú giảng viên"}
            className="w-full resize-none rounded border border-border-subtle bg-canvas px-2 py-1 text-xs outline-none focus:border-indigo-500"
          />
        </div>
      ))}
      <div className="flex justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            setDeck({
              ...deck,
              slides: [
                ...deck.slides,
                {
                  id: crypto.randomUUID(),
                  title: en ? "New slide" : "Slide mới",
                  bullets: [en ? "Key point" : "Ý chính"],
                  notes: "",
                  layout: "content",
                },
              ],
            })
          }
          disabled={deck.slides.length >= 14}
          className="rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold hover:bg-elevated disabled:opacity-50"
        >
          + {en ? "Add slide" : "Thêm slide"}
        </button>
        <button
          type="button"
          onClick={() => onSave?.(deck)}
          disabled={saving || !onSave}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving
            ? en
              ? "Saving…"
              : "Đang lưu…"
            : en
              ? "Save & export"
              : "Lưu & xuất PowerPoint"}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Text content renderer */
/* ------------------------------------------------------------------ */
function TextContent({ text }: { text: string }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-pre:bg-accent-soft dark:prose-pre:bg-elevated prose-pre:rounded-lg">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Flashcards renderer — single card, flip, arrow keys */
/* ------------------------------------------------------------------ */
function FlashcardsContent({
  cards,
}: {
  cards: { front: string; back: string }[];
}) {
  const { locale } = useLocale();
  const en = locale === "en";
  const [current, setCurrent] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const card = cards[current];
  const total = cards.length;

  function goNext() {
    if (current < total - 1) {
      setCurrent((i) => i + 1);
      setIsFlipped(false);
    }
  }
  function goPrev() {
    if (current > 0) {
      setCurrent((i) => i - 1);
      setIsFlipped(false);
    }
  }
  function flip() {
    setIsFlipped((f) => !f);
  }

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        flip();
      }
    }
    const el = containerRef.current;
    if (el) {
      el.addEventListener("keydown", onKey);
      el.focus();
    }
    return () => {
      if (el) el.removeEventListener("keydown", onKey);
    };
  });

  if (!card) return null;

  return (
    <div
      ref={containerRef}
      className="flex flex-col items-center outline-none select-none"
    >
      {/* Progress bar */}
      <div className="w-full flex items-center gap-3 mb-5">
        <span className="text-xs font-mono text-fg-muted shrink-0">
          {current + 1}/{total}
        </span>
        <div className="flex-1 h-1.5 bg-border-subtle rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-300"
            style={{ width: `${((current + 1) / total) * 100}%` }}
          />
        </div>
      </div>

      {/* Card with flip */}
      <button
        type="button"
        className="w-full perspective-[800px] cursor-pointer text-center"
        onClick={flip}
      >
        <div
          className={`relative w-full min-h-[260px] transition-transform duration-500 transform-style-3d ${
            isFlipped ? "[transform:rotateY(180deg)]" : ""
          }`}
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Front face */}
          <div
            className="absolute inset-0 rounded-2xl border-2 border-fg-accent/30 bg-accent-soft p-8 flex flex-col justify-center items-center text-center shadow-lg"
            style={{ backfaceVisibility: "hidden" }}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-accent mb-4">
              {en ? "Question" : "Câu hỏi"}
            </span>
            <p className="text-lg font-medium text-fg leading-relaxed">
              {card.front}
            </p>
            <span className="mt-6 text-xs text-fg-muted flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">
                touch_app
              </span>
              {en ? "Tap to reveal answer" : "Chạm để xem đáp án"}
            </span>
          </div>

          {/* Back face */}
          <div
            className="absolute inset-0 rounded-2xl border-2 border-emerald-200 dark:border-success/30 bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-emerald-900/20 dark:via-surface-dark dark:to-teal-900/20 p-8 flex flex-col justify-center items-center text-center shadow-lg [transform:rotateY(180deg)]"
            style={{ backfaceVisibility: "hidden" }}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-success dark:text-emerald-500 mb-4">
              {en ? "Answer" : "Đáp án"}
            </span>
            <p className="text-base text-fg leading-relaxed">{card.back}</p>
            <span className="mt-6 text-xs text-fg-muted flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">
                touch_app
              </span>
              {en ? "Tap to see question" : "Chạm để xem câu hỏi"}
            </span>
          </div>
        </div>
      </button>

      {/* Navigation arrows */}
      <div className="flex items-center gap-4 mt-6">
        <button
          type="button"
          aria-label={en ? "Previous card" : "Thẻ trước"}
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          disabled={current === 0}
          className="w-10 h-10 rounded-full bg-elevated border border-border-subtle flex items-center justify-center transition-colors hover:bg-border-subtle dark:hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-fg-secondary">
            arrow_back
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            flip();
          }}
          className="px-4 py-2 rounded-full bg-indigo-100 dark:bg-accent-soft0/20 text-fg-accent text-xs font-medium hover:bg-indigo-200 dark:hover:bg-accent-soft0/30 transition-colors"
        >
          {en ? "Flip card" : "Lật thẻ"}
        </button>

        <button
          type="button"
          aria-label={en ? "Next card" : "Thẻ tiếp theo"}
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
          disabled={current === total - 1}
          className="w-10 h-10 rounded-full bg-elevated border border-border-subtle flex items-center justify-center transition-colors hover:bg-border-subtle dark:hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-fg-secondary">
            arrow_forward
          </span>
        </button>
      </div>

      {/* Keyboard hint */}
      <p className="mt-3 text-[10px] text-fg-muted">
        {en
          ? "Use ← → arrow keys to navigate, Space to flip"
          : "Dùng phím ← → để chuyển thẻ, Space để lật"}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quiz renderer — single-question-at-a-time with results & AI summary */
/* ------------------------------------------------------------------ */
function QuizContent({
  questions,
}: {
  questions: { question: string; options: string[]; answer: number }[];
}) {
  const { locale } = useLocale();
  const en = locale === "en";
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const total = questions.length;
  const q = questions[current];
  const selectedOption = answers[current];
  const hasAnswered = selectedOption !== undefined;
  const allAnswered = Object.keys(answers).length === total;
  const correct = Object.entries(answers).filter(
    ([qIdx, oIdx]) => questions[Number(qIdx)]?.answer === oIdx,
  ).length;

  function goNext() {
    if (current < total - 1) setCurrent((i) => i + 1);
  }
  function goPrev() {
    if (current > 0) setCurrent((i) => i - 1);
  }

  function selectAnswer(oIdx: number) {
    if (hasAnswered) return;
    setAnswers((prev) => ({ ...prev, [current]: oIdx }));
    // Auto-advance after a short delay
    setTimeout(() => {
      setCurrent((cur) => {
        if (cur < total - 1) return cur + 1;
        // Last question answered — show results
        setShowResults(true);
        return cur;
      });
    }, 800);
  }

  function retake() {
    setAnswers({});
    setCurrent(0);
    setShowResults(false);
    setSummary(null);
    setLoadingSummary(false);
  }

  async function generateSummary() {
    setLoadingSummary(true);
    try {
      const res = await fetch("/api/studio/quiz-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions, answers }),
      });
      if (!res.ok) throw new Error("Failed to generate summary");
      const data = await res.json();
      setSummary(
        data.summary ??
          data.text ??
          (en ? "No summary returned." : "Không có bản tóm tắt."),
      );
    } catch {
      setSummary(
        en
          ? "Failed to generate summary. Please try again."
          : "Không thể tạo bản tóm tắt. Vui lòng thử lại.",
      );
    } finally {
      setLoadingSummary(false);
    }
  }

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (showResults) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      }
      // Select option with number keys
      if (["1", "2", "3", "4"].includes(e.key) && !hasAnswered) {
        e.preventDefault();
        selectAnswer(Number(e.key) - 1);
      }
    }
    const el = containerRef.current;
    if (el) {
      el.addEventListener("keydown", onKey);
      el.focus();
    }
    return () => {
      if (el) el.removeEventListener("keydown", onKey);
    };
  });

  if (!q && !showResults) return null;

  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const scoreColor =
    pct >= 70
      ? "text-emerald-500"
      : pct >= 50
        ? "text-amber-500"
        : "text-red-500";
  const scoreBg =
    pct >= 70
      ? "from-emerald-500/20 to-emerald-600/5"
      : pct >= 50
        ? "from-amber-500/20 to-amber-600/5"
        : "from-red-500/20 to-red-600/5";
  const scoreBorder =
    pct >= 70
      ? "border-emerald-300 dark:border-success/30"
      : pct >= 50
        ? "border-warning/30"
        : "border-red-300 dark:border-danger/30";
  const encouragement =
    pct === 100
      ? en
        ? "Perfect score! Outstanding work!"
        : "Điểm tuyệt đối! Xuất sắc!"
      : pct >= 90
        ? en
          ? "Excellent! You really know this material!"
          : "Rất tốt! Bạn nắm vững kiến thức này!"
        : pct >= 70
          ? en
            ? "Great job! You have a solid understanding."
            : "Làm tốt lắm! Bạn đã hiểu chắc nội dung."
          : pct >= 50
            ? en
              ? "Good effort! Review the topics you missed."
              : "Cố gắng tốt! Hãy ôn lại các phần chưa chính xác."
            : en
              ? "Keep studying! You'll get there with practice."
              : "Hãy tiếp tục ôn tập để nắm vững hơn nhé.";

  /* ---- Results mode ---- */
  if (showResults) {
    return (
      <div
        ref={containerRef}
        className="flex flex-col outline-none select-none space-y-5"
      >
        {/* Score card */}
        <div
          className={`rounded-2xl border ${scoreBorder} bg-gradient-to-br ${scoreBg} p-6 text-center`}
        >
          <div className="flex items-center justify-center gap-1">
            <span className={`text-5xl font-extrabold ${scoreColor}`}>
              {correct}
            </span>
            <span className="text-2xl font-medium text-fg-muted">/{total}</span>
          </div>
          <p className={`text-lg font-semibold mt-1 ${scoreColor}`}>{pct}%</p>
          <p className="text-sm text-fg-muted mt-2">{encouragement}</p>
        </div>

        {/* Question review list */}
        <div className="rounded-xl border border-border-subtle bg-elevated overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border-subtle">
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
              {en ? "Question Review" : "Xem lại câu trả lời"}
            </p>
          </div>
          <div className="divide-y divide-border-light dark:divide-border-dark">
            {questions.map((question, qIdx) => {
              const userAnswer = answers[qIdx];
              const isCorrect = userAnswer === question.answer;
              const questionPreview =
                question.question.length > 60
                  ? `${question.question.slice(0, 60)}...`
                  : question.question;
              return (
                <div
                  key={`${qIdx}-${question.question.slice(0, 12)}`}
                  className="flex items-start gap-3 px-4 py-2.5"
                >
                  <span
                    className={`material-symbols-outlined text-base mt-0.5 shrink-0 ${isCorrect ? "text-emerald-500" : "text-red-500"}`}
                  >
                    {isCorrect ? "check_circle" : "cancel"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-fg-secondary leading-snug">
                      <span className="font-semibold text-fg-muted mr-1">
                        {qIdx + 1}.
                      </span>
                      {questionPreview}
                    </p>
                    {!isCorrect && userAnswer !== undefined && (
                      <p className="text-[11px] text-fg-muted mt-0.5">
                        {en ? "Your answer: " : "Bạn chọn: "}
                        <span className="text-red-500">
                          {question.options[userAnswer]}
                        </span>{" "}
                        &middot; {en ? "Correct: " : "Đáp án đúng: "}
                        <span className="text-emerald-500">
                          {question.options[question.answer]}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Summary section */}
        <div className="rounded-xl border border-border-subtle bg-elevated p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-500 text-lg">
              auto_awesome
            </span>
            <p className="text-sm font-semibold text-fg-secondary">
              {en ? "AI Study Summary" : "Tổng kết ôn tập AI"}
            </p>
          </div>

          {!summary && !loadingSummary && (
            <button
              type="button"
              onClick={generateSummary}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-medium hover:from-amber-600 hover:to-orange-600 transition-all shadow-sm"
            >
              {en ? "Generate Study Summary" : "Tạo tổng kết ôn tập"}
            </button>
          )}

          {loadingSummary && (
            <div className="flex items-center justify-center gap-2 py-4">
              <span className="material-symbols-outlined text-amber-500 text-xl animate-spin">
                progress_activity
              </span>
              <span className="text-sm text-fg-muted">
                {en ? "Generating summary..." : "Đang tạo bản tổng kết..."}
              </span>
            </div>
          )}

          {summary && (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {summary}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {/* Retake button */}
        <button
          type="button"
          onClick={retake}
          className="w-full py-3 rounded-xl border-2 border-amber-400 dark:border-warning/40 text-warning dark:text-amber-400 text-sm font-semibold hover:bg-amber-50 dark:hover:bg-warning/10 transition-colors flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-lg">replay</span>
          {en ? "Retake Quiz" : "Làm lại đề kiểm tra"}
        </button>
      </div>
    );
  }

  /* ---- Answering mode ---- */
  return (
    <div ref={containerRef} className="flex flex-col outline-none select-none">
      {/* Progress bar */}
      <div className="flex items-center gap-3 mb-5">
        <span className="text-xs font-mono text-fg-muted shrink-0">
          {current + 1}/{total}
        </span>
        <div className="flex-1 h-1.5 bg-border-subtle rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-300"
            style={{ width: `${((current + 1) / total) * 100}%` }}
          />
        </div>
        <span className="text-[10px] text-fg-muted">
          {en
            ? `${Object.keys(answers).length} answered`
            : `Đã trả lời ${Object.keys(answers).length}`}
        </span>
      </div>

      {/* Question card */}
      <div className="rounded-2xl border-2 border-amber-200 dark:border-amber-500/30 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-amber-900/20 dark:via-surface-dark dark:to-orange-900/20 p-6 mb-5 shadow-lg">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-500 text-white text-xs font-bold mb-3">
          {current + 1}
        </span>
        <p className="text-lg font-medium text-fg leading-relaxed">
          {q.question}
        </p>
      </div>

      {/* Options */}
      <div className="space-y-2.5 mb-5">
        {q.options.map((option, oIdx) => {
          const letter = String.fromCharCode(65 + oIdx);
          let optionStyle =
            "border-border-subtle bg-elevated hover:bg-accent-soft dark:hover:bg-gray-600 hover:border-amber-300 dark:hover:border-warning/40";
          let iconEl: React.ReactNode = null;
          let letterStyle = "border-border-subtle text-fg-muted bg-elevated";

          if (hasAnswered) {
            if (oIdx === q.answer) {
              optionStyle = "border-success/40 bg-success/10";
              letterStyle =
                "border-emerald-500 text-success bg-emerald-50 dark:bg-emerald-500/20";
              iconEl = (
                <span className="material-symbols-outlined text-base text-emerald-500">
                  check_circle
                </span>
              );
            } else if (oIdx === selectedOption && oIdx !== q.answer) {
              optionStyle =
                "border-red-400 dark:border-red-500/50 bg-danger/10";
              letterStyle =
                "border-red-500 text-danger bg-red-50 dark:bg-red-500/20";
              iconEl = (
                <span className="material-symbols-outlined text-base text-red-500">
                  cancel
                </span>
              );
            } else {
              optionStyle =
                "border-border-subtle bg-elevated/50 dark:bg-elevated/50 opacity-60";
            }
          }

          return (
            <button
              key={letter}
              type="button"
              onClick={() => selectAnswer(oIdx)}
              disabled={hasAnswered}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 text-left transition-all ${optionStyle} ${!hasAnswered ? "cursor-pointer" : "cursor-default"}`}
            >
              <span
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 text-sm font-bold transition-colors ${letterStyle}`}
              >
                {letter}
              </span>
              <span className="text-sm text-fg-secondary flex-1 leading-snug">
                {option}
              </span>
              {iconEl}
            </button>
          );
        })}
      </div>

      {/* Navigation arrows + finish/skip */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={en ? "Previous question" : "Câu trước"}
          onClick={goPrev}
          disabled={current === 0}
          className="w-10 h-10 rounded-full bg-elevated border border-border-subtle flex items-center justify-center transition-colors hover:bg-border-subtle dark:hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-fg-secondary">
            arrow_back
          </span>
        </button>

        {allAnswered ? (
          <button
            type="button"
            onClick={() => setShowResults(true)}
            className="px-5 py-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold hover:from-amber-600 hover:to-orange-600 transition-all shadow-sm"
          >
            {en ? "Finish Quiz" : "Hoàn thành bài kiểm tra"}
          </button>
        ) : Object.keys(answers).length > 0 ? (
          <button
            type="button"
            onClick={() => setShowResults(true)}
            className="px-4 py-2 rounded-full bg-elevated border border-border-subtle text-xs font-medium text-fg-muted hover:bg-border-subtle dark:hover:bg-gray-600 transition-colors"
          >
            {en ? "Skip to Results" : "Xem kết quả ngay"}
          </button>
        ) : null}

        <button
          type="button"
          aria-label={en ? "Next question" : "Câu tiếp theo"}
          onClick={goNext}
          disabled={current === total - 1}
          className="w-10 h-10 rounded-full bg-elevated border border-border-subtle flex items-center justify-center transition-colors hover:bg-border-subtle dark:hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-fg-secondary">
            arrow_forward
          </span>
        </button>
      </div>

      {/* Keyboard hint */}
      <p className="mt-3 text-[10px] text-fg-muted text-center">
        {en
          ? "Use ← → arrow keys to navigate, 1-4 to select an answer"
          : "Dùng phím ← → để chuyển câu, 1-4 để chọn đáp án"}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Audio Overview player */
/* ------------------------------------------------------------------ */
function formatAudioTime(secs: number) {
  if (!Number.isFinite(secs) || Number.isNaN(secs)) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type ScriptLine = { speaker: string; text: string };

function AudioOverviewPlayer({
  assetUrl,
  content,
}: {
  assetUrl: string;
  content: Record<string, unknown> | unknown[] | null;
}) {
  const { locale } = useLocale();
  const en = locale === "en";
  const audioRef = useRef<HTMLAudioElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [showScript, setShowScript] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-bind listeners when assetUrl changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const updateDuration = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const onTime = () => {
      setCurrentTime(audio.currentTime);
      updateDuration(); // duration can resolve late for concatenated MP3s
      if (audio.duration && Number.isFinite(audio.duration)) {
        setProgress(audio.currentTime / audio.duration);
      }
    };
    const onEnd = () => {
      setPlaying(false);
      setProgress(1);
    };
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("durationchange", updateDuration);
    audio.addEventListener("canplaythrough", updateDuration);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("durationchange", updateDuration);
      audio.removeEventListener("canplaythrough", updateDuration);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
    };
  }, [assetUrl]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) audio.pause();
    else audio.play();
    setPlaying(!playing);
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    const bar = barRef.current;
    if (!audio || !bar || !audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width),
    );
    audio.currentTime = ratio * audio.duration;
  }

  let script: ScriptLine[] = [];
  if (content && typeof content === "object" && "script" in content) {
    const raw = (content as Record<string, unknown>).script;
    if (Array.isArray(raw)) {
      script = raw as ScriptLine[];
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl bg-[image:var(--ds-accent-gradient)] p-5 shadow-lg">
        {/* biome-ignore lint/a11y/useMediaCaption: transcript is rendered immediately below */}
        <audio ref={audioRef} src={assetUrl} preload="auto" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <button
            type="button"
            aria-label={
              playing ? (en ? "Pause" : "Tạm dừng") : en ? "Play" : "Phát"
            }
            onClick={togglePlay}
            className="w-14 h-14 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-white text-3xl icon-filled">
              {playing ? "pause" : "play_arrow"}
            </span>
          </button>
          <div className="w-full">
            <div
              ref={barRef}
              role="slider"
              tabIndex={0}
              aria-label={en ? "Audio progress" : "Thanh tiến trình âm thanh"}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration || 100)}
              aria-valuenow={Math.round(currentTime)}
              onClick={seek}
              onKeyDown={(e) => {
                const audio = audioRef.current;
                if (!audio || !audio.duration) return;
                if (e.key === "ArrowRight")
                  audio.currentTime = Math.min(
                    audio.duration,
                    audio.currentTime + 5,
                  );
                if (e.key === "ArrowLeft")
                  audio.currentTime = Math.max(0, audio.currentTime - 5);
              }}
              className="group relative w-full h-1.5 bg-white/20 rounded-full cursor-pointer"
            >
              <div
                className="absolute inset-y-0 left-0 bg-white/80 rounded-full"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[10px] text-white/70 font-mono">
                {formatAudioTime(currentTime)}
              </span>
              <span className="text-[10px] text-white/70 font-mono">
                {formatAudioTime(duration)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {script.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowScript(!showScript)}
            className="flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg-secondary transition-colors mb-2"
          >
            <span
              className="material-symbols-outlined text-base transition-transform"
              style={{ transform: showScript ? "rotate(180deg)" : undefined }}
            >
              expand_more
            </span>
            {en ? "Audio Script" : "Kịch bản hội thoại"}
          </button>
          {showScript && (
            <div className="space-y-2">
              {script.map((line, i) => {
                const isAlex = line.speaker.toLowerCase().includes("alex");
                return (
                  <div key={`${i}-${line.speaker}`} className="flex gap-2">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                        isAlex
                          ? "bg-accent-soft text-fg-accent"
                          : "bg-accent-soft text-fg-accent"
                      }`}
                    >
                      {line.speaker.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-[10px] font-semibold ${
                          isAlex ? "text-fg-accent" : "text-fg-accent"
                        }`}
                      >
                        {line.speaker}
                      </p>
                      <p className="text-xs text-fg-secondary leading-relaxed">
                        {line.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {script.length === 0 &&
        content &&
        typeof content === "object" &&
        "text" in content && (
          <TextContent
            text={String((content as Record<string, unknown>).text)}
          />
        )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main inline view (replaces the old modal) */
/* ------------------------------------------------------------------ */
export function StudioOutputView({
  output,
  onNodeClick,
  onSaveSlideDeck,
  isSavingSlideDeck,
  readOnly,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const content = output.content as Record<string, unknown> | unknown[] | null;
  const kind = output.kind;

  if (output.status === "generating") {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <span className="material-symbols-outlined text-4xl text-fg-accent animate-spin">
          progress_activity
        </span>
        <p className="text-sm text-fg-muted">
          {en ? "Generating content..." : "Đang tạo nội dung..."}
        </p>
      </div>
    );
  }

  if (
    output.status === "error" ||
    (content && typeof content === "object" && "error" in content)
  ) {
    const rawError =
      content && typeof content === "object" && "error" in content
        ? String((content as Record<string, unknown>).error ?? "").trim()
        : "";
    const errorMsg =
      rawError ||
      (en
        ? "An error occurred while generating the learning material."
        : "Đã xảy ra lỗi trong quá trình tạo tài liệu học tập.");
    return (
      <div className="flex flex-col items-center justify-center py-12 px-6 text-center max-w-md mx-auto">
        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/10 text-red-500 flex items-center justify-center mb-3">
          <span className="material-symbols-outlined text-2xl">
            error_outline
          </span>
        </div>
        <h4 className="font-semibold text-fg text-sm mb-1">
          {en
            ? `Unable to generate ${output.title}`
            : `Không thể khởi tạo ${output.title}`}
        </h4>
        <div className="text-xs text-red-600 dark:text-red-400 w-full my-3 bg-red-50 dark:bg-red-950/30 p-3 rounded-lg border border-red-200 dark:border-red-900/50 font-mono text-left break-words">
          {errorMsg}
        </div>
        <p className="text-xs text-fg-muted">
          {en
            ? "Please check your AI model configuration in Settings or try again with different sources."
            : "Vui lòng kiểm tra lại cấu hình mô hình AI trong Cài đặt (Settings) hoặc thử lại với nguồn tài liệu khác."}
        </p>
      </div>
    );
  }

  if (!content) {
    return (
      <p className="text-sm text-fg-muted py-8 text-center">
        {en ? "No content available." : "Chưa có nội dung hiển thị."}
      </p>
    );
  }

  // Mind map (markmap-based) — render full height
  if (
    kind === "mind-map" &&
    typeof content === "object" &&
    "markdown" in content
  ) {
    return (
      <div className="h-full">
        <MindMapRenderer
          markdown={String((content as Record<string, unknown>).markdown)}
          onNodeClick={onNodeClick}
        />
      </div>
    );
  }

  // Mind map (legacy JSON format fallback)
  if (
    kind === "mind-map" &&
    typeof content === "object" &&
    "center" in content
  ) {
    const legacy = content as {
      center: string;
      branches: { label: string; children: string[] }[];
    };
    let md = `# ${legacy.center}\n`;
    for (const branch of legacy.branches ?? []) {
      md += `## ${branch.label}\n`;
      for (const child of branch.children ?? []) {
        md += `### ${child}\n`;
      }
    }
    return (
      <div className="h-full">
        <MindMapRenderer markdown={md} onNodeClick={onNodeClick} />
      </div>
    );
  }

  // Flashcards
  if (kind === "flashcards" && Array.isArray(content)) {
    return (
      <div className="p-4">
        <FlashcardsContent
          cards={content as { front: string; back: string }[]}
        />
      </div>
    );
  }

  // Quiz
  if (kind === "quiz" && Array.isArray(content)) {
    return (
      <div className="p-4">
        <QuizContent
          questions={
            content as { question: string; options: string[]; answer: number }[]
          }
        />
      </div>
    );
  }

  // Video lecture with avatar lip-sync & slide presentation
  if (kind === "video-lecture") {
    return (
      <div className="p-4 sm:p-6">
        <VideoLecturePlayer
          key={output.id}
          videoId={output.id}
          progressNotebookId={readOnly ? output.notebookId : undefined}
          content={content as Record<string, unknown> | null}
          assetUrl={output.assetUrl}
        />
      </div>
    );
  }

  if (kind === "slide-deck") {
    const deck = content as SlideDeckContent | null;
    if (!deck?.slides?.length)
      return (
        <div className="p-4 text-sm text-fg-muted">
          {en
            ? "The slide outline is unavailable."
            : "Đề cương slide hiện không khả dụng."}
        </div>
      );
    return (
      <>
        {readOnly ? (
          <SlideDeckReadOnlyViewer deck={deck} en={en} />
        ) : (
          <SlideDeckEditor
            initial={deck}
            en={en}
            onSave={onSaveSlideDeck}
            saving={isSavingSlideDeck}
          />
        )}
        <div className="px-4 pb-4">
          <a
            href={`/api/studio/slide-decks/${output.id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-600 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300"
          >
            <span className="material-symbols-outlined text-[18px]">
              download
            </span>
            {en ? "Download PowerPoint" : "Tải PowerPoint"}
          </a>
        </div>
      </>
    );
  }

  // Audio overview with audio file
  if (kind === "audio-overview" && output.assetUrl) {
    return (
      <div className="p-4">
        <AudioOverviewPlayer assetUrl={output.assetUrl} content={content} />
      </div>
    );
  }

  // Text content (study-guide, briefing-doc, faq, timeline, fallback)
  if (typeof content === "object" && "text" in content) {
    return (
      <div className="p-4">
        <TextContent text={String((content as Record<string, unknown>).text)} />
      </div>
    );
  }

  // Fallback
  return (
    <div className="p-4">
      <TextContent text={JSON.stringify(content, null, 2)} />
    </div>
  );
}
