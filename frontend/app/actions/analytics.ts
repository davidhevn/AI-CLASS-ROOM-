"use server";

import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

export async function getDashboardAnalytics() {
  try {
    const token = await getToken();
    const res = await fetch(`${API_URL}/api/analytics/`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Lỗi khi lấy dữ liệu phân tích" };

    const isJson = res.headers.get("content-type")?.includes("application/json");
    if (!isJson) return { error: "Máy chủ trả về dữ liệu không hợp lệ" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Lỗi kết nối máy chủ" };
  }
}
