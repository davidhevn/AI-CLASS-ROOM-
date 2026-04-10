"use server";

import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Lấy danh sách câu hỏi của một bài giảng từ ngân hàng câu hỏi
 */
export async function getLectureQuestions(lectureId: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const res = await fetch(`${API_URL}/api/questions/?lecture_id=${lectureId}`, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    return await res.json();
  } catch (_error) {
    return { success: false, message: "Lỗi kết nối server" };
  }
}

/**
 * Tạo đề thi mới
 */
export async function createQuiz(data: {
  lecture_id: string;
  title: string;
  time_limit_minutes: number;
  question_ids: string[];
}) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const res = await fetch(`${API_URL}/api/quizzes/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });
    const payload = await res.json();

    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || payload?.detail || "Không thể tạo đề thi",
      };
    }

    return payload;
  } catch (_error) {
    return { success: false, message: "Lỗi kết nối server" };
  }
}

/**
 * Lấy danh sách đề thi của một bài giảng
 */
export async function listQuizzes(lectureId: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const res = await fetch(`${API_URL}/api/quizzes?lecture_id=${lectureId}`, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    return await res.json();
  } catch (_error) {
    return { success: false, message: "Lỗi kết nối server" };
  }
}

/**
 * Bắt đầu phiên làm bài thi
 */
export async function startQuiz(quizId: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const res = await fetch(`${API_URL}/api/quizzes/${quizId}/start`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    return await res.json();
  } catch (_error) {
    return { success: false, message: "Lỗi kết nối server" };
  }
}

/**
 * Nộp bài thi
 */
export async function submitQuiz(quizId: string, data: {
  session_id: string;
  answers: { question_id: string; student_answer: string }[];
}) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const res = await fetch(`${API_URL}/api/quizzes/${quizId}/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch (_error) {
    return { success: false, message: "Lỗi kết nối server" };
  }
}

/**
 * Lấy kết quả bài thi
 */
export async function getQuizResults(quizId: string, sessionId?: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    let url = `${API_URL}/api/quizzes/${quizId}/results`;
    if (sessionId) url += `?session_id=${sessionId}`;
    
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    return await res.json();
  } catch (_error) {
    return { success: false, message: "Lỗi kết nối server" };
  }
}
