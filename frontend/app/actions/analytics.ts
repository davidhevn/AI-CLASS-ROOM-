"use server";

import { createClient } from "@/lib/supabase/server";
import { apiUrl } from "@/lib/api";

async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

export async function getOverview() {
  try {
    const token = await getToken();
    const url = apiUrl("/api/analytics/overview");
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[analytics] GET ${url} → ${res.status}: ${body}`);
      return { error: `Lỗi server (${res.status}): ${body.slice(0, 200) || res.statusText}` };
    }

    const data = await res.json();
    return { success: true, data: data.data };
  } catch (e) {
    console.error("[analytics] Connection error:", e);
    return { error: `Lỗi kết nối: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export async function getMyLearningStats() {
  try {
    const token = await getToken();
    const url = apiUrl("/api/analytics/me");
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[analytics] GET ${url} → ${res.status}: ${body}`);
      return { error: `Lỗi server (${res.status})` };
    }

    const data = await res.json();
    return { success: true, data: data.data };
  } catch (e) {
    console.error("[analytics] Connection error:", e);
    return { error: `Lỗi kết nối: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export async function getLectureAnalytics(lectureId?: string) {
  try {
    const token = await getToken();
    const params = lectureId ? `?lecture_id=${lectureId}` : "";
    const url = apiUrl(`/api/analytics/lectures${params}`);
    
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[analytics] GET ${url} → ${res.status}: ${body}`);
      return { error: `Lỗi server (${res.status})` };
    }

    const data = await res.json();
    return { success: true, data: data.data || [] };
  } catch (e) {
    console.error("[analytics] Connection error:", e);
    return { error: `Lỗi kết nối: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export async function getStudentProgress() {
  try {
    const token = await getToken();
    const url = apiUrl("/api/analytics/students");
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[analytics] GET ${url} → ${res.status}: ${body}`);
      return { error: `Lỗi server (${res.status})` };
    }

    const data = await res.json();
    return { success: true, data: data.data || [] };
  } catch (e) {
    console.error("[analytics] Connection error:", e);
    return { error: `Lỗi kết nối: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export async function getQuizDetailedAnalytics(quizId: string) {
  try {
    const token = await getToken();
    const res = await fetch(apiUrl(`/api/analytics/quiz/${quizId}/detailed`), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Failed to fetch quiz analytics" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Connection error" };
  }
}