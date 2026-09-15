"use server";

import { createClient } from "@/lib/supabase/server";
import { apiUrl } from "@/lib/api";

/**
 * Lấy danh sách câu hỏi của một bài giảng từ ngân hàng câu hỏi
 */
export async function getLectureQuestions(lectureId: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const res = await fetch(apiUrl(`/api/questions/?lecture_id=${lectureId}`), {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400) {
      return { success: false, message: "API redirect không hợp lệ (HTTPS). Vui lòng thử lại." };
    }
    return await res.json();
  } catch {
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
    const res = await fetch(apiUrl("/api/quizzes/"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400) {
      return {
        success: false,
        message: "API redirect không hợp lệ (HTTPS). Vui lòng thử lại.",
      };
    }
    const payload = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || payload?.detail || "Không thể tạo đề thi",
      };
    }

    return payload;
  } catch {
    return { success: false, message: "Lỗi kết nối server" };
  }
}

/**
 * Lấy danh sách đề thi của một bài giảng
 */
export async function listQuizzes(lectureId?: string) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) return { success: false, message: "Chưa đăng nhập" };

  try {
    const path = lectureId
      ? `/api/quizzes/?lecture_id=${encodeURIComponent(lectureId)}`
      : "/api/quizzes/";
    // Trailing slash required — FastAPI otherwise 307-redirects to http:// and fetch fails.
    const res = await fetch(apiUrl(path), {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      redirect: "manual",
    });

    if (res.status >= 300 && res.status < 400) {
      return { success: false, message: "API redirect không hợp lệ. Vui lòng thử lại." };
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return { success: false, message: `Phản hồi API không hợp lệ (${res.status})` };
    }

    const payload = await res.json();
    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || payload?.detail || `Không thể tải đề thi (${res.status})`,
      };
    }
    return payload;
  } catch (error) {
    return {
      success: false,
      message: `Lỗi kết nối server: ${error instanceof Error ? error.message : String(error)}`,
    };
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
    const res = await fetch(apiUrl(`/api/quizzes/${quizId}/start`), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || payload?.detail || `Không thể bắt đầu làm bài (${res.status})`,
      };
    }
    return payload || { success: true };
  } catch (error) {
    return {
      success: false,
      message: `Lỗi kết nối server: ${error instanceof Error ? error.message : String(error)}`,
    };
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
    const res = await fetch(apiUrl(`/api/quizzes/${quizId}/submit`), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || payload?.detail || `Lỗi khi nộp bài (${res.status})`,
      };
    }
    return payload || { success: true };
  } catch (error) {
    return {
      success: false,
      message: `Lỗi kết nối server: ${error instanceof Error ? error.message : String(error)}`,
    };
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
    let url = apiUrl(`/api/quizzes/${quizId}/results`);
    if (sessionId) url += `?session_id=${sessionId}`;
    
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || payload?.detail || `Không thể tải kết quả (${res.status})`,
      };
    }
    return payload || { success: true };
  } catch (error) {
    return {
      success: false,
      message: `Lỗi kết nối server: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
