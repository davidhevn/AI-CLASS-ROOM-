"use server";

/**
 * Lecture Server Actions
 * Gọi backend API cho các thao tác với bài giảng.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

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

    console.log(`[DEBUG] createLecture fetching from: ${API_URL}/api/lectures/`);
    
    // Explicitly use 127.0.0.1 manually as a test inside the fetch
    const targetUrl = process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes("localhost") 
        ? `${process.env.NEXT_PUBLIC_API_URL}/api/lectures/`
        : `http://127.0.0.1:8000/api/lectures/`;
    
    console.log(`[DEBUG] Final target URL: ${targetUrl}`);

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title, description }),
    });

    console.log(`[DEBUG] createLecture res status: ${res.status}, headers: ${res.headers.get("content-type")}`);

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) {
      const text = await res.text();
      return { error: `Máy chủ trả về phản hồi không hợp lệ: ${text.slice(0, 50)}` };
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      return { error: data.detail || data.message || "Tạo thất bại" };
    }

    revalidatePath("/dashboard/lectures");
    // Do not redirect inside try-catch if returning data, but Next.js redirect() throws a special error which we must NOT catch.
    // However, it's safer to redirect outside the try-catch block
    return { success: true, lectureId: data.data.id };

  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Lỗi hệ thống";
    return { error: `Đã xảy ra lỗi: ${errorMsg}` };
  }
}

/** Xóa bài giảng */
export async function deleteLecture(lectureId: string) {
  try {
    const token = await getToken();

    const res = await fetch(`${API_URL}/api/lectures/${lectureId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) {
      return { error: "Máy chủ trả về phản hồi không hợp lệ" };
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      return { error: data.detail || "Xóa thất bại" };
    }

    revalidatePath("/dashboard/lectures");
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Lỗi hệ thống";
    return { error: `Đã xảy ra lỗi: ${errorMsg}` };
  }
}

/** Lấy danh sách bài giảng */
export async function getLectures() {
  try {
    const token = await getToken();
    const res = await fetch(`${API_URL}/api/lectures/`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return [];

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return [];

    const data = await res.json();
    return data.data?.lectures || [];
  } catch {
    return [];
  }
}

/** Lấy chi tiết 1 bài giảng */
export async function getLecture(lectureId: string) {
  try {
    const token = await getToken();
    const res = await fetch(`${API_URL}/api/lectures/${lectureId}`, {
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
