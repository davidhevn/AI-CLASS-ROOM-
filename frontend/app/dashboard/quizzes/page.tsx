"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listQuizzes } from "@/actions/quizzes";
import { HeaderActions } from "@/components/dashboard/HeaderActions";

interface Quiz {
  id: string;
  lecture_id: string;
  title: string;
  total_questions: number;
  time_limit_minutes: number;
}

export default function StudentQuizzesPage() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listQuizzes()
      .then((result) => {
        if (!result?.success) throw new Error(result?.message || "Không thể tải đề thi");
        setQuizzes(result.data || []);
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Lỗi tải dữ liệu"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="db-main">
      <div className="db-topbar">
        <div>
          <h1 className="db-topbar-title">Bài kiểm tra</h1>
          <p className="db-topbar-subtitle">Các đề thi đã công bố trong lớp bạn được ghi danh</p>
        </div>
        <HeaderActions />
      </div>
      <div className="db-content">
        {loading && <p>Đang tải...</p>}
        {error && <div className="auth-alert-error">{error}</div>}
        {!loading && !error && quizzes.length === 0 && (
          <p>Chưa có bài kiểm tra nào được công bố.</p>
        )}
        <div className="lecture-grid">
          {quizzes.map((quiz) => (
            <article className="lec-section" key={quiz.id}>
              <h2 className="db-section-title">{quiz.title}</h2>
              <p>{quiz.total_questions} câu · {quiz.time_limit_minutes} phút</p>
              <Link
                className="l-btn-primary"
                href={`/dashboard/lectures/${quiz.lecture_id}/quizzes/${quiz.id}/take`}
              >
                Bắt đầu làm bài
              </Link>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
