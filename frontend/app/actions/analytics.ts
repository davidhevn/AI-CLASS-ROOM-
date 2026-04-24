"use server";

import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function getUrl(path: string) {
  const base = API_URL.endsWith("/") ? API_URL.slice(0, -1) : API_URL;
  return `${base}${path}`;
}

async function getToken(): Promise<string> {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Chưa đăng nhập");
  return session.access_token;
}

export async function getOverview() {
  try {
    const token = await getToken();
    const res = await fetch(getUrl("/api/analytics/overview"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Failed to fetch overview" };

    const data = await res.json();
    return { success: true, data: data.data };
  } catch {
    return { error: "Connection error" };
  }
}

export async function getLectureAnalytics(lectureId?: string) {
  try {
    const token = await getToken();
    const params = lectureId ? `?lecture_id=${lectureId}` : "";
    
    const res = await fetch(getUrl(`/api/analytics/lectures${params}`), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Failed to fetch lecture analytics" };

    const data = await res.json();
    return { success: true, data: data.data || [] };
  } catch {
    return { error: "Connection error" };
  }
}

export async function getStudentProgress() {
  try {
    const token = await getToken();
    const res = await fetch(getUrl("/api/analytics/students"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) return { error: "Failed to fetch student progress" };

    const data = await res.json();
    return { success: true, data: data.data || [] };
  } catch {
    return { error: "Connection error" };
  }
}

export async function getQuizDetailedAnalytics(quizId: string) {
  try {
    const token = await getToken();
    const res = await fetch(getUrl(`/api/analytics/quiz/${quizId}/detailed`), {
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