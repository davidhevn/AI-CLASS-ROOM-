"use server";

/**
 * Lecture Server Actions
 * Gọi backend API cho các thao tác với bài giảng.
 */

import { revalidatePath } from "next/cache";
import { apiUrl, apiErrorMessage } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

/** Lấy JWT token từ Supabase session (server-side) */
async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

/** Tạo bài giảng mới */
export async function createLecture(formData: FormData) {
  try {
    const token = await getToken();
    const title = formData.get("title") as string;
    const description = formData.get("description") as string;

    const targetUrl = apiUrl("/api/lectures/");

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title, description }),
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) {
      if (res.status === 500) {
        return { error: "Lỗi hệ thống (500): Backend Render đang gặp sự cố. Vui lòng kiểm tra Log trên Render dashboard." };
      }
      const text = await res.text();
      return { error: `Máy chủ trả về phản hồi không hợp lệ (${res.status}): ${text.slice(0, 50)}` };
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      return { error: data.detail || data.message || "Tạo bài giảng thất bại" };
    }

    revalidatePath("/dashboard/lectures");
    return { success: true, lectureId: data.data.id };

  } catch (err: unknown) {
    console.error("[ERROR] createLecture:", err);
    const errorMsg = err instanceof Error ? err.message : "Lỗi không xác định";
    return { error: `Không thể kết nối tới Backend: ${errorMsg}` };
  }
}

/** Xóa bài giảng */
export async function deleteLecture(lectureId: string) {
  try {
    const token = await getToken();
    const targetUrl = apiUrl(`/api/lectures/${lectureId}`);

    const res = await fetch(targetUrl, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return { error: "Backend trả về định dạng không hợp lệ" };

    const data = await res.json();
    if (!res.ok || !data.success) {
      return { error: data.detail || "Xóa thất bại" };
    }

    revalidatePath("/dashboard/lectures");
    return { success: true };
  } catch {
    return { error: "Lỗi kết nối khi xóa" };
  }
}

/** Lấy danh sách bài giảng */
export async function getLectures() {
  try {
    const token = await getToken();
    const targetUrl = apiUrl("/api/lectures/");

    const res = await fetch(targetUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    
    if (!res.ok) {
      console.warn(await apiErrorMessage(res, "Không thể tải bài giảng"));
      return [];
    }

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return [];

    const data = await res.json();
    return data.data?.lectures || [];
  } catch (err) {
    console.error("[ERROR] getLectures:", err);
    return [];
  }
}

/** Lấy chi tiết 1 bài giảng */
export async function getLecture(lectureId: string) {
  try {
    const token = await getToken();
    const targetUrl = apiUrl(`/api/lectures/${lectureId}`);

    const res = await fetch(targetUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return null;

    const data = await res.json();
    return data.data || null;
  } catch {
    return null;
  }
}
