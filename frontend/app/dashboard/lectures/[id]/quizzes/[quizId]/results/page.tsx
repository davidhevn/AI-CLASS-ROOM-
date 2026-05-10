"use client";

export const runtime = "edge";

import { useState, useEffect, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getQuizResults } from "@/actions/quizzes";

interface GradedAnswer {
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  ai_feedback: string;
  content?: string;
  type?: string;
  correct_answer?: string;
  explanation?: string;
}

interface ResultData {
  session: {
    id: string;
    score: number;
    total_correct: number;
    total_questions: number;
    completed_at: string;
  };
  answers: GradedAnswer[];
}

interface Props {
  params: Promise<{ id: string; quizId: string }>;
}

export default function QuizResultsPage({ params }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { id: lectureId, quizId } = use(params);
  const sessionId = searchParams.get("session");

  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await getQuizResults(quizId, sessionId || undefined);
        if (res.success) {
          setData(res.data);
        } else {
          setError(res.message);
        }
      } catch { setError("Lỗi khi kết nối lấy dữ liệu báo cáo."); }
      finally { setLoading(false); }
    }
    load();
  }, [quizId, sessionId]);

  if (loading) return (
    <div className="flex h-screen items-center justify-center">
       <div className="form-spinner border-brand-500 border-t-white scale-150" />
    </div>
  );

  if (error || !data) return (
    <div className="flex h-screen items-center justify-center p-6 text-center">
       <div className="max-w-md">
          <p className="mb-6 text-lg font-bold text-white">{error || "Báo cáo không tồn tại."}</p>
          <button onClick={() => router.back()} className="l-btn-secondary w-full">Trở lại bảng điều khiển</button>
       </div>
    </div>
  );

  const { session, answers } = data;
  const score = parseFloat(session.score.toString());
  const isPass = score >= 5;

  return (
    <div className="min-h-screen bg-neutral-900 pb-32 font-sans overflow-x-hidden antialiased">
      {/* Top Header Dashboard */}
      <div className="bg-neutral-850 border-b border-border shadow-[0_4px_30px_rgba(0,0,0,0.3)] pt-12 pb-16 relative">
         {/* Background mesh fx */}
         <div className="absolute inset-0 bg-radial-[at_50%_0%,_rgba(99,102,241,0.08),_transparent_60%] pointer-events-none" />
         
         <div className="max-w-4xl mx-auto px-6 relative z-10">
            <Link href={`/dashboard/lectures/${lectureId}`} className="inline-flex items-center gap-2 text-neutral-400 hover:text-white transition-colors text-sm font-bold uppercase tracking-widest mb-10">
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
               Bài giảng
            </Link>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
               <div>
                  <h1 className="text-sm font-black tracking-[0.2em] text-brand-400 uppercase mb-4">Kết Quả Đánh Giá</h1>
                  <div className="flex items-baseline gap-4">
                     <span className="text-[80px] md:text-[100px] font-black leading-none text-white tracking-tighter drop-shadow-2xl">
                        {score}
                     </span>
                     <span className="text-3xl font-bold text-neutral-500">/ 10</span>
                  </div>
                  <div className="mt-4 flex items-center gap-4">
                     <div className={`px-5 py-2 rounded-xl text-sm font-black uppercase tracking-widest border-2 shadow-lg ${
                        isPass 
                           ? "border-success/30 bg-success/10 text-success shadow-success/10"
                           : "border-danger/30 bg-danger/10 text-danger shadow-danger/10"
                     }`}>
                        {isPass ? "Đạt Tiêu Chuẩn" : "Cần Cải Thiện"}
                     </div>
                     <span className="text-neutral-400 font-medium">Hoàn thành lúc {new Date(session.completed_at).toLocaleString("vi-VN")}</span>
                  </div>
               </div>

               <div className="flex gap-4">
                  <div className="bg-surface-1 border border-border-md p-6 rounded-2xl w-32 backdrop-blur-xl">
                     <div className="text-3xl font-black text-white">{session.total_correct}</div>
                     <div className="text-xs font-bold text-neutral-500 uppercase tracking-widest mt-2">Câu đúng</div>
                  </div>
                  <div className="bg-surface-1 border border-border-md p-6 rounded-2xl w-32 backdrop-blur-xl">
                     <div className="text-3xl font-black text-white">{Math.round((session.total_correct/session.total_questions)*100)}%</div>
                     <div className="text-xs font-bold text-neutral-500 uppercase tracking-widest mt-2">Độ chính xác</div>
                  </div>
               </div>
            </div>
         </div>
      </div>

      {/* Review Section */}
      <main className="max-w-4xl mx-auto px-6 pt-16">
         <h2 className="text-2xl font-black text-white mb-8 border-b-2 border-border-md pb-4">Xem lại bài làm</h2>
         
         <div className="space-y-8">
            {answers.map((ans, idx) => (
              <div 
                 key={ans.question_id} 
                 className={`rounded-3xl border-2 overflow-hidden shadow-lg transition-transform hover:scale-[1.005] ${
                    ans.is_correct ? "bg-surface-1 border-success/20" : "bg-danger/[0.03] border-danger/20"
                 }`}
              >
                 {/* Top Status Bar indicator */}
                 <div className={`px-6 py-3 flex items-center gap-3 border-b-2 ${
                    ans.is_correct ? "bg-success/5 border-success/20" : "bg-danger/5 border-danger/20"
                 }`}>
                    <div className={`flex w-6 h-6 items-center justify-center rounded-full text-white ${
                       ans.is_correct ? "bg-success shadow-[0_0_15px_rgba(16,185,129,0.5)]" : "bg-danger shadow-[0_0_15px_rgba(239,68,68,0.5)]"
                    }`}>
                       {ans.is_correct ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="20 6 9 17 4 12"/></svg>
                       ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                       )}
                    </div>
                    <span className={`text-sm font-black tracking-widest uppercase ${
                       ans.is_correct ? "text-success" : "text-danger"
                    }`}>
                       Câu {idx + 1}
                    </span>
                 </div>

                 <div className="p-6 sm:p-8">
                    <p className="text-xl sm:text-2xl font-semibold leading-relaxed text-white mb-8">
                       {ans.content || "Nội dung câu hỏi đang được cập nhật..."}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       {/* Student's Selection */}
                       <div className={`p-6 rounded-2xl border-2 ${
                          ans.is_correct ? "bg-surface-2 border-border-md" : "bg-danger/10 border-danger/30"
                       }`}>
                          <div className="text-[11px] font-black text-neutral-500 uppercase tracking-widest mb-3">Lựa chọn của bạn</div>
                          <div className={`text-lg font-bold leading-relaxed ${
                             ans.is_correct ? "text-success" : "text-danger"
                          }`}>
                             {ans.student_answer || "(Bạn đã bỏ qua câu hỏi này)"}
                          </div>
                       </div>
                       
                       {/* Target Answer (Visible if wrong) */}
                       {!ans.is_correct && ans.correct_answer && (
                          <div className="p-6 rounded-2xl border-2 border-success/30 bg-success/10 shadow-[0_0_30px_rgba(16,185,129,0.05)]">
                             <div className="text-[11px] font-black text-success uppercase tracking-widest mb-3 flex items-center gap-2">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                                Đáp án chính xác
                             </div>
                             <div className="text-lg font-bold leading-relaxed text-success">
                                {ans.correct_answer}
                             </div>
                          </div>
                       )}
                    </div>

                    {/* AI Feedback Box - Udemy Instructor Style */}
                    {(ans.ai_feedback || ans.explanation) && (
                       <div className="mt-8 rounded-2xl bg-brand-500/10 border border-brand-500/20 p-6 relative overflow-hidden">
                          {/* Glow effect */}
                          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-500/20 rounded-full blur-[50px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                          
                          <div className="flex items-center gap-3 mb-4 relative z-10">
                             <div className="w-10 h-10 rounded-xl bg-brand-500 flex items-center justify-center text-white shadow-lg shadow-brand-500/30">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                             </div>
                             <div>
                                <div className="text-[11px] font-black text-brand-300 uppercase tracking-widest">A.I Tutor Insight</div>
                                <div className="text-sm font-bold text-white tracking-wide">Nhận xét tự động</div>
                             </div>
                          </div>
                          
                          <div className="relative z-10 space-y-4">
                             {ans.ai_feedback && (
                                <p className="text-base sm:text-lg font-medium text-neutral-300 leading-relaxed italic border-l-4 border-brand-500/50 pl-4 py-1">
                                   &quot;{ans.ai_feedback}&quot;
                                </p>
                             )}
                             {ans.explanation && (
                                <div className="pt-4 mt-2">
                                   <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">Lý thuyết củng cố</div>
                                   <p className="text-sm text-neutral-400 leading-[1.8]">{ans.explanation}</p>
                                </div>
                             )}
                          </div>
                       </div>
                    )}
                 </div>
              </div>
            ))}
         </div>

         {/* Call to action */}
         <div className="mt-16 flex justify-center">
            <Link href={`/dashboard/lectures/${lectureId}`} className="l-btn-primary px-12 py-4 text-lg">
               Quay lại nội dung bài giảng
            </Link>
         </div>
      </main>
    </div>
  );
}
