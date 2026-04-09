"use server";

/**
 * Lecture Server Actions
 * Gọi backend API cho các thao tác với bài giảng.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** Lấy JWT token từ Supabase session (server-side) */
async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

/** Tạo bài giảng mới */
export async function createLecture(formData: FormData) {
  const token = await getToken();
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;

  const res = await fetch(`${API_URL}/api/lectures/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ title, description }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    return { error: data.detail || data.message || "Tạo thất bại" };
  }

  revalidatePath("/dashboard/lectures");
  redirect(`/dashboard/lectures/${data.data.id}`);
}

/** Xóa bài giảng */
export async function deleteLecture(lectureId: string) {
  const token = await getToken();

  const res = await fetch(`${API_URL}/api/lectures/${lectureId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    return { error: data.detail || "Xóa thất bại" };
  }

  revalidatePath("/dashboard/lectures");
  redirect("/dashboard/lectures");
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
    const data = await res.json();
    return data.data || null;
  } catch {
    return null;
  }
}
