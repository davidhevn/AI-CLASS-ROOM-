"use client";

export const runtime = "edge";

import { useState, useEffect, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { startQuiz, submitQuiz } from "@/actions/quizzes";

interface Question {
  id: string;
  content: string;
  type: "mcq" | "short_answer" | "true_false";
  options?: string[];
  difficulty: number;
}

interface Quiz {
  id: string;
  title: string;
  time_limit_minutes: number;
}

interface Props {
  params: Promise<{ id: string; quizId: string }>;
}

export default function TakeQuizPage({ params }: Props) {
  const router = useRouter();
  const { id: lectureId, quizId } = use(params);

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    async function init() {
      try {
        const res = await startQuiz(quizId);
        if (res.success) {
          setQuiz(res.data.quiz);
          setQuestions(res.data.questions || []);
          setSessionId(res.data.session_id);
          setTimeLeft(res.data.quiz.time_limit_minutes * 60);
        } else { setError(res.message); }
      } catch { setError("Không thể tải bài kiểm tra."); }
      finally { setLoading(false); }
    }
    init();
  }, [quizId]);

  useEffect(() => {
    if (loading || submitting || timeLeft <= 0 || !sessionId) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) { clearInterval(timer); handleAutoSubmit(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, submitting, timeLeft, sessionId]);

  const performSubmit = useCallback(async () => {
    if (!sessionId || submitting) return;
    setSubmitting(true);
    try {
      const resp = await submitQuiz(quizId, {
        session_id: sessionId,
        answers: Object.entries(answers).map(([qId, val]) => ({ question_id: qId, student_answer: val }))
      });
      if (resp.success) router.push(`/dashboard/lectures/${lectureId}/quizzes/${quizId}/results?session=${sessionId}`);
      else { setError(resp.message); setSubmitting(false); }
    } catch { setError("Lỗi khi nộp bài."); setSubmitting(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, submitting, answers, quizId, lectureId, router]);

  const handleAutoSubmit = useCallback(() => {
    if (!submitting) {
      alert("Đã hết thời gian! Hệ thống sẽ tự động nộp bài.");
      performSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, sessionId, submitting, performSubmit]);

  const setAnswer = (qId: string, val: string) => {
    setAnswers(prev => ({ ...prev, [qId]: val }));
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  if (loading) return (
    <div className="flex h-[80vh] items-center justify-center">
       <div className="form-spinner border-brand-500 border-t-white" />
    </div>
  );

  if (error || !questions.length) return (
    <div className="flex h-[80vh] items-center justify-center p-6 text-center">
       <div className="max-w-md">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-danger/10 text-danger">
             <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <p className="mb-6 text-lg font-bold text-white">{error || "Chưa có dữ liệu câu hỏi."}</p>
          <button onClick={() => router.back()} className="l-btn-primary mx-auto">Trở về</button>
       </div>
    </div>
  );

  const currentQ = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = (answeredCount / questions.length) * 100;

  return (
    <div className="relative min-h-[calc(100vh-64px)] w-full antialiased flex flex-col">
      {/* Top Navbar HUD */}
      <div className="sticky top-0 z-40 bg-neutral-900 border-b border-border/50 shadow-sm px-6 py-4 flex items-center justify-between">
         <div className="flex items-center gap-6">
            <button onClick={() => router.back()} className="text-neutral-400 hover:text-white transition cursor-pointer flex items-center gap-2 font-medium text-sm">
               <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
               Thoát
            </button>
            <div className="hidden sm:block h-6 w-px bg-border flex-shrink-0" />
            <h1 className="hidden sm:block text-sm font-bold text-neutral-100 max-w-[250px] truncate">{quiz?.title}</h1>
         </div>

         <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
               <div className="text-[10px] font-bold tracking-widest text-neutral-500 uppercase mb-1">Thời gian còn lại</div>
               <div className={`font-mono text-xl font-bold leading-none ${timeLeft < 60 ? 'text-danger animate-pulse' : 'text-brand-400'}`}>
                  {formatTime(timeLeft)}
               </div>
            </div>
         </div>
      </div>

      {/* Progress Bar (Udemy Style) */}
      <div className="h-1.5 w-full bg-neutral-800">
         <div className="h-full bg-brand-500 transition-all duration-500 ease-out" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Quiz Body Focus Area */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-6 pt-16 pb-36 flex flex-col items-center">
         
         <div className="w-full text-left mb-10">
            <h2 className="text-sm font-black tracking-widest text-brand-400 uppercase mb-4">
               Câu hỏi {currentIdx + 1} / {questions.length}
            </h2>
            <p className="text-2xl sm:text-3xl font-bold leading-relaxed text-white">
               {currentQ.content}
            </p>
         </div>

         {/* Option Cards (Quizlet Style) */}
         <div className="w-full grid gap-4">
            {currentQ.type === "mcq" && currentQ.options?.map((opt, oIdx) => {
               const label = String.fromCharCode(65 + oIdx);
               const isSelected = answers[currentQ.id] === label;
               
               return (
                  <button
                     key={oIdx}
                     onClick={() => setAnswer(currentQ.id, label)}
                     className={`w-full group flex items-start gap-5 p-6 rounded-2xl border-2 hover:scale-[1.01] transition-all duration-200 text-left relative overflow-hidden ${
                        isSelected 
                           ? "bg-brand-500/10 border-brand-500 shadow-[0_4px_30px_rgba(99,102,241,0.2)]" 
                           : "bg-surface-1 border-border-md hover:bg-surface-2 hover:border-neutral-500"
                     }`}
                  >
                     {/* The Letter Tag */}
                     <div className={`mt-0.5 flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-lg font-bold text-sm transition-colors ${
                        isSelected ? "bg-brand-500 text-white" : "bg-neutral-800 text-neutral-400"
                     }`}>
                        {label}
                     </div>
                     <span className={`text-lg font-medium leading-[1.6] ${isSelected ? "text-white" : "text-neutral-300 group-hover:text-white"}`}>
                        {opt}
                     </span>
                  </button>
               );
            })}

            {currentQ.type === "true_false" && ["True", "False"].map(opt => {
               const isSelected = answers[currentQ.id] === opt;
               
               return (
                  <button
                     key={opt}
                     onClick={() => setAnswer(currentQ.id, opt)}
                     className={`w-full group flex items-center justify-center gap-3 p-6 rounded-2xl border-2 hover:scale-[1.01] transition-all duration-200 text-center ${
                        isSelected 
                           ? "bg-brand-500/10 border-brand-500 shadow-[0_4px_30px_rgba(99,102,241,0.2)]" 
                           : "bg-surface-1 border-border-md hover:bg-surface-2 hover:border-neutral-500"
                     }`}
                  >
                     <span className={`text-xl font-bold leading-relaxed ${isSelected ? "text-white" : "text-neutral-300 group-hover:text-white"}`}>
                        {opt === "True" ? "Đúng (True)" : "Sai (False)"}
                     </span>
                  </button>
               );
            })}

            {currentQ.type === "short_answer" && (
               <div className="w-full">
                  <textarea 
                     rows={6}
                     className="w-full rounded-2xl bg-surface-1 border-2 border-border-md p-6 text-xl text-white outline-none focus:border-brand-500 focus:bg-brand-500/5 focus:shadow-[0_4px_30px_rgba(99,102,241,0.15)] transition-all resize-none"
                     placeholder="Nhập câu trả lời của bạn..."
                     value={answers[currentQ.id] || ""}
                     onChange={(e) => setAnswer(currentQ.id, e.target.value)}
                  />
                  <p className="mt-3 text-sm text-neutral-500 flex items-center gap-2">
                     <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                     AI sẽ tự động đánh giá ngữ nghĩa thay vì so khớp từ khóa chính xác.
                  </p>
               </div>
            )}
         </div>
      </main>

      {/* Sticky Navigation Footer (Ed-Tech Standard) */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 bg-neutral-900 border-t border-border/50 p-4 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
         <div className="max-w-4xl mx-auto flex items-center justify-between w-full">
            <button 
               onClick={() => setCurrentIdx(p => Math.max(0, p-1))}
               disabled={currentIdx === 0}
               className="l-btn-secondary px-8 py-3.5 text-base shadow-sm disabled:opacity-0 disabled:cursor-auto"
            >
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6"/></svg>
               Câu trước
            </button>

            {/* Visual Dot Indication of progress inside footer */}
            <div className="hidden md:flex gap-1.5 opacity-50 px-4 max-w-[200px] flex-wrap justify-center">
               {questions.map((_, i) => (
                  <div key={i} className={`h-2 rounded-full transition-all duration-300 ${i === currentIdx ? 'w-6 bg-brand-500 opacity-100' : answers[questions[i].id] ? 'w-2 bg-neutral-400' : 'w-2 bg-neutral-700'}`} />
               ))}
            </div>

            {currentIdx < questions.length - 1 ? (
               <button 
                  onClick={() => setCurrentIdx(p => p+1)}
                  className="l-btn-primary px-10 py-3.5 text-base shadow-lg shadow-brand-500/20"
               >
                  Kế tiếp
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
               </button>
            ) : (
               <button 
                  onClick={() => { if(confirm("Bạn đã trả lời xong và sẵn sàng nộp bài?")) performSubmit() }}
                  disabled={submitting}
                  className="bg-success text-white px-10 py-3.5 flex items-center gap-2 rounded-[10px] font-bold text-base shadow-[0_4px_20px_rgba(16,185,129,0.3)] hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
               >
                  {submitting ? "Đang chấm..." : "Nộp bài ngay"}
               </button>
            )}
         </div>
      </footer>
    </div>
  );
}
