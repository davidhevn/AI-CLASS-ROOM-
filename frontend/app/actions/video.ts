"use server";

import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

export async function createVideoJob(lectureId: string, scriptText: string, teacherImageUrl: string) {
  try {
    const token = await getToken();
    const targetUrl = `${API_URL}/api/video/${lectureId}/create`;

    // API expects params as query params
    const res = await fetch(`${targetUrl}?lecture_id=${lectureId}&script_text=${encodeURIComponent(scriptText)}&teacher_image_url=${encodeURIComponent(teacherImageUrl)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) {
      const text = await res.text();
      return { error: `Máy chủ trả về phản hồi không hợp lệ: ${text.slice(0, 50)}` };
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      return { error: data.detail || data.message || "Tạo video thất bại" };
    }

    return { success: true, data: data.data };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Lỗi hệ thống";
    return { error: `Đã xảy ra lỗi: ${errorMsg}` };
  }
}

export async function getVideoJobStatus(jobId: string) {
  try {
    const token = await getToken();
    const res = await fetch(`${API_URL}/api/video/jobs/${jobId}/status`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Lỗi khi lấy trạng thái" };

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return { error: "Máy chủ trả về dữ liệu không hợp lệ" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Lỗi kết nối máy chủ" };
  }
}
